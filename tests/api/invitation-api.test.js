import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/services/api/client.js';
import { createInvitationApi } from '../../src/services/api/invitation-api.js';
import { parseAccounts, parseContacts, parsePhotos } from '../../src/services/api/contracts.js';
import worker from '../../server/src/index.js';
import { createTestMedia } from '../../server/tests/support/media.js';

const baseUrl = 'https://api.example.test';
const json = body => Response.json(body);
const errorCode = (code, status = null) => error => error instanceof ApiError && error.code === code && error.status === status;
const emptyContacts = { version: 1, data: { families: [{ side: 'groom', members: [] }, { side: 'bride', members: [] }] } };
const photo = {
  id: 'demo-01', revision: 'v1', alt: '예시 사진',
  thumbnail: { url: '/api/v1/media/demo-01/v1/thumbnail', width: 800, height: 1200 },
  full: { url: '/api/v1/media/demo-01/v1/full', width: 1200, height: 1800 },
};

test('reads actual server responses and resolves media on API host, preserving null and account strings', async t => {
  const db = createTestMedia(); t.after(db.close); db.publish();
  const calls = [];
  const api = createInvitationApi({ baseUrl: `${baseUrl}/`, fetchImpl: (url, options) => {
    calls.push({ url, options });
    return worker.fetch(new Request(url, options), db.env);
  } });
  const contacts = await api.getContacts();
  assert.equal(contacts.data.families[0].members[0].phone, null);
  const accounts = await api.getAccounts();
  assert.deepEqual(accounts.data.groups[0].accounts, []);
  assert.equal(accounts.data.groups[1].accounts[0].number, '000-0000-0000');
  const photos = await api.getPhotos();
  assert.equal(photos.data.photos.length, 2);
  assert.equal(photos.data.photos[0].thumbnail.url, `${baseUrl}/api/v1/media/demo-photo-02/v1/thumbnail`);
  assert.equal(photos.version, 2);
  assert.equal(calls.length, 3);
  for (const { options } of calls) {
    assert.equal(options.credentials, 'omit');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    assert.equal(options.signal.aborted, false);
  }
  db.sqlite.exec("UPDATE publication_settings SET status='draft'");
  await assert.rejects(api.getPhotos(), errorCode('INVITATION_UNAVAILABLE', 404));
});

test('requires an explicit API origin; rejects credentials, paths, queries and remote HTTP before fetch', async () => {
  let calls = 0;
  const fetchImpl = () => { calls++; return json(emptyContacts); };
  for (const value of [undefined, '', '  ']) {
    await assert.rejects(createInvitationApi({ baseUrl: value, fetchImpl }).getContacts(), errorCode('NOT_CONFIGURED'));
  }
  for (const value of ['/api', 'broken', 'http://remote.example', 'https://user:secret@example.com', `${baseUrl}/api/v1`, `${baseUrl}?key=value`, `${baseUrl}#hash`]) {
    await assert.rejects(createInvitationApi({ baseUrl: value, fetchImpl }).getContacts(), errorCode('INVALID_CONFIG'));
  }
  assert.equal(calls, 0);
  for (const value of ['http://127.0.0.1:8787', 'http://localhost:8787']) {
    await createInvitationApi({ baseUrl: value, fetchImpl }).getContacts();
  }
  assert.equal(calls, 2);
});

test('distinguishes unpublished, HTTP, network, malformed JSON and invalid content type without leaking bodies', async () => {
  const cases = [
    [() => Response.json({ error: { code: 'INVITATION_UNAVAILABLE' } }, { status: 404 }), 'INVITATION_UNAVAILABLE', 404],
    [() => new Response('upstream private error', { status: 503 }), 'HTTP_ERROR', 503],
    [() => Response.json({ error: { code: 'INVITATION_UNAVAILABLE' } }, { status: 500 }), 'HTTP_ERROR', 500],
    [() => { throw new TypeError('private network details'); }, 'NETWORK_ERROR', null],
    [() => new Response('{broken', { headers: { 'Content-Type': 'application/json' } }), 'INVALID_RESPONSE', null],
    [() => new Response('<html>proxy page</html>'), 'INVALID_RESPONSE', null],
    [() => json({ version: 1, data: { families: 'invalid' } }), 'INVALID_RESPONSE', null],
  ];
  for (const [fetchImpl, code, status] of cases) {
    await assert.rejects(createInvitationApi({ baseUrl, fetchImpl }).getContacts(), error => {
      assert.equal(error.message, code);
      return errorCode(code, status)(error);
    });
  }
});

