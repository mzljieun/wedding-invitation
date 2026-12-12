import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { publicationFixture } from './support/publication.js';
import { applyTransition, checkTransition } from '../scripts/publication-plan.mjs';

test('real local D1 binding commits publish/close and rolls back mid-batch errors without credentials', { timeout: 30000 }, async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'wedding-publication-test-'));
  const configPath = path.join(directory, 'wrangler.json');
  // No production ID or remote binding in this test config.
  writeFileSync(configPath, JSON.stringify({ name: 'publication-local-test', compatibility_date: '2026-11-25',
    d1_databases: [{ binding: 'DB', database_name: 'synthetic-only', database_id: '00000000-0000-0000-0000-000000000001', remote: false }] }));
  let platform;
  try {
    platform = await getPlatformProxy({ configPath, persist: false, envFiles: [], remoteBindings: false });
    const db = platform.env.DB;
    const migration = readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8').split(';').filter(sql => sql.trim());
    await db.batch([...migration, ...publicationFixture()].map(sql => db.prepare(sql)));
    await checkTransition(db, 'publish', 3);
    await db.batch([db.prepare("CREATE TRIGGER stop_publication BEFORE UPDATE ON publication_settings BEGIN SELECT RAISE(ABORT,'synthetic failure'); END")]);
    await assert.rejects(applyTransition(db, 'publish', 3));
    const [flags, settings] = await db.batch([
      db.prepare('SELECT SUM(is_public) AS n FROM accounts'),
      db.prepare("SELECT status,version FROM publication_settings WHERE id='main'"),
    ]);
    assert.equal(flags.results[0].n, 0);
    assert.deepEqual(settings.results, [{ status: 'draft', version: 3 }]);
    await db.batch([db.prepare('DROP TRIGGER stop_publication')]);
    assert.deepEqual(await applyTransition(db, 'publish', 3), { status: 'published', version: 4 });
    await assert.rejects(applyTransition(db, 'publish', 3));
    assert.deepEqual(await applyTransition(db, 'close', 4), { status: 'closed', version: 5 });
    const final = await db.batch([db.prepare("SELECT status,version FROM publication_settings WHERE id='main'")]);
    assert.deepEqual(final[0].results, [{ status: 'closed', version: 5 }]);
  } finally {
    await platform?.dispose();
    rmSync(directory, { recursive: true, force: true });
  }
});
