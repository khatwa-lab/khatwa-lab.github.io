# Khatwa UX review for Claude Code

Review `review/khatwa-ux` in `.review-khatwa`. Code commit `6e62da8` starts from `0f8a6da`, the original checkout's tracked `origin/main`. Published `index.html` and `extras.js` match that baseline after line-ending normalization. The shell could not resolve GitHub to refresh the remote ref. The original branch and tracked files were preserved. No push, merge, or deploy.

## Published audit

- Medium, Settings, 360×800 and 1280×800, Arabic and English. Paper was already the fallback, but saved non-Paper palettes were applied by the end-of-body script after stylesheet loading. That ordering allowed the Paper palette at first paint. The fix applies a recognized saved palette before the stylesheets and keeps the existing key.
- Medium, Settings, both widths and languages. “Reset to default” was a background-image action and there was no named reset for the palette. The controls now distinguish theme reset from background restore. Theme reset uses the Paper swatch behavior, including removing a custom accent, while keeping the background, language and lesson data.
- Informational, Learning Path, Flow, and Execution View, both widths and languages. The first lesson CTA names the next lesson, and Flow and Python are visible in the mode bar. Its five targets measured 44 CSS px high and the published pages showed no document-level horizontal overflow. In the Python example the source line is available through the diagram node. Recheck it on touch hardware because mouse clicks do not exercise diagram pan and tap together.

## Verification

- Isolated Chromium with the public entry URL. For the patched run, Playwright substituted the two local responses inside that browser context. The site itself was never changed. Fresh storage showed Paper and no saved theme. At 360×800 and 1280×800 in Arabic RTL and English LTR, opened the recommended lesson, selected Night, reloaded, reset to Paper, and confirmed the last lesson key and language survived.
- In all four patched combinations, opened Flow, opened Python, selected the second starter, and activated the first node by click and Enter. The selected node named source line 2 and the document had zero horizontal overflow at that point.
- `node --test` passed Python regressions. An assert-based startup check passed for absent, invalid, inaccessible storage and all five presets. The Git whitespace check passed with CRLF recognized.
- No screenshots saved. Quiz completion persistence was not exercised. Contrast and the visible focus indicator were not exhaustively measured. Recheck these plus theme flash on cold reload, small-screen touch targets, diagram pinch/pan, and browser chrome on Android and iOS. The design hook's unspecific tiny-text finding was left open without suppression.
