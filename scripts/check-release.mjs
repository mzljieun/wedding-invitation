import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertSnapshot, validateRelease } from './release-artifact.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.length !== 2) throw new Error('No arguments supported');
const manifest = validateRelease(fileURLToPath(new URL('../dist-release/', import.meta.url)));
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
assertSnapshot(git(['rev-parse', 'origin/gh-pages']));
// Read-only network check. Never push, fetch, deploy, or alter the database here.
const remote = git(['ls-remote', 'origin', 'refs/heads/gh-pages']).split(/\s+/);
if (remote.length !== 2 || remote[1] !== 'refs/heads/gh-pages') throw new Error('Cannot verify remote Pages snapshot');
assertSnapshot(remote[0]);
console.log(`Verified local file hashes and remote snapshot. Files: invitation ${manifest.profiles.invitation.length}, rollback ${manifest.profiles.rollback.length}. No deployment.`);
