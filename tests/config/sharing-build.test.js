import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { invitationSharing as share } from '../../config/sharing.js';
import reviewConfig from '../../vite.review.config.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
let directory;
const outputs = {};
before(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'wedding-sharing-build-'));
  for (const mode of ['production', 'invitation']) {
    const output = path.join(directory, mode);
    execFileSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build',
      '--mode', mode, '--outDir', output, '--emptyOutDir'], { cwd: root, stdio: 'pipe' });
    outputs[mode] = { output, dom: new JSDOM(readFileSync(path.join(output, 'index.html'), 'utf8')) };
  }
});
after(() => {
  for (const result of Object.values(outputs)) result.dom.window.close();
  if (directory) rmSync(directory, { recursive: true, force: true });
});

test('default build keeps preparation metadata and excludes the dedicated sharing image', () => {
  const { output, dom } = outputs.production, document = dom.window.document;
  assert.equal(document.title, '모바일 청첩장을 준비하고 있습니다');
  assert.equal(document.querySelector('[property="og:title"]').content, '우리의 소식을 전합니다');
  assert.equal(document.querySelector('[property="og:image"]'), null);
  assert.equal(existsSync(path.join(output, share.imageFile)), false);
});

test('invitation build has complete static HTML metadata and the exact JPEG without private metadata', () => {
  const { output, dom } = outputs.invitation, document = dom.window.document;
  assert.equal(document.title, share.title);
  for (const [property, value] of Object.entries({
    'og:type': 'website', 'og:title': share.title, 'og:description': share.description,
    'og:url': share.url, 'og:image': new URL(share.imageFile, share.url).href,
    'og:image:width': '1200', 'og:image:height': '630', 'og:image:type': 'image/jpeg',
  })) {
    assert.equal(document.querySelectorAll(`[property="${property}"]`).length, 1);
    assert.equal(document.querySelector(`[property="${property}"]`).content, value);
  }
  assert.equal(document.querySelector('meta[name="description"]').content, share.description);
  assert.equal(document.querySelector('link[rel="canonical"]').href, share.url);
  const bytes = readFileSync(path.join(output, share.imageFile));
  assert.ok(bytes.equals(readFileSync(path.join(root, 'src/assets/sharing/garden-share-v1.jpg'))));
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  let position = 2, dimensions;
  while (position < bytes.length) {
    assert.equal(bytes[position++], 0xff);
    const marker = bytes[position++];
    if (marker === 0xda || marker === 0xd9) break;
    const length = bytes.readUInt16BE(position);
    assert.ok(![0xe1, 0xed, 0xfe].includes(marker), 'No EXIF/XMP/IPTC/comment metadata');
    if ([0xc0, 0xc1, 0xc2].includes(marker)) dimensions = [bytes.readUInt16BE(position+5), bytes.readUInt16BE(position+3)];
    position += length;
  }
  assert.deepEqual(dimensions, [1200, 630]);
});

test('private review rejects the public invitation build mode', () => {
  assert.throws(() => reviewConfig({ mode: 'invitation', command: 'build' }), /Private review cannot/);
});
