# Local Python engine for خُطوة

Pyodide 0.27.4 (CPython 3.12.7) is used inside a dedicated Web Worker.
The five runtime files are unmodified from the pinned official npm package.
Restore the assets with `node scripts/install-python-vendor.mjs` if needed.
The bootstrap compares the archive and each extracted file to fixed checksums.
Serve the root over HTTP/HTTPS, not `file://`.

References: [Pyodide](https://github.com/pyodide/pyodide/tree/0.27.4),
[CPython 3.12.7](https://github.com/python/cpython/tree/v3.12.7).
The upstream Pyodide and CPython license files accompany this distribution.

Khatwa runs a deliberately limited teaching subset on CPython: numeric variables,
arithmetic, comparisons, simple conditionals, for/range and while, and print.
No user imports, attributes, collections, custom functions, network APIs or
general-purpose input are accepted. The worker and model have separate bounds.
