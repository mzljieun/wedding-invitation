import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPublicClientEnv } from '../../config/public-client-env.js';

test('allows only reviewed public frontend settings and leaves server-only env outside the browser contract', () => {
  assert.doesNotThrow(() => assertPublicClientEnv({
    VITE_API_BASE_URL: 'https://api.example.test',
    VITE_NAVER_MAP_CLIENT_ID: 'public-example',
    VITE_VENUE_LATITUDE: '37', VITE_VENUE_LONGITUDE: '127',
    VITE_TMAP_DESTINATION_URL: 'https://map.example.test/place?id=demo',
    VITE_KAKAO_NAVI_DESTINATION_URL: '',
    MODE: 'production', CLOUDFLARE_API_TOKEN: 'test-only',
  }));
  assert.doesNotThrow(() => assertPublicClientEnv({ VITE_API_BASE_URL: 'http://127.0.0.1:8787' }));
});

test('blocks unknown VITE variables without printing their values', () => {
  for (const name of ['VITE_ADMIN_TOKEN', 'VITE_CLIENT_SECRET', 'VITE_UNREVIEWED_SETTING']) {
    assert.throws(() => assertPublicClientEnv({ [name]: 'synthetic-private-value' }), error =>
      error.message.includes(name) && !error.message.includes('synthetic-private-value'));
  }
});

test('rejects embedded credentials and secret-bearing URLs without leaking values', () => {
  for (const url of ['https://user:synthetic-password@api.example.test', 'http://remote.example.test', 'https://api.example.test?token=synthetic-value']) {
    assert.throws(() => assertPublicClientEnv({ VITE_API_BASE_URL: url }), error => !error.message.includes(url));
  }
  assert.throws(() => assertPublicClientEnv({ VITE_TMAP_DESTINATION_URL: 'https://map.example.test?api_key=synthetic-value' }));
});
