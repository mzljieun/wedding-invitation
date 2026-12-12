import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let vite, dom, Gallery, Image, WeddingPage, ComingSoon;
before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new dom.window.Event('close'));
  };
  dom.window.HTMLElement.prototype.scrollTo = function ({ left }) { this.scrollLeft = left; };
  vite = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  Gallery = (await vite.ssrLoadModule('/src/components/wedding/gallery/WeddingGallery.jsx')).default;
  Image = (await vite.ssrLoadModule('/src/components/wedding/gallery/GalleryImage.jsx')).default;
  WeddingPage = (await vite.ssrLoadModule('/src/pages/WeddingPage.jsx')).default;
  ComingSoon = (await vite.ssrLoadModule('/src/pages/ComingSoonPage.jsx')).default;
  window.matchMedia = () => ({ matches: true });
});
after(async () => { await vite?.close(); dom?.window.close(); delete globalThis.window; delete globalThis.document; delete globalThis.IS_REACT_ACT_ENVIRONMENT; });

const photo = id => ({ id, revision: 'v1', alt: `예시 ${id}`, thumbnail: { url: `https://api.example/api/v1/media/${id}/v1/thumbnail`, width: 800, height: 1200 }, full: { url: `https://api.example/api/v1/media/${id}/v1/full`, width: 1200, height: 1800 } });
const response = photos => ({ version: 1, data: { photos } });
const success = photos => ({ getPhotos: async () => response(photos) });
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
async function mount(t, Component, props = {}) {
  const container = document.createElement('div'); document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(createElement(Component, props)));
  let mounted = true;
  const unmount = async () => { if (mounted) { mounted = false; await act(async () => root.unmount()); container.remove(); } };
  t.after(unmount);
  return { container, root, unmount };
}
async function dispatch(element, type, init = {}) { await act(async () => element.dispatchEvent(new dom.window.Event(type, { bubbles: true, ...init }))); }
const findButton = (container, label) => [...container.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === label || button.textContent === label);

test('loading list becomes grid; full image is absent until activation and modal navigation stays local', async t => {
  const request = deferred(); let calls = 0;
  const api = { getPhotos: () => { calls++; return request.promise; } };
  const { container } = await mount(t, Gallery, { api });
  assert.match(container.textContent, /함께한 순간들을 불러오고/);
  await act(async () => request.resolve(response([photo('one'), photo('two')])));
  assert.equal(calls, 1);
  assert.equal(container.querySelectorAll('img').length, 2);
  assert.equal(container.querySelector('img[src$="/full"]'), null);
  const button = findButton(container, '예시 one 크게 보기');
  await dispatch(button.querySelector('img'), 'load');
  button.focus(); await dispatch(button, 'click');
  assert.equal(container.querySelector('dialog').open, true);
  assert.equal(container.querySelector('img[src$="/one/v1/full"]') !== null, true);
  await dispatch(findButton(container, '다음 사진'), 'click');
  assert.equal(container.querySelector('img[src$="/two/v1/full"]') !== null, true);
  await dispatch(findButton(container, '확대 사진 닫기'), 'click');
  assert.equal(container.querySelector('dialog').open, false);
  assert.equal(container.querySelector('img[src$="/full"]'), null);
  assert.equal(document.activeElement, button);
  assert.equal(calls, 1);
});

test('empty and single-photo lists work without a more button', async t => {
  const empty = await mount(t, Gallery, { api: success([]) });
  assert.match(empty.container.textContent, /곧 채워둘게요/);
  assert.equal(empty.container.querySelector('.wedding-gallery__track'), null);
  const single = await mount(t, Gallery, { api: success([photo('one')]) });
  assert.equal(findButton(single.container, '사진 더보기'), undefined);
  const button = findButton(single.container, '예시 one 크게 보기');
  await dispatch(button.querySelector('img'), 'load'); await dispatch(button, 'click');
  assert.equal(findButton(single.container, '다음 사진').disabled, true);
});

test('gallery initially shows twelve photos and expands the remaining photos', async t => {
  const photos = Array.from({ length: 26 }, (_, index) => photo(String(index + 1)));
  const { container } = await mount(t, Gallery, { api: success(photos) });
  assert.equal(container.querySelectorAll('.wedding-gallery__track li').length, 12);
  const button = findButton(container, '예시 12 크게 보기');
  await dispatch(button.querySelector('img'), 'load'); await dispatch(button, 'click');
  await dispatch(findButton(container, '다음 사진'), 'click');
  assert.ok(container.querySelector('img[src$="/13/v1/full"]'));
  await dispatch(findButton(container, '확대 사진 닫기'), 'click');
  await dispatch(findButton(container, '사진 더보기'), 'click');
  assert.equal(container.querySelectorAll('.wedding-gallery__track li').length, 26);
  assert.equal(findButton(container, '사진 더보기'), undefined);
});

