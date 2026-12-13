// Reproduce the exact, same-origin browser runtime from the pinned npm archive.
// Usage: node scripts/install-python-vendor.mjs [path-to-pyodide-0.27.4.tgz]
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const src = 'https://registry.npmjs.org/pyodide/-/pyodide-0.27.4.tgz';
const expected = '2y3ySHCBmyzYDUlB939SaU3n7RxYQxwnGHgdakW/CPrNFX2L9fC+4nfJWQJH8a0ruQa8bBZSKCImMt/cq15RiQ==';
const manifest = {
  'pyodide-lock.json': 'faf73d755b064c490d23b8f15f16dbd4dfdc3c5d1d2b7a8628443bd1b60b05e7',
  'pyodide.asm.js': '5a84ad4ad314c2c6d0a165baa6c03339999c87f26cfb74c4de0aaa6f1214f390',
  'pyodide.asm.wasm': 'c9d86821130648df7cfda3c463047f44c08cfbeaed5272dc968b8b1db8fd399e',
  'pyodide.js': '05744e77e593c88df0e9e257a21ac07ee4690822cbac4fabe98f187104a8529e',
  'python_stdlib.zip': 'c09fdf66a95f7bdc52dcbb09d73c599e57ec45eecc24b37e6e407312d9a9ddb1'
};
const fromDisk = process.argv[2];
const work = mkdtempSync(join(tmpdir(), 'khatwa-python-'));
let archive = fromDisk;
if (!archive) {
  const response = await fetch(src, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('Could not fetch pinned Python runtime');
  archive = join(work, 'runtime.tgz');
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
}
if (createHash('sha512').update(readFileSync(archive)).digest('base64') !== expected) {
  throw new Error('Pyodide archive does not match its pinned SHA-512.');
}
const prepared = new Map();
for (const [name, hash] of Object.entries(manifest)) {
  const x = spawnSync('tar', ['-xzOf', archive, 'package/' + name], { maxBuffer: 20 * 1024 * 1024 });
  if (x.status !== 0 || createHash('sha256').update(x.stdout).digest('hex') !== hash) {
    throw new Error('Pyodide asset integrity mismatch: ' + name);
  }
  prepared.set(name, x.stdout);
}
const folder = fileURLToPath(new URL('../vendor/pyodide/', import.meta.url));
mkdirSync(folder, { recursive: true });
for (const [name, bytes] of prepared) writeFileSync(join(folder, name), bytes);
console.log('Verified and prepared ' + prepared.size + ' pinned Pyodide runtime files.');
