import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
await build({
  entryPoints: [fileURLToPath(new URL('./khatwa-cpp-entry.js',import.meta.url))],
  outfile: fileURLToPath(new URL('../../vendor/lezer-cpp/parser.js',import.meta.url)),
  bundle: true, platform: 'browser', format: 'iife', minify: true, legalComments: 'none'
});
