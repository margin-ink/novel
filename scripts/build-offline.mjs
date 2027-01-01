import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const assets = readdirSync(new URL('assets/', dist), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => path.relative(fileURLToPath(dist), path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .sort();
const shell = ['index.html', 'favicon.svg', 'manifest.webmanifest', ...assets];
const worker = readFileSync(new URL('offline-worker.js', import.meta.url), 'utf8');
const version = createHash('sha256').update(worker);
for (const file of shell) version.update(readFileSync(new URL(file, dist)));

writeFileSync(new URL('offline-worker.js', dist),
  'const BUILD = ' + JSON.stringify(version.digest('hex').slice(0, 16)) + ';\n' +
  'const SHELL = ' + JSON.stringify(shell) + ';\n' + worker);
