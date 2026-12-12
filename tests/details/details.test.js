import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { createElement, act, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let vite, dom, Contacts, Gifts;
before(async () => {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  globalThis.window = dom.window; globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new dom.window.Event('close')); };
  vite = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, ws: false, hmr: false, watch: null } });
  Contacts = (await vite.ssrLoadModule('/src/components/wedding/invitation/ContactsDialog.jsx')).default;
  Gifts = (await vite.ssrLoadModule('/src/components/wedding/gifts/WeddingGifts.jsx')).default;
});
after(async () => { await vite?.close(); dom?.window.close(); delete globalThis.window; delete globalThis.document; delete globalThis.IS_REACT_ACT_ENVIRONMENT; });

const contacts = { version: 1, data: { families: [
  { side: 'groom', members: [{ id: 'groom', role: 'groom', name: '예시 신랑', phone: '+821000000000' }, { id: 'father', role: 'father', name: '예시 아버지', phone: null }] },
  { side: 'bride', members: [] },
] } };
const accounts = { version: 1, data: { groups: [
  { side: 'groom', accounts: [] },
  { side: 'bride', accounts: [{ id: 'demo', holder: '예시 신부 · 송금 금지', bank: '예시은행', number: '000-0000-0000' }] },
] } };
const deferred = () => { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; };
const button = (view, label) => [...view.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent.trim() === label);
async function click(node) { assert.ok(node); await act(async () => node.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))); }
async function toggle(node, open) {
  await act(async () => {
    const changed = new Promise(resolve => node.addEventListener('toggle', resolve, { once: true }));
    node.open = open; await changed;
  });
}
async function mount(t, Component, props = {}) {
  const view = document.createElement('div'); document.body.append(view);
  const root = createRoot(view); await act(async () => root.render(createElement(Component, props)));
  t.after(async () => { await act(async () => root.unmount()); view.remove(); });
  return { view, root };
}

test('contacts load only on opening, preserve tel/sms and null phone buttons, and reuse successful results', async t => {
  let calls = 0;
  const { view } = await mount(t, Contacts, { api: { getContacts: async () => { calls++; return contacts; } } });
  assert.equal(calls, 0); assert.equal(view.querySelector('a'), null);
  const trigger = button(view, '연락하기'); await click(trigger);
  assert.equal(calls, 1); assert.equal(view.querySelector('dialog').open, true);
  assert.equal(view.querySelector('a[aria-label="예시 신랑에게 전화하기"]').getAttribute('href'), 'tel:+821000000000');
  assert.equal(view.querySelector('a[aria-label="예시 신랑에게 문자하기"]').getAttribute('href'), 'sms:+821000000000');
  assert.deepEqual([...view.querySelectorAll('.wedding-contacts__number')].map(node => node.textContent), ['(010-0000-0000)', '(번호 미등록)']);
  assert.equal(button(view, '예시 아버지 전화 번호 미등록').disabled, true);
  assert.match(view.textContent, /등록된 연락처가 없습니다/);
  await click(button(view, '연락처 닫기')); assert.equal(document.activeElement, trigger);
  await click(trigger); assert.equal(calls, 1);
});

test('contact numbers come from each API row; display formatting never changes call or message targets', async t => {
  for (const [phone, display] of [
    ['01000000000', '010-0000-0000'], ['020000000', '02-000-0000'],
    ['0200000000', '02-0000-0000'], ['0310000000', '031-000-0000'],
    ['15880000', '1588-0000'], ['+12025550123', '+12025550123'],
  ]) {
    const payload = { version: 1, data: { families: [
      { side: 'groom', members: [{ id: 'sample', role: 'groom', name: '예시 신랑', phone }] },
      { side: 'bride', members: [] },
    ] } };
    const { view } = await mount(t, Contacts, { api: { getContacts: async () => payload } });
    await click(button(view, '연락하기'));
    assert.equal(view.querySelector('.wedding-contacts__number').textContent, `(${display})`);
    assert.equal(view.querySelector('.wedding-contacts__identity').textContent.trim(), `예시 신랑 (${display})`);
    assert.equal(view.querySelector('a[aria-label="예시 신랑에게 전화하기"]').getAttribute('href'), `tel:${phone}`);
    assert.equal(view.querySelector('a[aria-label="예시 신랑에게 문자하기"]').getAttribute('href'), `sms:${phone}`);
  }
});

test('closing a pending contact request aborts it and ignores its late result after reopening', async t => {
  const pending = deferred(); let firstSignal; let calls = 0;
  const api = { getContacts: ({ signal }) => {
    if (++calls === 1) { firstSignal = signal; return pending.promise; }
    return Promise.resolve(contacts);
  } };
  const { view } = await mount(t, Contacts, { api }); await click(button(view, '연락하기'));
  assert.match(view.textContent, /연락처를 불러오고 있어요/);
  await click(button(view, '연락처 닫기')); assert.equal(firstSignal.aborted, true);
  await click(button(view, '연락하기')); assert.equal(calls, 2);
  await act(async () => pending.resolve({ version: 1, data: { families: [] } }));
  assert.match(view.textContent, /예시 신랑/);
});

