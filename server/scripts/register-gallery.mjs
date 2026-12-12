// Explicit production-only initial registration. Never reads source photo names.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as sqlite from 'node:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [mode, manifestPath] = process.argv.slice(2);
assert.ok(['check', 'upload', 'register', 'verify'].includes(mode) && path.isAbsolute(manifestPath || ''),
  'Usage: node scripts/register-gallery.mjs check|upload|register|verify /absolute/private/manifest.json');
const config = JSON.parse(readFileSync(path.join(root, 'wrangler.production.jsonc')));
const bucket = 'wedding-invitation-production-photos';
assert.equal(config.name, 'wedding-invitation-api-production');
assert.equal(config.d1_databases[0].database_id, 'f5328720-7989-4d87-9e8d-8a3d4e0c74c2');
assert.equal(config.r2_buckets[0].bucket_name, bucket);
// A deployed endpoint is independent of the DB publication gate.
assert.equal(typeof config.workers_dev, 'boolean');
assert.equal(config.preview_urls, false);
const manifestBytes = readFileSync(manifestPath);
const manifest = JSON.parse(manifestBytes);
assert.equal(manifest.status, 'local-review-only');
const directory = path.dirname(manifestPath);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const ids = manifest.photos.map(p => p.photoId);
assert.ok(ids.length > 0 && ids.length <= 30);
assert.equal(new Set(ids).size, ids.length);
assert.equal(manifest.files.length, ids.length * 2);
const variants = new Set(), keys = new Set();
for (const [index, photo] of manifest.photos.entries()) {
  assert.equal(photo.photoId, `gallery-${String(index + 1).padStart(2, '0')}`);
  assert.equal(photo.sortOrder, index + 1);
  assert.equal(photo.isPublic, false);
}
for (const file of manifest.files) {
  assert.ok(ids.includes(file.photoId));
  assert.equal(file.revision, 'v1');
  assert.ok(['thumbnail', 'full'].includes(file.variant));
  assert.equal(file.file, `${file.photoId}/v1/${file.variant}.jpg`);
  assert.equal(file.objectKey, `media/${file.file}`);
  assert.equal(file.contentType, 'image/jpeg');
  for (const number of [file.width, file.height, file.byteSize]) assert.ok(Number.isSafeInteger(number) && number > 0);
  const bytes = readFileSync(path.join(directory, file.file));
  assert.equal(bytes.length, file.byteSize); assert.equal(hash(bytes), file.sha256);
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  variants.add(`${file.photoId}/${file.variant}`); keys.add(file.objectKey);
}
assert.equal(variants.size, manifest.files.length); assert.equal(keys.size, manifest.files.length);
const quote = value => `'${String(value).replaceAll("'", "''")}'`;
const statements = manifest.photos.map(p => `INSERT INTO photos(id,alt,revision,is_public,sort_order) VALUES(${quote(p.photoId)},${quote(`함께한 순간 ${p.sortOrder}`)},'v1',0,${p.sortOrder});`);
statements.push(...manifest.files.map(f => `INSERT INTO photo_files(photo_id,variant,object_key,content_type,width,height,byte_size) VALUES(${[f.photoId,f.variant,f.objectKey,f.contentType].map(quote).join(',')},${f.width},${f.height},${f.byteSize});`));
statements.push("UPDATE publication_settings SET version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id='main' AND status='draft' AND version=1;");
const sql = statements.join('\n');
const Database = sqlite.Database ?? sqlite.DatabaseSync;
const memory = new Database(':memory:');
memory.exec('PRAGMA foreign_keys=ON'); memory.exec(readFileSync(path.join(root, 'migrations/0001_initial.sql'), 'utf8')); memory.exec(sql);
assert.equal(memory.prepare('SELECT COUNT(*) AS n FROM photo_files').get().n, ids.length * 2);
assert.deepEqual({ ...memory.prepare('SELECT status,version FROM publication_settings').get() }, { status:'draft', version:2 });
assert.equal(memory.prepare('PRAGMA foreign_key_check').all().length, 0); memory.close();
const work = path.join(root, '.wrangler/production-registration'); mkdirSync(work, { recursive:true });
const sqlFile = path.join(work, 'photos.sql'); writeFileSync(sqlFile, sql);
const proofFile = path.join(work, 'upload-proof.json');
function wrangler(args) {
  return execFileSync(process.execPath, [path.join(root,'node_modules/wrangler/bin/wrangler.js'), ...args, '--config','wrangler.production.jsonc'], {cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
}
function query(sql) {
  const results = JSON.parse(wrangler(['d1','execute','DB','--remote','--command',sql,'--json']));
  assert.ok(results.every(r => r.success)); return results.map(r => r.results);
}
function emptyDraft() {
  const [settings, counts] = query("SELECT status,version FROM publication_settings; SELECT (SELECT COUNT(*) FROM photos) AS photos,(SELECT COUNT(*) FROM photo_files) AS files,(SELECT COUNT(*) FROM contacts) AS contacts,(SELECT COUNT(*) FROM accounts) AS accounts;");
  assert.deepEqual(settings,[{status:'draft',version:1}]);
  assert.deepEqual(counts,[{photos:0,files:0,contacts:0,accounts:0}]);
}
console.log(`Local checks passed: ${ids.length} photos, ${manifest.files.length} files; initial SQL validated with real migration`);
if (mode === 'upload') {
  emptyDraft();
  const info = JSON.parse(wrangler(['r2','bucket','info',bucket,'--json']));
  assert.equal(Number(info.object_count),0,'Initial upload requires empty bucket; inspect partial runs before retrying');
  const downloaded = mkdtempSync(path.join(tmpdir(),'wedding-production-r2-'));
  for (const [index,file] of manifest.files.entries()) {
    const key = `${bucket}/${file.objectKey}`;
    wrangler(['r2','object','put',key,'--remote','--file',path.join(directory,file.file),'--content-type',file.contentType,'--storage-class','Standard']);
    const target = path.join(downloaded,`${index}.jpg`);
    wrangler(['r2','object','get',key,'--remote','--file',target]);
    const bytes=readFileSync(target); assert.equal(bytes.length,file.byteSize); assert.equal(hash(bytes),file.sha256);
    console.log(`Uploaded and verified ${index+1}/${manifest.files.length}: ${file.photoId}/${file.variant}`);
  }
  emptyDraft();
  writeFileSync(proofFile,JSON.stringify({bucket,manifestSHA256:hash(manifestBytes),verified:manifest.files.length,bytes:manifest.files.reduce((n,f)=>n+f.byteSize,0)},null,2));
  console.log('Upload proof saved; D1 unchanged, draft/version1');
} else if (mode === 'register' || mode === 'verify') {
  const proof=JSON.parse(readFileSync(proofFile));
  assert.equal(proof.bucket,bucket); assert.equal(proof.manifestSHA256,hash(manifestBytes)); assert.equal(proof.verified,manifest.files.length);
  if (mode === 'register') {
    emptyDraft();
    // D1 file imports print progress before JSON, even with --json.
    const output=wrangler(['d1','execute','DB','--remote','--file',sqlFile,'--json']);
    const start=output.search(/^\s*\[/m); assert.ok(start >= 0, 'Missing D1 import JSON');
    const response=JSON.parse(output.slice(start)); assert.ok(response.every(r=>r.success));
  }
  const [settings, photos, files, foreignKeys, counts] = query("SELECT status,version FROM publication_settings; SELECT id,alt,revision,is_public,sort_order FROM photos ORDER BY sort_order; SELECT photo_id,variant,object_key,content_type,width,height,byte_size FROM photo_files ORDER BY photo_id,variant; PRAGMA foreign_key_check; SELECT (SELECT COUNT(*) FROM contacts) AS contacts,(SELECT COUNT(*) FROM accounts) AS accounts;");
  assert.deepEqual(settings,[{status:'draft',version:2}]); assert.equal(photos.length,ids.length); assert.equal(files.length,manifest.files.length);
  assert.deepEqual(photos,manifest.photos.map(p=>({id:p.photoId,alt:`함께한 순간 ${p.sortOrder}`,revision:'v1',is_public:0,sort_order:p.sortOrder})));
  const expected=manifest.files.map(f=>({photo_id:f.photoId,variant:f.variant,object_key:f.objectKey,content_type:f.contentType,width:f.width,height:f.height,byte_size:f.byteSize})).sort((a,b)=>a.photo_id.localeCompare(b.photo_id)||a.variant.localeCompare(b.variant));
  assert.deepEqual(files,expected); assert.deepEqual(foreignKeys,[]); assert.deepEqual(counts,[{contacts:0,accounts:0}]);
  console.log(`D1 registration verified: ${photos.length} photos/${files.length} variants; draft/version2; all is_public=0; contacts/accounts unchanged`);
}
