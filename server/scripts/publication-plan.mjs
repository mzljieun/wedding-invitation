// Approved identifiers only. Never put names, phone/account values or credentials here.
export const contacts = Object.freeze([
  ['contact-bride', 'bride', 'bride'],
  ['contact-bride-father', 'bride', 'father'],
  ['contact-groom', 'groom', 'groom'],
  ['contact-groom-father', 'groom', 'father'],
  ['contact-groom-mother', 'groom', 'mother'],
].map(Object.freeze));
export const accounts = Object.freeze([
  ['account-bride-01', 'bride'], ['account-bride-father-01', 'bride'],
  ['account-groom-01', 'groom'], ['account-groom-father-01', 'groom'],
  ['account-groom-mother-01', 'groom'],
].map(Object.freeze));
export const photos = Object.freeze(Array.from({ length: 26 }, (_, i) => `gallery-${String(i + 1).padStart(2, '0')}`));
export const productionDatabaseId = 'f5328720-7989-4d87-9e8d-8a3d4e0c74c2';

export function parseOptions(args) {
  const [mode, action, flag, rawVersion, ...rest] = args;
  if (!['plan', 'check', 'apply'].includes(mode) || !['publish', 'close'].includes(action)
      || flag !== '--expected-version' || !/^[1-9][0-9]*$/.test(rawVersion || '')
      || !Number.isSafeInteger(Number(rawVersion)) || Number(rawVersion) >= Number.MAX_SAFE_INTEGER
      || (mode === 'apply' ? rest.length !== 1 || rest[0] !== '--execute' : rest.length !== 0)) {
    throw new Error('INVALID_ARGUMENTS');
  }
  return { mode, action, version: Number(rawVersion) };
}

// All SQL literals come from the fixed allowlist or validated integer, never CLI SQL.
const literal = value => `'${value.replaceAll("'", "''")}'`;
const ids = rows => rows.map(row => literal(Array.isArray(row) ? row[0] : row)).join(',');
const setting = (status, version) => `EXISTS (SELECT 1 FROM publication_settings WHERE id='main' AND status='${status}' AND version=${version})`;
function approvedRows(table, rows, columns, flag) {
  return `(SELECT COUNT(*) FROM ${table})=${rows.length}
    AND (SELECT COUNT(*) FROM ${table} WHERE is_public=${flag} AND (${rows.map(row =>
      '(' + columns.map((column, i) => `${column}=${literal(row[i])}`).join(' AND ') + ')').join(' OR ')}))=${rows.length}`;
}

function publishCondition(version) {
  return `${setting('draft', version)}
    AND ${approvedRows('contacts', contacts, ['id', 'side', 'role'], 0)}
    AND NOT EXISTS (SELECT 1 FROM contacts WHERE phone IS NULL OR length(trim(phone))=0 OR length(trim(name))=0)
    AND ${approvedRows('accounts', accounts, ['id', 'side'], 0)}
    AND NOT EXISTS (SELECT 1 FROM accounts WHERE length(trim(holder))=0 OR length(trim(bank_name))=0 OR length(trim(account_number))=0
      OR holder LIKE '%예시%' OR holder LIKE '%예금주%' OR bank_name LIKE '%테스트%' OR bank_name LIKE '%예시%'
      OR bank_name='은행명' OR account_number LIKE '%계좌번호%' OR account_number LIKE '%<%')
    AND ${approvedRows('photos', photos.map(id => [id, 'v1']), ['id', 'revision'], 0)}
    AND NOT EXISTS (SELECT 1 FROM photos WHERE length(trim(alt))=0)
    AND (SELECT COUNT(*) FROM photo_files)=52
    AND NOT EXISTS (SELECT 1 FROM photo_files f WHERE f.photo_id NOT IN (${ids(photos)})
      OR f.object_key != 'media/' || f.photo_id || '/v1/' || f.variant || '.jpg'
      OR f.content_type != 'image/jpeg' OR f.width<=0 OR f.height<=0 OR f.byte_size<=0)
    AND NOT EXISTS (SELECT 1 FROM photos p WHERE
      NOT EXISTS (SELECT 1 FROM photo_files f WHERE f.photo_id=p.id AND f.variant='thumbnail') OR
      NOT EXISTS (SELECT 1 FROM photo_files f WHERE f.photo_id=p.id AND f.variant='full'))`;
}

// JSON parsing is supported by D1. An invalid condition deliberately throws a
// generic error inside batch(), rolling back every statement without schema changes.
const assertSql = condition => `SELECT CASE WHEN (${condition}) THEN 1 ELSE json('PUBLICATION_PRECONDITION_FAILED') END AS allowed`;
export function createTransition(action, version) {
  // Validate again for callers other than the CLI.
  parseOptions(['plan', action, '--expected-version', String(version)]);
  const condition = action === 'publish' ? publishCondition(version) : setting('published', version);
  const targetStatus = action === 'publish' ? 'published' : 'closed';
  const statements = [assertSql(condition)];
  if (action === 'publish') {
    for (const [table, rows] of [['contacts', contacts], ['accounts', accounts], ['photos', photos]]) {
      statements.push(`UPDATE ${table} SET is_public=1, updated_at=CURRENT_TIMESTAMP WHERE id IN (${ids(rows)})`);
    }
  }
  statements.push(`UPDATE publication_settings SET status='${targetStatus}', version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id='main'`);
  const postcondition = `${setting(targetStatus, version + 1)}${action === 'publish' ? `
    AND ${approvedRows('contacts', contacts, ['id', 'side', 'role'], 1)}
    AND ${approvedRows('accounts', accounts, ['id', 'side'], 1)}
    AND ${approvedRows('photos', photos.map(id => [id, 'v1']), ['id', 'revision'], 1)}` : ''}`;
  statements.push(assertSql(postcondition));
  return { condition, statements, targetStatus, nextVersion: version + 1 };
}

export async function checkTransition(db, action, version) {
  const { condition } = createTransition(action, version);
  const result = await db.batch([db.prepare(`SELECT CASE WHEN (${condition}) THEN 1 ELSE 0 END AS ready`)]);
  if (result[0]?.success !== true || result[0]?.results?.[0]?.ready !== 1) throw new Error('PRECONDITION_FAILED');
}

export async function applyTransition(db, action, version) {
  const plan = createTransition(action, version);
  // Do not split into multiple calls: the first guard, writes and final guard
  // must share the D1 transaction, including when another admin changes version.
  const results = await db.batch(plan.statements.map(sql => db.prepare(sql)));
  if (results.length !== plan.statements.length || results.some(result => result.success !== true)) {
    throw new Error('BATCH_RESULT_UNCERTAIN');
  }
  return { status: plan.targetStatus, version: plan.nextVersion };
}
