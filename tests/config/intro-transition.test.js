import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

let vite, dom, useIntroTransition;
before(async () => {
  dom = new JSDOM('<!doctype html><body></body>');
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null } });
  useIntroTransition = (await vite.ssrLoadModule('/src/hooks/useIntroTransition.js')).default;
});
after(async () => {
  await vite?.close(); dom?.window.close();
  delete globalThis.window; delete globalThis.document; delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function mount(t, ready, reduced = false) {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  window.matchMedia = () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} });
  const view = document.createElement('div'); document.body.append(view);
  const root = createRoot(view);
  function Probe({ ready }) { return createElement('span', null, useIntroTransition(ready)); }
  const render = async ready => act(async () => root.render(createElement(Probe, { ready })));
  const tick = async ms => act(async () => { now += ms; t.mock.timers.tick(ms); });
  t.after(async () => { await act(async () => root.unmount()); view.remove(); });
  await render(ready);
  return { view, render, tick };
}

test('cached cover still shows names before fading to the page', async t => {
  const { view, tick } = await mount(t, true);
  assert.equal(view.textContent, 'intro');
  await tick(699); assert.equal(view.textContent, 'intro');
  await tick(1); assert.equal(view.textContent, 'exiting');
  await tick(400); assert.equal(view.textContent, 'complete');
});

test('slow cover keeps names visible and adds no extra minimum wait once ready', async t => {
  const { view, render, tick } = await mount(t, false);
  await tick(2000); assert.equal(view.textContent, 'intro');
  await render(true); await tick(0); assert.equal(view.textContent, 'exiting');
  await tick(400); assert.equal(view.textContent, 'complete');
});

test('reduced motion waits only for the cover and skips animation timers', async t => {
  const { view, render } = await mount(t, false, true);
  assert.equal(view.textContent, 'intro');
  await render(true); assert.equal(view.textContent, 'complete');
});
