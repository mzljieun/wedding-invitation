import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const input = process.argv[2];
assert.ok(input && path.isAbsolute(input),'Pass a private manifest.json absolute path');
assert.ok(!realpathSync(input).startsWith(root + path.sep),'Keep actual manifest outside the repository');
const directory = realpathSync(path.dirname(input));
const manifest = JSON.parse(readFileSync(input));
assert.equal(manifest.status,'local-review-only');
assert.ok(manifest.photos.length > 0 && manifest.photos.length <= 30);
const temporary = mkdtempSync(path.join(tmpdir(),'wedding-private-review-'));
try {
  const assembled = path.join(temporary,'build');
  execFileSync(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'build','--config','vite.review.config.js','--outDir',assembled,'--emptyOutDir'],{
    cwd:root,stdio:'inherit',env:{...process.env,VITE_API_BASE_URL:'',VITE_NAVER_MAP_CLIENT_ID:'',VITE_VENUE_LATITUDE:'',VITE_VENUE_LONGITUDE:'',VITE_TMAP_DESTINATION_URL:'',VITE_KAKAO_NAVI_DESTINATION_URL:''},
  });
  renameSync(path.join(assembled,'review.html'),path.join(assembled,'index.html'));
  const photos = [], ids = new Set(), variants = new Set();
  let bytes = 0;
  for (const item of [...manifest.photos].sort((a,b)=>a.sortOrder-b.sortOrder)) {
    const id = item.photoId;
    assert.match(id,/^gallery-[0-9]{2}$/); assert.ok(!ids.has(id)); ids.add(id);
    const photo = {id,revision:'v1',alt:`함께한 순간 ${photos.length+1}`};
    for (const variant of ['thumbnail','full']) {
      const matches = manifest.files.filter(f=>f.photoId===id && f.variant===variant);
      assert.equal(matches.length,1);const file = matches[0];
      assert.equal(file.revision,'v1');assert.equal(file.file,`${id}/v1/${variant}.jpg`);assert.equal(file.contentType,'image/jpeg');
      const original = realpathSync(path.join(directory,file.file));assert.ok(original.startsWith(directory+path.sep));
      const data = readFileSync(original);
      assert.equal(data.length,file.byteSize);assert.equal(createHash('sha256').update(data).digest('hex'),file.sha256);
      assert.equal(data.readUInt16BE(0),0xffd8);
      assert.ok(Number.isSafeInteger(file.width) && file.width>0 && Number.isSafeInteger(file.height) && file.height>0);
      const target = path.join(assembled,'__review',file.file);mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,data);
      variants.add(`${id}/${variant}`);bytes+=data.length;
      photo[variant] = {url:`/api/v1/media/${id}/v1/${variant}`,width:file.width,height:file.height};
    }
    photos.push(photo);
  }
  assert.equal(manifest.files.length,variants.size);
  writeFileSync(path.join(assembled,'__review/photos.json'),JSON.stringify({version:1,data:{photos}}));
  const output = path.join(root,'dist-private-review');rmSync(output,{recursive:true,force:true});cpSync(assembled,output,{recursive:true});
  console.log(`Local private artifact: ${photos.length} photos / ${variants.size} JPEGs / ${bytes} bytes. No upload or deployment.`);
} finally { rmSync(temporary,{recursive:true,force:true}); }
