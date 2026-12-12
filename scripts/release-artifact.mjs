import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { invitationSharing as share } from '../config/sharing.js';

export const reviewedSnapshot = '77859a87ff832bfaf1383b4d59286957b39dff8f';
export const productionApi = 'https://wedding-invitation-api-production.wedding-invitation-api.workers.dev';
export const base = '/wedding-invitation/';

export function assertSnapshot(actual) {
  assert.equal(actual, reviewedSnapshot, 'Pages snapshot changed; review the current deployment before rebuilding');
}

export function fileInventory(directory) {
  function visit(relative = '') {
    return readdirSync(path.join(directory, relative)).sort().flatMap(name => {
      const file = path.posix.join(relative, name);
      const info = lstatSync(path.join(directory, file));
      assert.ok(!info.isSymbolicLink(), 'Release files cannot be symlinks');
      if (info.isDirectory()) return visit(file);
      assert.ok(info.isFile(), 'Unexpected release entry');
      const bytes = readFileSync(path.join(directory, file));
      return [{ path: file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }];
    });
  }
  return visit();
}

export function validateProfile(directory, profile) {
  assert.ok(['invitation', 'rollback'].includes(profile));
  const files = fileInventory(directory);
  for (const file of files) {
    assert.match(file.path, /^(index\.html|\.nojekyll|assets\/[a-zA-Z0-9_.-]+\.(js|css|jpg|jpeg|png|webp|woff2?)|social\/wedding-garden-v1\.jpg)$/,
      'Unexpected file in release artifact');
  }
  assert.ok(files.some(file => file.path === '.nojekyll'));
  const dom = new JSDOM(readFileSync(path.join(directory, 'index.html'), 'utf8'));
  try {
    const document = dom.window.document;
    const scripts = [...document.querySelectorAll('script[src]')];
    assert.ok(scripts.length > 0);
    for (const element of document.querySelectorAll('script[src],link[rel="stylesheet"][href]')) {
      const url = element.getAttribute(element.tagName === 'SCRIPT' ? 'src' : 'href');
      assert.ok(url.startsWith(`${base}assets/`), 'Incorrect Pages asset base');
      assert.ok(files.some(file => file.path === url.slice(base.length)), 'HTML asset missing');
    }
    const js = files.filter(file => file.path.endsWith('.js')).map(file => readFileSync(path.join(directory, file.path), 'utf8')).join('\n');
    for (const forbidden of ['http://127.0.0.1:', 'http://localhost:', 'wedding-invitation-api-staging.wedding-invitation-api.workers.dev',
      'wedding-invitation-review.wedding-invitation-api.workers.dev', 'Cf-Access-Jwt-Assertion', 'oauth_token', '__review/']) {
      assert.ok(!js.includes(forbidden), 'Local/staging/private settings found in release JS');
    }
    if (profile === 'invitation') {
      assert.ok(js.includes(productionApi), 'Production API missing');
      assert.equal(document.title, share.title);
      for (const [property, value] of Object.entries({ 'og:title': share.title, 'og:description': share.description,
        'og:url': share.url, 'og:image': new URL(share.imageFile, share.url).href })) {
        const tags = document.querySelectorAll(`[property="${property}"]`);
        assert.equal(tags.length, 1); assert.equal(tags[0].content, value);
      }
      assert.equal(document.querySelector('link[rel="canonical"]')?.href, share.url);
      assert.ok(files.some(file => file.path === share.imageFile));
      assert.ok(readFileSync(path.join(directory, share.imageFile)).equals(
        readFileSync(new URL('../src/assets/sharing/garden-share-v1.jpg', import.meta.url))));
    } else {
      assert.equal(document.title, '모바일 청첩장을 준비하고 있습니다');
      assert.equal(document.querySelector('[property="og:image"]'), null);
      assert.ok(!files.some(file => file.path.startsWith('social/')));
      assert.ok(!files.some(file => /\.(jpg|jpeg|png|webp)$/.test(file.path)), 'Rollback must not contain invitation photos');
      assert.ok(!js.includes(productionApi), 'Rollback must not connect to production data');
    }
    return files;
  } finally { dom.window.close(); }
}

export function validateRelease(directory) {
  const manifest = JSON.parse(readFileSync(path.join(directory, 'release-manifest.json'), 'utf8'));
  assert.equal(manifest.schemaVersion, 1); assertSnapshot(manifest.pagesSnapshot);
  assert.equal(manifest.productionApi, productionApi);
  assert.deepEqual(readdirSync(directory).sort(), ['invitation', 'release-manifest.json', 'rollback']);
  for (const profile of ['invitation', 'rollback']) {
    assert.deepEqual(validateProfile(path.join(directory, profile), profile), manifest.profiles[profile],
      'Artifact changed since assembly; rebuild instead of editing output');
  }
  return manifest;
}
