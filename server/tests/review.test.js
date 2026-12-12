import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { createReviewWorker } from '../src/review/index.js';
import { createTestDatabase } from './support/database.js';
import publicWorker from '../src/index.js';
import { parseContacts, parseAccounts } from '../../src/services/api/contracts.js';

const issuer = 'https://review-test.cloudflareaccess.com';
const audience = 'local-test-audience-0123456789';
let keys, publicKeys, attacker;
before(async () => {
  keys = await generateKeyPair('RS256'); attacker = await generateKeyPair('RS256');
  publicKeys = createLocalJWKSet({keys:[{...await exportJWK(keys.publicKey),kid:'test-key',alg:'RS256',use:'sig'}]});
});
async function token(changes = {}, key = keys.privateKey) {
  const now = Math.floor(Date.now()/1000);
  const payload = {iss:issuer,aud:audience,sub:'reviewer',email:'reviewer@example.test',type:'app',iat:now,exp:now+300,...changes};
  for (const name of Object.keys(payload)) if (payload[name]===undefined) delete payload[name];
  return new SignJWT(payload).setProtectedHeader({alg:'RS256',kid:'test-key'}).sign(key);
}
function fixture(keyResolver = publicKeys) {
  const calls = [];
  return {
    calls, worker:createReviewWorker({keyResolver}),
    env:{ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:audience,ASSETS:{fetch:async request=>{
      calls.push(new URL(request.url).pathname);
      const url = new URL(request.url).pathname;
      if (url === '/__review/photos.json') return Response.json({version:1,data:{photos:[]}});
      return new Response('private-asset',{headers:{'Content-Type':url.endsWith('.jpg')?'image/jpeg':'text/html'}});
    }}},
  };
}
const paths = ['/','/assets/app.js','/__review/gallery-01/v1/full.jpg','/api/v1/photos','/api/v1/media/gallery-01/v1/full'];
const request = (f,path,jwt,method='GET') => f.worker.fetch(new Request(`https://review.example.test${path}`,{
  method, headers:jwt?{'Cf-Access-Jwt-Assertion':jwt}:{},
}),f.env);

test('missing or invalid Access settings block every path before assets', async () => {
  const f=fixture();
  for (const value of ['', 'http://review-test.cloudflareaccess.com','https://example.test','https://review-test.cloudflareaccess.com/path','https://user@review-test.cloudflareaccess.com','https://review-test.cloudflareaccess.com?x=1']) {
    f.env.ACCESS_TEAM_DOMAIN=value;
    for (const path of paths) assert.equal((await request(f,path)).status,503);
  }
  f.env.ACCESS_TEAM_DOMAIN=issuer;f.env.ACCESS_AUD='';
  assert.equal((await request(f,'/')).status,503);assert.deepEqual(f.calls,[]);
});

