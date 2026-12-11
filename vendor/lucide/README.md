# Lucide icons (subset)

- Source: npm package `lucide-static@1.90.0` (ISC license, see `LICENSE`).
- Tarball integrity (npm registry, verified): `sha512-GTh4j6E/Cz8FQzR20fUh7kQ6IwZ2rGE9hxCYdFhgxUdxSyeOoPqLrcQWNeFqNLUpYXulNhtuWZn3U365bho1ig==`
- `icons/*.svg` are byte-for-byte copies from `package/icons/` in that tarball.
- `index.html` contains an inline `<svg id="lucideSprite">` built from these files (inline so it also works from `file://`). `tests/lucide-icons.test.js` checks that every inline symbol still matches its source file.
