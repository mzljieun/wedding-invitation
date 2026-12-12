import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import worker from '../src/review/bootstrap.js';

test('bootstrap refuses every method and resource without reading bindings or identity', async () => {
  const env = new Proxy({}, { get() { throw new Error('No binding may be read'); } });
  for (const path of ['/', '/index.html', '/assets/app.js', '/api/v1/photos', '/api/v1/contacts',
    '/api/v1/accounts', '/api/v1/media/gallery-01/v1/full', '/__review/photos.json',
    '/__review/gallery-01/v1/full.jpg', '/cdn-cgi/access/get-identity']) {
    for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS']) {
      const response = await worker.fetch(new Request(`https://review.example${path}`, {
        method, headers: { 'Cf-Access-Jwt-Assertion': 'forged', Cookie: 'CF_Authorization=forged' },
      }), env);
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(response.headers.get('access-control-allow-origin'), null);
      if (method === 'HEAD') assert.equal(await response.text(), '');
      else assert.deepEqual(await response.json(), { error: { code: 'REVIEW_NOT_READY' } });
    }
  }
});

test('bootstrap config contains only the reviewed entry and no assets or service bindings', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.review-bootstrap.jsonc', import.meta.url)));
  assert.deepEqual(config, {
    $schema: 'node_modules/wrangler/config-schema.json',
    name: 'wedding-invitation-review', main: 'src/review/bootstrap.js',
    compatibility_date: '2026-11-25', workers_dev: false, preview_urls: false,
  });
});
