import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { invitationSharing as share } from '../../config/sharing.js';
import { assertSnapshot, reviewedSnapshot, productionApi, base, validateProfile, validateRelease } from '../../scripts/release-artifact.mjs';

function fixture(t) {
  const root=mkdtempSync(path.join(tmpdir(),'wedding-release-test-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const profiles={};
  for(const profile of ['invitation','rollback']) {
    const directory=path.join(root,profile);mkdirSync(path.join(directory,'assets'),{recursive:true});
    writeFileSync(path.join(directory,'.nojekyll'),'');
    writeFileSync(path.join(directory,'assets/app.js'),profile==='invitation'?`const api='${productionApi}';`:'const preparation=true;');
    let head='<title>모바일 청첩장을 준비하고 있습니다</title>';
    if(profile==='invitation') {
      head=`<title>${share.title}</title>`;
      for(const [key,value] of Object.entries({'og:title':share.title,'og:description':share.description,'og:url':share.url,'og:image':new URL(share.imageFile,share.url).href}))head+=`<meta property="${key}" content="${value}">`;
      head+=`<link rel="canonical" href="${share.url}">`;
      mkdirSync(path.join(directory,'social'));cpSync(new URL('../../src/assets/sharing/garden-share-v1.jpg',import.meta.url),path.join(directory,share.imageFile));
    }
    writeFileSync(path.join(directory,'index.html'),`<!doctype html><html><head>${head}</head><body><script src="${base}assets/app.js"></script></body></html>`);
    profiles[profile]=validateProfile(directory,profile);
  }
  writeFileSync(path.join(root,'release-manifest.json'),JSON.stringify({schemaVersion:1,pagesSnapshot:reviewedSnapshot,productionApi,profiles}));
  return root;
}

test('release pair accepts only reviewed snapshot and records both clean profiles', t=>{
  const root=fixture(t);assert.equal(validateRelease(root).profiles.invitation.length,4);
  assert.doesNotThrow(()=>assertSnapshot(reviewedSnapshot));
  assert.throws(()=>assertSnapshot('0'.repeat(40)),/Pages snapshot changed/);
});

test('release refuses modified output bytes or manifest snapshot', t=>{
  const root=fixture(t), file=path.join(root,'invitation/assets/app.js');
  writeFileSync(file,readFileSync(file,'utf8')+'\n// changed');
  assert.throws(()=>validateRelease(root),/Artifact changed/);
  const manifest=JSON.parse(readFileSync(path.join(root,'release-manifest.json')));
  manifest.pagesSnapshot='0'.repeat(40);writeFileSync(path.join(root,'release-manifest.json'),JSON.stringify(manifest));
  assert.throws(()=>validateRelease(root),/Pages snapshot changed/);
});

test('release refuses old preview paths, private assets and symlinks', t=>{
  const root=fixture(t), directory=path.join(root,'invitation');
  for(const file of ['preview/retro/index.html','__review/photos.json','comparison-versions.json']){
    const target=path.join(directory,file);mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,'private');
    assert.throws(()=>validateProfile(directory,'invitation'),/Unexpected file/);rmSync(target);
  }
  const link=path.join(directory,'assets/linked.js');symlinkSync(path.join(directory,'assets/app.js'),link);
  assert.throws(()=>validateProfile(directory,'invitation'),/symlinks/);
});

test('release rejects missing asset references and staging or private API connections', t=>{
  const root=fixture(t), directory=path.join(root,'invitation'), file=path.join(directory,'assets/app.js');
  writeFileSync(file,`const api='https://wedding-invitation-api-staging.wedding-invitation-api.workers.dev';`);
  assert.throws(()=>validateProfile(directory,'invitation'),/Local\/staging\/private/);
  writeFileSync(file,`const api='${productionApi}';`);rmSync(file);
  assert.throws(()=>validateProfile(directory,'invitation'),/HTML asset missing/);
});

test('rollback rejects production data and invitation sharing metadata', t=>{
  const root=fixture(t), directory=path.join(root,'rollback'), file=path.join(directory,'assets/app.js');
  writeFileSync(file,`const api='${productionApi}';`);
  assert.throws(()=>validateProfile(directory,'rollback'),/must not connect/);
  writeFileSync(file,'const preparation=true;');
  const html=path.join(directory,'index.html');writeFileSync(html,readFileSync(html,'utf8').replace('</head>','<meta property="og:image" content="https://example.test/photo.jpg"></head>'));
  assert.throws(()=>validateProfile(directory,'rollback'));
});

test('rollback rejects retained invitation photos even when they are not referenced', t=>{
  const root=fixture(t), directory=path.join(root,'rollback');
  cpSync(new URL('../../src/assets/sharing/garden-share-v1.jpg',import.meta.url),path.join(directory,'assets/cover.jpg'));
  assert.throws(()=>validateProfile(directory,'rollback'),/must not contain invitation photos/);
});