test('validates contact roles, phone links, groups and duplicate IDs while dropping unknown fields', () => {
  const valid = structuredClone(emptyContacts);
  const member = { id: 'groom', role: 'groom', name: '예시 신랑', phone: '+821012345678', secret: 'omit' };
  valid.data.families[0].members.push(member);
  assert.equal(parseContacts(valid).data.families[0].members[0].secret, undefined);
  for (const change of [
    body => { body.version = 0; },
    body => { body.data.families.pop(); },
    body => { body.data.families[1].side = 'groom'; },
    body => { body.data.families[0].members[0].phone = 'javascript:alert(1)'; },
    body => { body.data.families[0].members[0].role = 'bride'; },
    body => { body.data.families[0].members.push(member); },
  ]) {
    const body = structuredClone(valid); change(body);
    assert.throws(() => parseContacts(body), errorCode('INVALID_RESPONSE'));
  }
});

test('accepts empty accounts but rejects number coercion and missing fields', () => {
  const body = { version: 2, data: { groups: [{ side: 'groom', accounts: [] }, { side: 'bride', accounts: [
    { id: 'account', holder: '예시', bank: '예시은행', number: '001-002', secret: 'omit' },
  ] }] } };
  const parsed = parseAccounts(body);
  assert.equal(parsed.data.groups[1].accounts[0].number, '001-002');
  assert.equal(parsed.data.groups[1].accounts[0].secret, undefined);
  body.data.groups[1].accounts[0].number = 1002;
  assert.throws(() => parseAccounts(body), errorCode('INVALID_RESPONSE'));
  body.data.groups[1].accounts[0].number = '001-002';
  delete body.data.groups[1].accounts[0].bank;
  assert.throws(() => parseAccounts(body), errorCode('INVALID_RESPONSE'));
});

test('validates photo count, dimensions, revision and exact relative media paths', () => {
  assert.deepEqual(parsePhotos({ version: 1, data: { photos: [] } }, baseUrl).data.photos, []);
  for (const change of [
    p => { p.thumbnail.url = 'https://untrusted.example/photo.jpg'; },
    p => { p.thumbnail.url = '//untrusted.example/photo.jpg'; },
    p => { p.full.url += '?width=2'; },
    p => { p.revision = '../private'; },
    p => { p.full.width = 0; },
    p => { p.full = null; },
  ]) {
    const value = structuredClone(photo); change(value);
    assert.throws(() => parsePhotos({ version: 1, data: { photos: [value] } }, baseUrl), errorCode('INVALID_RESPONSE'));
  }
  for (const photos of [[photo, photo], Array(31).fill(photo)]) {
    assert.throws(() => parsePhotos({ version: 1, data: { photos } }, baseUrl), errorCode('INVALID_RESPONSE'));
  }
});

function pendingUntilAbort(signal) {
  return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }));
}

test('times out at 8 seconds including response body download and clears timers', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const phase of ['headers', 'body']) {
    let signal;
    const api = createInvitationApi({ baseUrl, fetchImpl: async (url, options) => {
      signal = options.signal;
      if (phase === 'headers') return pendingUntilAbort(signal);
      return { ok: true, headers: new Headers({ 'Content-Type': 'application/json' }), json: () => pendingUntilAbort(signal) };
    } });
    const pending = api.getContacts();
    const rejected = assert.rejects(pending, errorCode('TIMEOUT'));
    await Promise.resolve();
    t.mock.timers.tick(7999);
    assert.equal(signal.aborted, false);
    t.mock.timers.tick(1);
    await rejected;
    assert.equal(signal.aborted, true);
  }
  let completedSignal;
  const api = createInvitationApi({ baseUrl, fetchImpl: (url, options) => {
    completedSignal = options.signal;
    return json(emptyContacts);
  } });
  await api.getContacts();
  t.mock.timers.tick(8000);
  assert.equal(completedSignal.aborted, false);
});

test('supports cancellation before and during a request, and removes completed request listeners', async () => {
  let calls = 0;
  const cancelled = new AbortController(); cancelled.abort();
  const api = createInvitationApi({ baseUrl, fetchImpl: (url, options) => { calls++; return pendingUntilAbort(options.signal); } });
  await assert.rejects(api.getPhotos({ signal: cancelled.signal }), errorCode('ABORTED'));
  assert.equal(calls, 0);
  const controller = new AbortController();
  const pending = api.getPhotos({ signal: controller.signal });
  const rejected = assert.rejects(pending, errorCode('ABORTED'));
  controller.abort();
  await rejected;
  const complete = new AbortController();
  let completedSignal;
  await createInvitationApi({ baseUrl, fetchImpl: (url, options) => {
    completedSignal = options.signal; return json(emptyContacts);
  } }).getContacts({ signal: complete.signal });
  complete.abort();
  assert.equal(completedSignal.aborted, false);
});