test('contact failure retries manually and unconfigured or unpublished contacts never fall back to static names', async t => {
  let calls = 0;
  const api = { getContacts: async () => { if (++calls === 1) throw { code: 'TIMEOUT' }; return contacts; } };
  const { view } = await mount(t, Contacts, { api }); await click(button(view, '연락하기'));
  assert.match(view.textContent, /연락처를 불러오지 못했어요/); assert.equal(calls, 1);
  await click(button(view, '다시 불러오기')); assert.equal(calls, 2);
  for (const code of ['NOT_CONFIGURED', 'INVITATION_UNAVAILABLE']) {
    const result = await mount(t, Contacts, { api: { getContacts: async () => { throw { code }; } } });
    await click(button(result.view, '연락하기'));
    assert.match(result.view.textContent, /연락처를 준비하고 있어요/);
    assert.equal(result.view.querySelector('a'), null);
    assert.doesNotMatch(result.view.textContent, /이승훈|이지은/);
  }
});

test('accounts load on first expansion, share data between sides and retain it after collapse', async t => {
  let calls = 0;
  const { view } = await mount(t, Gifts, { api: { getAccounts: async () => { calls++; return accounts; } } });
  const [groom, bride] = view.querySelectorAll('details');
  assert.equal(calls, 0); assert.doesNotMatch(view.textContent, /123456-01-123456/);
  await toggle(bride, true); assert.equal(calls, 1);
  assert.match(bride.textContent, /예시은행/); assert.match(bride.textContent, /000-0000-0000/);
  await toggle(groom, true); assert.equal(calls, 1);
  assert.match(groom.textContent, /계좌 정보는 준비 중/);
  await toggle(bride, false); await toggle(groom, false); await toggle(bride, true);
  assert.equal(calls, 1);
});

test('accounts abort when all groups close, ignore stale results and retry failed requests', async t => {
  const pending = deferred(); let signal; let calls = 0;
  const api = { getAccounts: options => {
    calls++;
    if (calls === 1) { signal = options.signal; return pending.promise; }
    if (calls === 2) return Promise.reject({ code: 'HTTP_ERROR', status: 503 });
    return Promise.resolve(accounts);
  } };
  const { view } = await mount(t, Gifts, { api }); const details = view.querySelector('details');
  await toggle(details, true); assert.match(details.textContent, /계좌 정보를 불러오고 있어요/);
  await toggle(details, false); assert.equal(signal.aborted, true);
  await toggle(details, true); assert.match(details.textContent, /계좌 정보를 불러오지 못했어요/);
  await act(async () => pending.resolve(accounts));
  assert.equal(view.querySelector('.wedding-gifts__accounts'), null);
  await click(button(details, '다시 불러오기')); assert.equal(calls, 3);
  assert.match(view.textContent, /예시은행/);
});

test('account copy preserves leading zeros, shows a one-second tooltip and supports copy failure feedback', async t => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const copied = []; let fail = false;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async value => {
    if (fail) throw new Error('Clipboard unavailable'); copied.push(value);
  } } } });
  t.after(() => { if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator); else delete globalThis.navigator; });
  const { view } = await mount(t, Gifts, { api: { getAccounts: async () => accounts } });
  await toggle(view.querySelectorAll('details')[1], true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const copy = button(view, '예시 신부 · 송금 금지 계좌번호 복사'); await click(copy);
  assert.deepEqual(copied, ['00000000000']); assert.match(view.textContent, /복사했어요/);
  await act(async () => t.mock.timers.tick(999)); assert.match(view.textContent, /복사했어요/);
  await act(async () => t.mock.timers.tick(1)); assert.doesNotMatch(view.textContent, /복사했어요/);
  fail = true; await click(copy); assert.match(view.textContent, /직접 복사해 주세요/);
  assert.match(view.textContent, /000-0000-0000/);
});

test('unpublished accounts stay in preparation and contact failure does not block account success', async t => {
  for (const code of ['NOT_CONFIGURED', 'INVITATION_UNAVAILABLE']) {
    const { view } = await mount(t, Gifts, { api: { getAccounts: async () => { throw { code }; } } });
    await toggle(view.querySelector('details'), true);
    assert.match(view.textContent, /계좌 정보는 준비 중/);
    assert.equal(view.querySelector('.wedding-gifts__copy'), null);
  }
  function Both() { return createElement(Fragment, null,
    createElement(Contacts, { api: { getContacts: async () => { throw { code: 'HTTP_ERROR' }; } } }),
    createElement(Gifts, { api: { getAccounts: async () => accounts } })); }
  const { view } = await mount(t, Both); await click(button(view, '연락하기'));
  await toggle(view.querySelectorAll('details')[1], true);
  assert.match(view.textContent, /연락처를 불러오지 못했어요/); assert.match(view.textContent, /예시은행/);
});
