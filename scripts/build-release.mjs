import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSnapshot, reviewedSnapshot, productionApi, base, validateProfile, validateRelease } from './release-artifact.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.length !== 2) throw new Error('No arguments supported; release destinations and API are fixed');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
assertSnapshot(git(['rev-parse', 'origin/gh-pages']));
const temporary = mkdtempSync(path.join(tmpdir(), 'wedding-release-'));
try {
  const manifest = { schemaVersion: 1, pagesSnapshot: reviewedSnapshot, productionApi,
    sourceCommit: git(['rev-parse', 'HEAD']),
    sourceHasUncommittedChanges: Boolean(git(['status', '--porcelain'])), profiles: {} };
  for (const profile of ['invitation', 'rollback']) {
    const output = path.join(temporary, profile);
    const env = { ...process.env, VITE_API_BASE_URL: profile === 'invitation' ? productionApi : '',
      VITE_NAVER_MAP_CLIENT_ID: '', VITE_VENUE_LATITUDE: '', VITE_VENUE_LONGITUDE: '',
      VITE_TMAP_DESTINATION_URL: '', VITE_KAKAO_NAVI_DESTINATION_URL: '' };
    execFileSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', profile,
      '--base', base, '--outDir', output, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit' });
    mkdirSync(output, { recursive: true }); writeFileSync(path.join(output, '.nojekyll'), '');
    manifest.profiles[profile] = validateProfile(output, profile);
  }
  writeFileSync(path.join(temporary, 'release-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  validateRelease(temporary);
  const output = path.join(root, 'dist-release');
  rmSync(output, { recursive: true, force: true }); cpSync(temporary, output, { recursive: true });
  console.log('Local release pair ready: dist-release/invitation and dist-release/rollback. No deployment or DB changes.');
  console.log('Manifest is outside both deployable folders. Run npm run check:release before any later deployment.');
} finally { rmSync(temporary, { recursive: true, force: true }); }
