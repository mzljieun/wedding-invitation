import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8'));
const bucket = config.r2_buckets.find(item => item.binding === 'MEDIA');
const database = config.d1_databases.find(item => item.binding === 'DB');
assert.ok(bucket?.remote === false && bucket.bucket_name.endsWith('-local'));
assert.ok(database?.remote === false && database.database_name.endsWith('-local'));

const directory = path.join(root, 'fixtures/media');
const manifest = JSON.parse(readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
assert.equal(manifest.length, 4);
const unique = new Set();
for (const item of manifest) {
  assert.match(item.photoId, /^demo-photo-0[12]$/);
  assert.equal(item.revision, 'v1');
  assert.ok(['thumbnail', 'full'].includes(item.variant));
  const number = item.photoId.slice(-2);
  assert.equal(item.file, `demo-${number}-${item.variant}.jpg`);
  assert.equal(item.objectKey, `demo/${number}/v1/${item.variant}.jpg`);
  assert.equal(item.contentType, 'image/jpeg');
  const bytes = readFileSync(path.join(directory, item.file));
  assert.equal(bytes.length, item.byteSize);
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  assert.ok(Number.isInteger(item.width) && item.width > 0 && Number.isInteger(item.height) && item.height > 0);
  unique.add(`${item.photoId}/${item.variant}`);
}
assert.equal(unique.size, 4);

function wrangler(args, capture = false) {
  return execFileSync(process.execPath, [path.join(root, 'node_modules/wrangler/bin/wrangler.js'), ...args], {
    cwd: root, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit',
  });
}

const result = JSON.parse(wrangler(['d1', 'execute', 'DB', '--local', '--json', '--command',
  "SELECT id, revision, alt FROM photos WHERE id IN ('demo-photo-01', 'demo-photo-02')"], true));
const rows = result.flatMap(item => item.results || []);
assert.equal(rows.length, 2, 'Run local db:migrate and db:seed first.');
assert.ok(rows.every(row => row.revision === 'v1' && row.alt.startsWith('예시 사진')), 'Only unchanged synthetic demo photos may be seeded.');

for (const item of manifest) {
  wrangler(['r2', 'object', 'put', `${bucket.bucket_name}/${item.objectKey}`, '--local',
    '--file', path.join(directory, item.file), '--content-type', item.contentType]);
}

const quote = value => `'${String(value).replaceAll("'", "''")}'`;
const sql = manifest.map(item => `INSERT INTO photo_files
  (photo_id, variant, object_key, content_type, width, height, byte_size)
  VALUES (${[item.photoId, item.variant, item.objectKey, item.contentType].map(quote).join(', ')}, ${item.width}, ${item.height}, ${item.byteSize})
  ON CONFLICT(photo_id, variant) DO UPDATE SET
    object_key=excluded.object_key, content_type=excluded.content_type,
    width=excluded.width, height=excluded.height, byte_size=excluded.byte_size,
    updated_at=CURRENT_TIMESTAMP;`).join('\n');
const temporary = path.join(root, '.wrangler/fixtures');
mkdirSync(temporary, { recursive: true });
const sqlFile = path.join(temporary, 'media.sql');
writeFileSync(sqlFile, sql);
wrangler(['d1', 'execute', 'DB', '--local', '--file', sqlFile]);
console.log('Seeded four local demo images and synchronized D1 metadata. Publication status unchanged.');