test('unconfigured gallery leaves static wedding information readable and the public preparation page intact', async t => {
  const { container } = await mount(t, WeddingPage, { revealed: false });
  assert.match(container.textContent, /사진을 준비하고 있어요/);
  assert.match(container.textContent, /이승훈/);
  assert.match(container.textContent, /이지은/);
  assert.match(container.textContent, /2027/);
  assert.match(container.textContent, /더 화이트 베일/);
  const page = await mount(t, ComingSoon);
  assert.match(page.container.textContent, /모바일 청첩장을/);
  assert.equal(page.container.querySelector('.wedding-gallery'), null);
});

test('failed list exposes manual retry; unpublished and unconfigured lists show preparation without fallback', async t => {
  let calls = 0;
  const api = { getPhotos: async () => { if (++calls === 1) throw { code: 'HTTP_ERROR', status: 503 }; return response([photo('one')]); } };
  const { container } = await mount(t, Gallery, { api });
  assert.match(container.textContent, /사진 목록을 불러오지 못했어요/);
  assert.equal(calls, 1);
  await dispatch(findButton(container, '다시 불러오기'), 'click');
  assert.equal(calls, 2); assert.equal(container.querySelectorAll('li').length, 1);
  for (const code of ['NOT_CONFIGURED', 'INVITATION_UNAVAILABLE']) {
    const view = await mount(t, Gallery, { api: { getPhotos: async () => { throw { code }; } } });
    assert.match(view.container.textContent, /사진을 준비하고 있어요/);
    assert.equal(view.container.querySelector('img'), null);
  }
});

test('switching requests ignores stale results and unmount aborts the active request', async t => {
  const old = deferred(); let oldSignal, activeSignal;
  const { container, root, unmount } = await mount(t, Gallery, { api: { getPhotos: ({ signal }) => { oldSignal = signal; return old.promise; } } });
  const active = deferred();
  await act(async () => root.render(createElement(Gallery, { api: { getPhotos: ({ signal }) => { activeSignal = signal; return active.promise; } } })));
  assert.equal(oldSignal.aborted, true);
  await act(async () => old.resolve(response([photo('stale')])));
  assert.equal(container.querySelector('li'), null);
  await unmount(); assert.equal(activeSignal.aborted, true);
  await act(async () => active.resolve(response([photo('late')])));
});

test('a failed thumbnail retries only itself and never blocks the other photo', async t => {
  const { container } = await mount(t, Gallery, { api: success([photo('one'), photo('two')]) });
  const [first, second] = container.querySelectorAll('li img');
  await dispatch(first, 'error'); await dispatch(second, 'load');
  const retry = findButton(container, '예시 one 다시 불러오기');
  assert.ok(retry);
  const secondButton = findButton(container, '예시 two 크게 보기');
  await dispatch(secondButton, 'click'); assert.equal(container.querySelector('dialog').open, true);
  await dispatch(findButton(container, '확대 사진 닫기'), 'click');
  await dispatch(retry, 'click');
  const replacement = container.querySelector('li img'); assert.notEqual(replacement, first);
  await dispatch(replacement, 'load');
  assert.equal(findButton(container, '예시 one 크게 보기').dataset.state, 'loaded');
});

test('full image failure has its own retry; clicking the background closes the dialog', async t => {
  const { container } = await mount(t, Gallery, { api: success([photo('one')]) });
  const thumbnail = container.querySelector('li img'); await dispatch(thumbnail, 'load');
  await dispatch(findButton(container, '예시 one 크게 보기'), 'click');
  const full = container.querySelector('img[src$="/full"]'); await dispatch(full, 'error');
  const retry = container.querySelector('.wedding-gallery__dialog .wedding-gallery__retry'); assert.ok(retry);
  await dispatch(retry, 'click');
  assert.notEqual(container.querySelector('img[src$="/full"]'), full);
  const dialog = container.querySelector('dialog');
  await dispatch(dialog, 'pointerdown'); await dispatch(dialog, 'click'); assert.equal(dialog.open, false);
});

test('offscreen thumbnails do not time out before entering; active image timers stop on load', async t => {
  const observers = [];
  window.IntersectionObserver = class { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} disconnect() {} };
  t.after(() => { delete window.IntersectionObserver; });
  const { container } = await mount(t, Image, { src: 'https://api.example/test', alt: '예시', thumbnail: true, onOpen() {} });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await act(async () => t.mock.timers.tick(9000));
  assert.equal(container.querySelector('button').dataset.state, 'loading');
  await act(async () => observers[0].callback([{ isIntersecting: true }]));
  await act(async () => t.mock.timers.tick(8000));
  assert.equal(container.querySelector('button').dataset.state, 'error');
  await dispatch(container.querySelector('button'), 'click'); await dispatch(container.querySelector('img'), 'load');
  await act(async () => t.mock.timers.tick(9000));
  assert.equal(container.querySelector('button').dataset.state, 'loaded');
});
