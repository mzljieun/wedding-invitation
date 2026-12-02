import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { createTestDatabase } from './support/database.js';

const paths = ['contacts', 'accounts', 'photos'];
const request = (resource, env, options) => worker.fetch(new Request(`http://localhost/api/v1/${resource}`, options), env);

test('draft, closed, and missing publication settings never expose data', async t => {
  const db = createTestDatabase(); t.after(db.close);
  for (const status of ['draft', 'closed', 'missing']) {
    if (status === 'missing') db.sqlite.exec('DELETE FROM publication_settings');
    else db.sqlite.prepare('UPDATE publication_settings SET status = ?').run(status);
    for (const resource of paths) {
      const response = await request(resource, db.env);
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), {
        error: { code: 'INVITATION_UNAVAILABLE', message: '서버 정보는 아직 공개되지 않았습니다.' },
      });
    }
  }
});

test('published data is grouped and whitelisted; strings and nulls are preserved', async t => {
  const db = createTestDatabase(); t.after(db.close); db.publish();
  const contacts = await request('contacts', db.env);
  assert.equal(contacts.status, 200);
  assert.equal(contacts.headers.get('Cache-Control'), 'no-store');
  const body = await contacts.json();
  assert.equal(body.version, 2);
  assert.deepEqual(body.data.families.map(group => group.side), ['groom', 'bride']);
  assert.deepEqual(body.data.families[1].members, [
    { id: 'demo-bride', role: 'bride', name: '예시 신부', phone: null },
  ]);
  const accounts = await (await request('accounts', db.env)).json();
  assert.deepEqual(accounts.data.groups[0].accounts, []);
  assert.equal(accounts.data.groups[1].accounts[0].number, '000-0000-0000');
  for (const resource of paths) {
    const text = await (await request(resource, db.env)).text();
    assert.doesNotMatch(text, /hidden|is_public|object_key|byte_size|updated_at|sort_order/);
  }
});

test('only complete public photos are returned in stable order with API-relative URLs', async t => {
  const db = createTestDatabase(); t.after(db.close); db.publish();
  const { data } = await (await request('photos', db.env)).json();
  assert.deepEqual(data.photos.map(photo => photo.id), ['demo-photo-02', 'demo-photo-01']);
  assert.deepEqual(data.photos[0].thumbnail, {
    url: '/api/v1/media/demo-photo-02/v1/thumbnail', width: 800, height: 1200,
  });
  assert.equal(data.photos[0].full.url, '/api/v1/media/demo-photo-02/v1/full');
});

test('photo list is capped at 30 regardless of caller query parameters', async t => {
  const db = createTestDatabase(); t.after(db.close); db.publish();
  for (let i = 0; i < 35; i++) {
    const id = `extra-${i}`;
    db.sqlite.prepare('INSERT INTO photos (id, alt, revision, is_public, sort_order) VALUES (?, ?, ?, 1, ?)')
      .run(id, '가짜 추가 사진', 'v1', i + 50);
    for (const variant of ['thumbnail', 'full']) {
      db.sqlite.prepare(`INSERT INTO photo_files
        (photo_id, variant, object_key, content_type, width, height, byte_size)
        VALUES (?, ?, ?, 'image/webp', 800, 1200, 100)`)
        .run(id, variant, `${id}/${variant}.webp`);
    }
  }
  const { data } = await (await request('photos?limit=999&is_public=0', db.env)).json();
  assert.equal(data.photos.length, 30);
  assert.equal(data.photos[0].id, 'demo-photo-02');
});

test('closing publication takes effect on the next read', async t => {
  const db = createTestDatabase(); t.after(db.close); db.publish();
  assert.equal((await request('contacts', db.env)).status, 200);
  db.sqlite.exec("UPDATE publication_settings SET status = 'closed'");
  for (const resource of paths) assert.equal((await request(resource, db.env)).status, 404);
});

test('schema constraints and repeatable fixture import protect the local data model', t => {
  const db = createTestDatabase(); t.after(db.close);
  assert.throws(() => db.sqlite.exec("UPDATE contacts SET is_public = 2"));
  assert.throws(() => db.sqlite.exec("UPDATE contacts SET phone = 'not-a-phone'"));
  assert.throws(() => db.sqlite.exec("UPDATE publication_settings SET status = 'unknown'"));
  assert.throws(() => db.sqlite.exec("UPDATE photo_files SET variant = 'cover'"));
  assert.throws(() => db.sqlite.exec("UPDATE photo_files SET photo_id = 'missing'"));
  db.publish();
  db.sqlite.exec(readFileSync(new URL('../fixtures/seed.sql', import.meta.url), 'utf8'));
  assert.equal(db.sqlite.prepare('SELECT count(*) AS total FROM contacts').get().total, 3);
  assert.equal(db.sqlite.prepare('SELECT status FROM publication_settings').get().status, 'published');
});

test('missing binding and database failures become sanitized 503 responses', async () => {
  const failing = { DB: { prepare() { throw Error('secret-database-credential'); } } };
  for (const env of [{}, failing]) {
    for (const resource of paths) {
      const response = await request(resource, env);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), {
        error: { code: 'SERVICE_UNAVAILABLE', message: '잠시 후 다시 시도해 주세요.' },
      });
    }
  }
});

test('data writes are rejected without touching the database', async () => {
  const env = { DB: { prepare() { throw Error('must not reach database'); } } };
  for (const resource of paths) {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD']) {
      const response = await request(resource, env, { method });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get('Allow'), 'GET, OPTIONS');
    }
  }
});

test('CORS uses an exact origin allowlist for data and its error responses', async t => {
  const db = createTestDatabase(); t.after(db.close);
  const origin = 'http://127.0.0.1:4199';
  const closed = await request('contacts', db.env, { headers: { Origin: origin } });
  assert.equal(closed.status, 404);
  assert.equal(closed.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(closed.headers.get('Vary'), 'Origin');
  assert.equal(closed.headers.get('Access-Control-Allow-Credentials'), null);
  db.publish();
  assert.equal((await request('contacts', db.env)).status, 200);
  assert.equal((await request('contacts', db.env, { headers: { Origin: 'https://untrusted.example' } })).status, 403);
  const options = await request('contacts', db.env, {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(await options.text(), '');
  assert.equal((await request('contacts', db.env, {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
  })).status, 405);
});
