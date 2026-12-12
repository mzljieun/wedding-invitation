import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import worker from '../src/index.js';
import { createTestDatabase } from './support/database.js';

const config = JSON.parse(readFileSync(new URL('../wrangler.staging.jsonc', import.meta.url), 'utf8'));

test('staging origins permit Pages and build preview while draft data stays unavailable', async t => {
  const db = createTestDatabase();
  t.after(() => db.close());
  const env = { ...db.env, ...config.vars };
  for (const origin of ['https://mzljieun.github.io', 'http://127.0.0.1:4173', 'http://127.0.0.1:5173', 'http://localhost:5173']) {
    for (const path of ['/api/v1/photos', '/api/v1/contacts', '/api/v1/accounts', '/api/v1/media/demo-photo-01/v1/thumbnail']) {
      const response = await worker.fetch(new Request(`https://api.example.test${path}`, { headers: { Origin: origin } }), env);
      assert.equal(response.status, 404);
      assert.equal((await response.json()).error.code, 'INVITATION_UNAVAILABLE');
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
      assert.equal(response.headers.get('Access-Control-Allow-Credentials'), null);
      const options = await worker.fetch(new Request(`https://api.example.test${path}`, {
        method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
      }), env);
      assert.equal(options.status, 204);
      assert.equal(options.headers.get('Access-Control-Allow-Origin'), origin);
    }
  }
  for (const origin of ['https://mzljieun.github.io.attacker.test', 'http://mzljieun.github.io', 'https://other.github.io']) {
    const response = await worker.fetch(new Request('https://api.example.test/api/v1/photos', { headers: { Origin: origin } }), env);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
  }
});
