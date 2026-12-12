import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseOptions, createTransition, checkTransition, applyTransition, productionDatabaseId } from './publication-plan.mjs';

// No deployed HTTP write route. getPlatformProxy may start a local binding proxy.
let platform;
try {
  const { mode, action, version } = parseOptions(process.argv.slice(2));
  const configPath = fileURLToPath(new URL('../wrangler.publication.jsonc', import.meta.url));
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  assert.deepEqual(config.d1_databases, [{ binding: 'DB', database_name: 'wedding-invitation-production', database_id: productionDatabaseId, remote: true }]);
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.name, 'wedding-publication-cli');
  const plan = createTransition(action, version);
  console.log(`Action: ${action}; expected version ${version}; target ${plan.targetStatus}/version ${plan.nextVersion}.`);
  console.log(action === 'publish' ? 'Approved records only: contacts 5, accounts 5, photos 26.' : 'Close the publication gate; preserve record flags and all content.');
  if (mode === 'plan') {
    console.log('Offline plan only. No authentication, database access, writes or deployment.');
  } else {
    // Wrangler owns authentication. Never read, copy or print its OAuth values.
    const { getPlatformProxy } = await import('wrangler');
    platform = await getPlatformProxy({ configPath, persist: false, envFiles: [], remoteBindings: true });
    if (mode === 'check') {
      await checkTransition(platform.env.DB, action, version);
      console.log('Read-only preconditions passed. No writes or deployment.');
    } else {
      const result = await applyTransition(platform.env.DB, action, version);
      console.log(`Database batch committed: ${result.status}/version ${result.version}. Pages unchanged.`);
    }
  }
} catch {
  // Errors from SDKs may carry request headers, SQL or upstream response bodies.
  // Never forward the original error/stack to the terminal.
  console.error('Publication command stopped. Check command syntax, Wrangler login and expected DB state. No automatic retry.');
  console.error('If apply was attempted, verify the current state before retrying; a lost response does not prove rollback.');
  process.exitCode = 1;
} finally {
  try {
    await platform?.dispose();
  } catch {
    console.error('Local binding proxy cleanup failed. Check the database state separately if apply was attempted.');
    process.exitCode = 1;
  }
}