test('no token, cookie-only or forged identity headers cannot reach private assets', async () => {
  const f=fixture();
  for (const path of paths) {
    const response=await f.worker.fetch(new Request(`https://review.example.test${path}`,{headers:{Cookie:'CF_Authorization=not-a-jwt','Cf-Access-Authenticated-User-Email':'reviewer@example.test'}}),f.env);
    assert.equal(response.status,401);assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
  assert.deepEqual(f.calls,[]);
});

test('signed expired, future, wrong issuer/audience, missing claims and service tokens are rejected', async () => {
  const f=fixture(), now=Math.floor(Date.now()/1000);
  for (const claims of [{exp:now-1},{nbf:now+600},{iat:now+600},{iat:now-90000,exp:now+600},
    {iss:'https://attacker.cloudflareaccess.com'},{aud:'another-app'},{exp:undefined},{iat:undefined},
    {sub:undefined},{sub:''},{email:undefined},{type:'org'}]) {
    assert.equal((await request(f,'/api/v1/photos',await token(claims))).status,401,JSON.stringify(claims));
  }
  assert.deepEqual(f.calls,[]);
});

test('forged signature, unsigned JWT, malformed JWT and key lookup failure stay closed', async () => {
  const f=fixture();
  const unsigned=`${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{}').toString('base64url')}.`;
  const symmetric = await new SignJWT({iss:issuer,aud:audience}).setProtectedHeader({alg:'HS256'}).sign(new Uint8Array(32));
  for (const jwt of [await token({},attacker.privateKey),unsigned,symmetric,'not-a-token','x'.repeat(17000)]) {
    const response=await request(f,'/__review/gallery-01/v1/full.jpg',jwt);
    assert.equal(response.status,401);assert(!((await response.text()).includes(jwt)));
  }
  assert.deepEqual(f.calls,[]);
  const broken=fixture(async()=>{throw new Error('private key lookup detail');});
  const response=await request(broken,'/',await token());assert.equal(response.status,401);
  assert(!((await response.text()).includes('private key lookup detail')));assert.deepEqual(broken.calls,[]);
});

test('valid cryptographic token permits HTML, API and direct image paths only after verification', async () => {
  const f=fixture(), jwt=await token();
  for (const path of paths) {
    const response=await request(f,path,jwt);assert.equal(response.status,200);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  }
  assert(f.calls.includes('/__review/photos.json'));
  assert.equal(f.calls.at(-1),'/__review/gallery-01/v1/full.jpg');
  const head=await request(f,'/api/v1/media/gallery-01/v1/full',jwt,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
});

test('authenticated writes, unknown API variants, contacts and accounts never expose private inputs', async () => {
  const f=fixture(), jwt=await token();
  for (const method of ['POST','PUT','DELETE','OPTIONS']) assert.equal((await request(f,'/',jwt,method)).status,405);
  for (const path of ['/api/v1/contacts','/api/v1/accounts','/api/v1/media/gallery-01/v1/original','/api/v1/photos?secret=x']) {
    assert.equal((await request(f,path,jwt)).status,404);
  }
  delete f.env.ASSETS;assert.equal((await request(f,'/',jwt)).status,503);assert.deepEqual(f.calls,[]);
});

test('review DB is untouched before authentication, for writes and for query variants', async () => {
  const f=fixture();
  f.env.REVIEW_DB={get batch(){throw new Error('DB must not be touched');}};
  for(const resource of ['contacts','accounts']) {
    assert.equal((await request(f,`/api/v1/${resource}`)).status,401);
    assert.equal((await request(f,`/api/v1/${resource}`,'forged')).status,401);
    assert.equal((await request(f,`/api/v1/${resource}`,await token(),'POST')).status,405);
    assert.equal((await request(f,`/api/v1/${resource}?public=1`,await token())).status,404);
  }
});

test('authenticated private details include draft rows while public API stays closed and DB stays unchanged', async t => {
  const db=createTestDatabase();t.after(db.close);
  db.sqlite.exec('UPDATE contacts SET is_public=0; UPDATE accounts SET is_public=0');
  const f=fixture();f.env.REVIEW_DB=db.env.DB;
  const jwt=await token();
  const before=db.sqlite.prepare('SELECT * FROM publication_settings').all();
  for(const [resource,parse] of [['contacts',parseContacts],['accounts',parseAccounts]]) {
    const response=await request(f,`/api/v1/${resource}`,jwt);
    assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
    const text=await response.text();assert.doesNotMatch(text,/is_public|updated_at|sort_order/);
    const body=JSON.parse(text);parse(body);
    if(resource==='contacts')assert(body.data.families.some(group=>group.members.length>0));
    else assert(body.data.groups.some(group=>group.accounts.some(account=>account.number==='000-0000-0000')));
    const head=await request(f,`/api/v1/${resource}`,jwt,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
    assert.equal((await publicWorker.fetch(new Request(`https://public.example/api/v1/${resource}`),db.env)).status,404);
  }
  assert.deepEqual(db.sqlite.prepare('SELECT * FROM publication_settings').all(),before);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM accounts WHERE is_public=1').get().n,0);
});

test('review details return empty groups or sanitized failure without affecting photo assets', async t => {
  const db=createTestDatabase();t.after(db.close);
  db.sqlite.exec('DELETE FROM contacts; DELETE FROM accounts');
  const f=fixture();f.env.REVIEW_DB=db.env.DB;const jwt=await token();
  const body=await (await request(f,'/api/v1/contacts',jwt)).json();
  assert.deepEqual(body.data.families,[{side:'groom',members:[]},{side:'bride',members:[]}]);
  db.sqlite.exec('DELETE FROM publication_settings');
  assert.equal((await request(f,'/api/v1/accounts',jwt)).status,503);
  f.env.REVIEW_DB={batch(){throw new Error('SQL private account value');},prepare(){return {};}};
  const response=await request(f,'/api/v1/accounts',jwt);assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:{code:'SERVICE_UNAVAILABLE'}});
  assert.equal((await request(f,'/api/v1/photos',jwt)).status,200);
});
