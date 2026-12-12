import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Reviewed deployment snapshot; update only after reviewing the newer Pages tree.
const snapshot = '9e029f9aeb908d2cdcf314bf879084bf021440a2';
const environment = process.argv[2] ?? 'staging';
if (!['staging', 'production'].includes(environment)) throw new Error('Choose staging or production API');
const folder = 'preview/garden-api';
const base = `/wedding-invitation/${folder}/`;
const api = `https://wedding-invitation-api-${environment}.wedding-invitation-api.workers.dev`;
const git = args => execFileSync('git', args, { cwd: root, maxBuffer: 128 * 1024 * 1024 });
if (git(['rev-parse', 'origin/gh-pages']).toString().trim() !== snapshot) {
  throw new Error('Pages snapshot changed. Review existing routes before updating the snapshot.');
}
const entries = git(['ls-tree', '-rz', snapshot]).toString().split('\0').filter(Boolean).map(line => {
  const [metadata, name] = line.split('\t');
  const [mode, type, hash] = metadata.split(' ');
  if (!['100644', '100755'].includes(mode) || type !== 'blob' || name === folder) {
    throw new Error('Unexpected Pages snapshot entry: ' + name);
  }
  return { name, hash };
}).filter(({ name }) => !name.startsWith(`${folder}/`));
const temporary = mkdtempSync(path.join(tmpdir(), 'wedding-pages-staging-'));
try {
  const assembled = path.join(temporary, 'assembled');
  mkdirSync(assembled);
  execFileSync('tar', ['-x', '-C', assembled], { input: git(['archive', snapshot]) });
  const target = path.join(assembled, folder);
  execFileSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build', '--base', base, '--outDir', target, '--emptyOutDir'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, VITE_API_BASE_URL: api },
  });
  const htmlFile = path.join(target, 'index.html');
  let html = readFileSync(htmlFile, 'utf8');
  html = html.replace('<head>', '<head>\n    <meta name="robots" content="noindex, nofollow" />');
  if (!html.includes(`${base}assets/`)) throw new Error('Incorrect staging asset base');
  writeFileSync(htmlFile, html);
  writeFileSync(path.join(target, 'build-info.json'), JSON.stringify({ snapshot, base, api, environment }, null, 2) + '\n');
  for (const { name, hash } of entries) {
    const bytes = readFileSync(path.join(assembled, name));
    const actual = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    if (actual !== hash) throw new Error('Existing deployment changed: ' + name);
  }
  const output = path.join(root, `dist-pages-${environment}`);
  rmSync(output, { recursive: true, force: true });
  cpSync(assembled, output, { recursive: true });
  console.log(`Preserved ${entries.length} files outside staging; rebuilt ${base}?preview=garden`);
  console.log(`API environment: ${environment}; artifact: ${output}`);
  console.log('Local artifact only. Before deployment, recheck the live gh-pages SHA matches ' + snapshot);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
