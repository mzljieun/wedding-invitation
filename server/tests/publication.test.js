import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTestDatabase } from './support/database.js';
import { publicationFixture } from './support/publication.js';
import { parseOptions, checkTransition, applyTransition } from '../scripts/publication-plan.mjs';

function fixture(t) {
  const db = createTestDatabase();
  db.sqlite.exec('DELETE FROM photo_files; DELETE FROM photos; DELETE FROM contacts; DELETE FROM accounts;');
  db.sqlite.exec(publicationFixture().join(';'));
  t.after(db.close);
  return db;
}
function snapshot(db) {
  return JSON.stringify(['publication_settings', 'contacts', 'accounts', 'photos', 'photo_files'].map(table =>
    db.sqlite.prepare(`SELECT * FROM ${table} ORDER BY 1`).all()));
}

test('offline plan needs no credentials and strict CLI parsing rejects arbitrary arguments', () => {
  assert.deepEqual(parseOptions(['apply', 'publish', '--expected-version', '3', '--execute']), { mode: 'apply', action: 'publish', version: 3 });
  for (const args of [[], ['apply', 'publish', '--expected-version', '3'],
    ['plan', 'publish', '--expected-version', '3', '--execute'],
    ['apply', 'publish', '--expected-version', '3; DROP TABLE contacts', '--execute'],
    ['apply', 'close', '--expected-version', '0', '--execute'],
    ['apply', 'close', '--expected-version', '9007199254740991', '--execute'],
    ['plan', 'close', '--expected-version', '3', '--token', 'SYNTHETIC_DO_NOT_ECHO']]) {
    assert.throws(() => parseOptions(args), /INVALID_ARGUMENTS/);
  }
  const script = fileURLToPath(new URL('../scripts/publication.mjs', import.meta.url));
  const output = execFileSync(process.execPath, [script, 'plan', 'publish', '--expected-version', '3'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.match(output, /Offline plan only/);
  const bad = spawnSync(process.execPath, [script, 'SYNTHETIC_DO_NOT_ECHO'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(bad.status, 1); assert.doesNotMatch(bad.stderr, /SYNTHETIC_DO_NOT_ECHO|at file:/);
});

test('check is read-only; publish changes only approved flags and publication version', async t => {
  const db = fixture(t), before = snapshot(db);
  await checkTransition(db.env.DB, 'publish', 3);
  assert.equal(snapshot(db), before);
  assert.deepEqual(await applyTransition(db.env.DB, 'publish', 3), { status: 'published', version: 4 });
  for (const [table, count] of [['contacts', 5], ['accounts', 5], ['photos', 26]]) {
    assert.equal(db.sqlite.prepare(`SELECT count(*) AS n FROM ${table} WHERE is_public=1`).get().n, count);
  }
  assert.equal(db.sqlite.prepare('SELECT account_number FROM accounts LIMIT 1').get().account_number, '000-0000-0000');
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM photo_files').get().n, 52);
  const published = snapshot(db);
  await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
  assert.equal(snapshot(db), published);
});

test('wrong version or status and missing settings cause no partial change', async t => {
  for (const mutation of ["UPDATE publication_settings SET version=4", "UPDATE publication_settings SET status='closed'", 'DELETE FROM publication_settings']) {
    const db = fixture(t); db.sqlite.exec(mutation); const before = snapshot(db);
    await assert.rejects(checkTransition(db.env.DB, 'publish', 3));
    await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
    assert.equal(snapshot(db), before);
  }
});

test('additional or replaced IDs, wrong family roles, flags, missing values and file mismatches fail closed', async t => {
  for (const mutation of [
    "INSERT INTO accounts(id,side,holder,bank_name,account_number) VALUES('unapproved','bride','x','x','000')",
    "UPDATE accounts SET id='replacement' WHERE id='account-bride-01'",
    "UPDATE contacts SET side='bride' WHERE id='contact-groom-mother'",
    "UPDATE photos SET is_public=1 WHERE id='gallery-01'",
    "UPDATE contacts SET phone=NULL WHERE id='contact-bride'",
    "UPDATE accounts SET bank_name='테스트은행' WHERE id='account-bride-01'",
    "UPDATE accounts SET account_number=' ' WHERE id='account-bride-01'",
    "UPDATE photos SET revision='v2' WHERE id='gallery-01'",
    "DELETE FROM photo_files WHERE photo_id='gallery-01' AND variant='full'",
    "UPDATE photo_files SET object_key='wrong-key' WHERE photo_id='gallery-01' AND variant='full'",
  ]) {
    const db = fixture(t); db.sqlite.exec(mutation); const before = snapshot(db);
    await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
    assert.equal(snapshot(db), before);
  }
});

test('concurrent state change after check is rejected by the guard inside the write batch', async t => {
  const db = fixture(t);
  await checkTransition(db.env.DB, 'publish', 3);
  db.sqlite.exec('UPDATE publication_settings SET version=4');
  const before = snapshot(db);
  await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
  assert.equal(snapshot(db), before);
});

test('failure after flag updates rolls back all writes in the batch', async t => {
  const db = fixture(t);
  db.sqlite.exec("CREATE TRIGGER fail_publication BEFORE UPDATE ON publication_settings BEGIN SELECT RAISE(ABORT,'synthetic failure'); END;");
  const before = snapshot(db);
  await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
  assert.equal(snapshot(db), before);
});

test('postcondition failure also rolls back changes, including side effects of triggers', async t => {
  const db = fixture(t);
  db.sqlite.exec("CREATE TRIGGER change_flag AFTER UPDATE ON publication_settings BEGIN UPDATE photos SET is_public=0 WHERE id='gallery-01'; END;");
  const before = snapshot(db);
  await assert.rejects(applyTransition(db.env.DB, 'publish', 3));
  assert.equal(snapshot(db), before);
});

test('close gates all data without depending on record completeness or clearing content', async t => {
  const db = fixture(t);
  await applyTransition(db.env.DB, 'publish', 3);
  db.sqlite.exec("DELETE FROM photo_files WHERE photo_id='gallery-01'; UPDATE contacts SET phone=NULL WHERE id='contact-bride';");
  const before = snapshot(db);
  await checkTransition(db.env.DB, 'close', 4);
  assert.equal(snapshot(db), before);
  await assert.rejects(applyTransition(db.env.DB, 'close', 3));
  assert.equal(snapshot(db), before);
  assert.deepEqual(await applyTransition(db.env.DB, 'close', 4), { status: 'closed', version: 5 });
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM accounts WHERE is_public=1').get().n, 5);
  const closed = snapshot(db);
  await assert.rejects(applyTransition(db.env.DB, 'close', 4));
  assert.equal(snapshot(db), closed);
  const { default: worker } = await import('../src/index.js');
  for (const resource of ['contacts', 'accounts', 'photos', 'media/gallery-02/v1/full']) {
    const response = await worker.fetch(new Request(`http://localhost/api/v1/${resource}`), db.env);
    assert.equal(response.status, 404);
  }
});
