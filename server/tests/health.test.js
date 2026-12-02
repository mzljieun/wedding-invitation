import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

const request = (path, method = 'GET') => worker.fetch(new Request(`http://localhost${path}`, { method }));

test('health reports liveness without any configured external resource', async () => {
  const response = request('/api/v1/health');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type'), /application\/json/);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual(await response.json(), {
    version: 1,
    data: { status: 'ok', service: 'wedding-invitation-api' },
  });
});

test('health rejects unsupported methods and advertises the supported method', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) {
    const response = request('/api/v1/health', method);
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('Allow'), 'GET');
    assert.equal((await response.json()).error.code, 'METHOD_NOT_ALLOWED');
  }
});

test('unknown and not-yet-implemented endpoints never return placeholder health data', async () => {
  for (const path of ['/', '/api/v1/unknown', '/api/v1/invitation', '/api/v1/media/demo/v1/full']) {
    const response = request(path);
    assert.equal(response.status, 404, path);
    assert.deepEqual(await response.json(), {
      error: { code: 'ROUTE_NOT_FOUND', message: '요청한 경로가 없습니다.' },
    });
  }
});
