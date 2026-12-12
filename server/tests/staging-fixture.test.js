import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { createTestDatabase } from './support/database.js';

const sql = readFileSync(new URL('../fixtures/staging-seed.sql', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../fixtures/media/manifest.json', import.meta.url), 'utf8'));

test('staging seed stays draft, contains synthetic data, and matches all four real JPEG files', async t => {
  const db = createTestDatabase('staging-seed.sql'); t.after(db.close);
  assert.equal(db.sqlite.prepare('SELECT status FROM publication_settings').get().status, 'draft');
  const counts = ['contacts', 'accounts', 'photos', 'photo_files'].map(table => db.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count);
  assert.deepEqual(counts, [3, 2, 4, 7]);
  assert.ok(db.sqlite.prepare('SELECT id,name,phone FROM contacts').all().every(row => row.id.startsWith('demo-') && row.name.includes('예시') && row.phone === null));
  assert.ok(db.sqlite.prepare('SELECT holder,account_number FROM accounts').all().every(row => row.holder.includes('예시') && row.account_number.startsWith('000-')));
  for (const file of manifest) {
    const row = db.sqlite.prepare('SELECT object_key,content_type,width,height,byte_size FROM photo_files WHERE photo_id=? AND variant=?').get(file.photoId, file.variant);
    assert.deepEqual({ ...row }, { object_key: file.objectKey, content_type: file.contentType, width: file.width, height: file.height, byte_size: file.byteSize });
    const bytes = readFileSync(new URL(`../fixtures/media/${file.file}`, import.meta.url));
    assert.equal(row.byte_size, bytes.length); assert.equal(bytes.readUInt16BE(0), 0xffd8);
  }
  assert.equal((await worker.fetch(new Request('http://localhost/api/v1/photos'), db.env)).status, 404);
  db.publish();
  const response = await worker.fetch(new Request('http://localhost/api/v1/photos'), db.env);
  const { data } = await response.json();
  assert.deepEqual(data.photos.map(photo => photo.id), ['demo-photo-02', 'demo-photo-01']);
  assert.doesNotMatch(JSON.stringify(data), /hidden|incomplete|object_key|byte_size/);
});

test('reapplying the synthetic staging seed does not overwrite rows or change publication/version', t => {
  const db = createTestDatabase('staging-seed.sql'); t.after(db.close);
  db.sqlite.exec("UPDATE publication_settings SET status='closed',version=5; UPDATE accounts SET holder='유지할 예시 예금주' WHERE id='demo-account'");
  db.sqlite.exec(sql);
  const setting = db.sqlite.prepare('SELECT status,version FROM publication_settings').get();
  assert.equal(setting.status, 'closed'); assert.equal(setting.version, 5);
  assert.equal(db.sqlite.prepare("SELECT holder FROM accounts WHERE id='demo-account'").get().holder, '유지할 예시 예금주');
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM photo_files').get().count, 7);
});
