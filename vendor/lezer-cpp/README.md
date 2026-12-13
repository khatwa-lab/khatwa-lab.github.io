# Local C++ syntax parser
Bundled from @lezer/cpp 1.1.6 with @lezer/common 1.5.7, @lezer/lr 1.4.13,
and @lezer/highlight 1.2.5 via esbuild 0.25.12. Each MIT license is included.
Upstream grammar: https://github.com/lezer-parser/cpp.
This is a static syntax parser only; there is no compiler, linker, or runtime here.

To reproduce: `npm ci --prefix scripts/cpp-parser`, then
`node scripts/cpp-parser/build.mjs`. The website only needs the committed parser;
it does not install npm dependencies in the browser.
