// Local photo review only: no database, cloud credentials, uploads or publication.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const manifestPath = process.argv[2];
assert.ok(manifestPath && path.isAbsolute(manifestPath), 'Pass an absolute private manifest.json path');
const root = realpathSync(path.dirname(manifestPath));
const manifest = JSON.parse(readFileSync(manifestPath));
assert.equal(manifest.status, 'local-review-only');
assert.ok(manifest.photos.length > 0 && manifest.photos.length <= 30);
const media = new Map(), photos = [], ids = new Set();
const hash = data => createHash('sha256').update(data).digest('hex');
for (const item of [...manifest.photos].sort((a,b) => a.sortOrder - b.sortOrder)) {
  const id = item.photoId;
  assert.match(id, /^gallery-[0-9]{2}$/); assert.ok(!ids.has(id)); ids.add(id);
  const photo = {id, revision:'v1', alt:`함께한 순간 ${item.sortOrder}`};
  for (const variant of ['thumbnail','full']) {
    const files = manifest.files.filter(f => f.photoId === id && f.variant === variant);
    assert.equal(files.length,1); const file = files[0];
    assert.equal(file.revision,'v1'); assert.equal(file.file,`${id}/v1/${variant}.jpg`);
    assert.equal(file.contentType,'image/jpeg');
    const filename = realpathSync(path.join(root,file.file));
    assert.ok(filename.startsWith(root + path.sep),'Image must stay inside private output folder');
    const bytes = readFileSync(filename);
    assert.equal(bytes.length,file.byteSize); assert.equal(hash(bytes),file.sha256);
    assert.equal(bytes.readUInt16BE(0),0xffd8);
    assert.ok(Number.isSafeInteger(file.width) && file.width > 0 && Number.isSafeInteger(file.height) && file.height > 0);
    const url = `/api/v1/media/${id}/v1/${variant}`;
    media.set(url,bytes); photo[variant] = {url,width:file.width,height:file.height};
  }
  photos.push(photo);
}
assert.equal(manifest.files.length,media.size);
const album = Buffer.from(JSON.stringify({version:1,data:{photos}}));
const origins = new Set(['http://127.0.0.1:5174']);
const server = createServer((request,response) => {
  const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const send = (status,body,type='application/json') => {
    response.writeHead(status,{...headers,'Content-Type':type,'Content-Length':Buffer.byteLength(body)});
    response.end(request.method === 'HEAD' ? undefined : body);
  };
  const error = (status,code) => send(status,JSON.stringify({error:{code}}));
  if (request.headers.host !== '127.0.0.1:8789') return error(403,'HOST_NOT_ALLOWED');
  const origin = request.headers.origin;
  if ((origin && !origins.has(origin)) || request.headers['sec-fetch-site'] === 'cross-site') return error(403,'ORIGIN_NOT_ALLOWED');
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  if (request.method === 'OPTIONS') {
    if (!origins.has(origin)) return error(403,'ORIGIN_NOT_ALLOWED');
    if (!['GET','HEAD'].includes(request.headers['access-control-request-method'])) return error(405,'METHOD_NOT_ALLOWED');
    response.writeHead(204,{...headers,'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'Accept'}); return response.end();
  }
  if (!['GET','HEAD'].includes(request.method)) return error(405,'METHOD_NOT_ALLOWED');
  const url = new URL(request.url,'http://127.0.0.1:8789');
  if (url.search) return error(404,'NOT_FOUND');
  if (url.pathname === '/api/v1/photos') return send(200,album);
  if (media.has(url.pathname)) return send(200,media.get(url.pathname),'image/jpeg');
  if (['/api/v1/contacts','/api/v1/accounts'].includes(url.pathname)) return error(404,'INVITATION_UNAVAILABLE');
  return error(404,'NOT_FOUND');
});
server.on('error',error => { console.error(error.code === 'EADDRINUSE' ? 'Local review port 8789 is already in use' : 'Local review server failed'); process.exitCode=1; });
server.listen(8789,'127.0.0.1',() => console.log(`Local-only gallery review: ${photos.length} photos at http://127.0.0.1:8789; no cloud requests`));
process.once('SIGTERM',() => server.close());
process.once('SIGINT',() => server.close());
