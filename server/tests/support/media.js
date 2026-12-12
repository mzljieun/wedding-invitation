import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createTestDatabase } from './database.js';

export function createTestMedia() {
  const db = createTestDatabase();
  const manifest = JSON.parse(readFileSync(new URL('../../fixtures/media/manifest.json', import.meta.url), 'utf8'));
  const objects = new Map();
  const calls = [];
  for (const item of manifest) {
    const bytes = readFileSync(new URL(`../../fixtures/media/${item.file}`, import.meta.url));
    db.sqlite.prepare(`UPDATE photo_files SET object_key=?, content_type=?, byte_size=?, width=?, height=?
      WHERE photo_id=? AND variant=?`).run(item.objectKey, item.contentType, item.byteSize, item.width, item.height, item.photoId, item.variant);
    objects.set(item.objectKey, {
      bytes,
      size: bytes.length,
      httpEtag: `"${createHash('sha256').update(bytes).digest('hex')}"`,
      httpMetadata: { contentType: 'text/html', cacheControl: 'public, max-age=31536000' },
    });
  }
  db.env.MEDIA = {
    async get(key) {
      calls.push(['get', key]);
      const item = objects.get(key);
      return item ? { ...item, body: new Blob([item.bytes]).stream() } : null;
    },
    async head(key) {
      calls.push(['head', key]);
      const item = objects.get(key);
      return item ? { ...item } : null;
    },
  };
  return { ...db, objects, calls, manifest };
}
