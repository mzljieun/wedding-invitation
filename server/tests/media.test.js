import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';
import { createTestMedia } from './support/media.js';

const path = '/api/v1/media/demo-photo-01/v1/thumbnail';
const key = 'demo/01/v1/thumbnail.jpg';
const request = (env, url = path, options) => worker.fetch(new Request(`http://localhost${url}`, options), env);

test('GET streams the exact JPEG with approved headers, ignoring untrusted object metadata', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  const response = await request(db.env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(response.headers.get('Content-Length'), String(db.objects.get(key).bytes.length));
  assert.equal(response.headers.get('Cache-Control'), 'private, max-age=300');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Accept-Ranges'), 'none');
  assert.equal(response.headers.get('ETag'), db.objects.get(key).httpEtag);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), db.objects.get(key).bytes);
});

test('HEAD returns image metadata without fetching a body', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  const response = await request(db.env, path, { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(response.headers.get('Content-Length'), String(db.objects.get(key).size));
  assert.equal((await response.arrayBuffer()).byteLength, 0);
  assert.deepEqual(db.calls, [['head', key]]);
});

test('draft, closed, and missing publication settings stop GET and HEAD before R2', async t => {
  const db = createTestMedia(); t.after(db.close);
  for (const status of ['draft', 'closed', 'missing']) {
    if (status === 'missing') db.sqlite.exec('DELETE FROM publication_settings');
    else db.sqlite.prepare('UPDATE publication_settings SET status=?').run(status);
    for (const method of ['GET', 'HEAD']) {
      const response = await request(db.env, path, { method });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      if (method === 'HEAD') assert.equal(await response.text(), '');
      else assert.equal((await response.json()).error.code, 'INVITATION_UNAVAILABLE');
    }
  }
  assert.equal(db.calls.length, 0);
});

test('private, incomplete, missing, or old-revision photos cannot reach R2', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  for (const url of [
    '/api/v1/media/demo-hidden-photo/v1/full',
    '/api/v1/media/demo-incomplete-photo/v1/thumbnail',
    '/api/v1/media/missing/v1/full',
    '/api/v1/media/demo-photo-01/v0/full',
  ]) {
    const response = await request(db.env, url);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'MEDIA_NOT_FOUND');
  }
  assert.equal(db.calls.length, 0);
});

test('arbitrary paths, encoded separators, unsupported variants, and transformations are rejected', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  for (const url of [
    '/api/v1/media/demo-photo-01/v1/original',
    '/api/v1/media/demo%2Fphoto/v1/full',
    '/api/v1/media/%2e%2e%2fprivate/v1/full',
    '/api/v1/media/demo-photo-01/v1/full/extra',
    `${path}?key=private-secret.jpg`,
    `${path}?width=9999`,
  ]) assert.equal((await request(db.env, url)).status, 404, url);
  assert.equal(db.calls.length, 0);
});

test('missing objects return 404; binding failures and size mismatches are sanitized 503', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  const object = db.objects.get(key);
  db.objects.delete(key);
  assert.equal((await request(db.env)).status, 404);
  db.objects.set(key, { ...object, size: object.size + 1 });
  assert.equal((await request(db.env)).status, 503);
  delete db.env.MEDIA;
  const unavailable = await request(db.env);
  assert.deepEqual(await unavailable.json(), {
    error: { code: 'SERVICE_UNAVAILABLE', message: '잠시 후 다시 시도해 주세요.' },
  });
  assert.equal((await request({})).status, 503);
});

test('conditional requests support quoted, weak, list, and wildcard ETags after authorization', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  const etag = db.objects.get(key).httpEtag;
  for (const value of [etag, `W/${etag}`, `"different", ${etag}`, '*']) {
    const response = await request(db.env, path, { headers: { 'If-None-Match': value } });
    assert.equal(response.status, 304);
    assert.equal(await response.text(), '');
    assert.equal(response.headers.get('Content-Length'), null);
    assert.equal(response.headers.get('Cache-Control'), 'private, max-age=300');
  }
  assert.equal((await request(db.env, path, { headers: { 'If-None-Match': '"different"' } })).status, 200);
  db.calls.length = 0;
  db.sqlite.exec("UPDATE publication_settings SET status='closed'");
  assert.equal((await request(db.env, path, { headers: { 'If-None-Match': etag } })).status, 404);
  assert.equal(db.calls.length, 0);
});

test('media rejects writes and applies HEAD preflight and CORS without credentials', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const response = await request(db.env, path, { method });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('Allow'), 'GET, HEAD, OPTIONS');
  }
  const origin = 'http://127.0.0.1:4199';
  const options = await request(db.env, path, { method: 'OPTIONS', headers: {
    Origin: origin, 'Access-Control-Request-Method': 'HEAD',
  } });
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('Access-Control-Allow-Headers'), 'Accept, If-None-Match');
  const image = await request(db.env, path, { method: 'HEAD', headers: { Origin: origin } });
  assert.equal(image.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(image.headers.get('Access-Control-Expose-Headers'), 'ETag');
  assert.equal(image.headers.get('Access-Control-Allow-Credentials'), null);
  const denied = await request(db.env, path, { method: 'HEAD', headers: { Origin: 'https://untrusted.example' } });
  assert.equal(denied.status, 403);
  assert.equal(await denied.text(), '');
});
