# Khatwa Phase 2 Plan — Python-First Static “Execution View” Prototype

- **Status:** Docs-only implementation plan (no application files modified, no Phase 2 deployment)
- **Repository:** `khatwa-lab/khatwa-lab.github.io`
- **Current Production Baseline (`origin/main`):** `eab19c778263393fc9adc0399b15d66a30f393a5` (published English subtitle fix; pre-release backups `backup/pre-english-subtitle-80dac30` and `backup/pre-phase1-834563a` preserved)
- **Plan & Handoff Branch:** `docs/phase2-python-flowchart-plan`
- **v1 Language Scope:** **Python only** (with a language-neutral adapter seam for two future languages, intentionally unselected)

---

## 1. Goal & Hard Safety / Privacy Invariants

Add an interactive **Execution View** (`عرض مسار التنفيذ` / `Execution View`) prototype to Khatwa where learners explore curated starter examples or paste their own Python code to inspect a **clickable control-flow chart** synchronized with **highlighted source lines**.

### Non-Negotiable Invariants
1. **100% Local, Static, Non-Executing Analysis:** Parse Python source text statically inside the learner's browser. **Never execute learner code** (no `eval`, `new Function`, Pyodide/WebAssembly Python runtimes, or remote code runners).
2. **Zero Backend, Zero Accounts, Zero Uploads, Zero Paid APIs:** No database, no user accounts/authentication, no server backend, no telemetry, and no paid or external API calls (`fetch`, `XMLHttpRequest`, `WebSocket`, and `sendBeacon` must never transmit learner code).
3. **Strict GitHub / GitHub Pages Boundary:** GitHub and GitHub Pages are used strictly for Khatwa's open site code, engineering plans, and public teaching example assets—**never** for storing, syncing, or logging private learner code.
4. **Ephemeral In-Memory Learner Buffer:** Pasted learner code stays in browser memory only (never written to `localStorage`, `indexedDB`, URL hashes, or cookies) so accidentally pasted secrets vanish when cleared or closed.
5. **No Fixed Line Cap, No Unbounded Promises, Zero Silent Truncation:**
   - There is **no fixed 800-line product cap**—inputs well above 800 lines are analyzed seamlessly whenever they fit within device-safe byte, memory, time, and graph-readability budgets.
   - Khatwa **never promises unbounded analysis** and **never silently truncates** input. Whenever full-input visualization exceeds a budget on the learner's device, Khatwa states the exact reason, lets the learner **explicitly choose a complete function or syntactic region**, and clearly displays **both what was analyzed and what was not analyzed**.

---

## 2. Architecture, Off-Thread Processing & Khatwa Integration

### 2.1 Minimal Touchpoints in Existing App (For Implementation Phase Only)
- **`index.html`:**
  - Add a fifth tab in `#modeBar` (`data-view="exec"`): `مسار التنفيذ` / `Execution view` with pill `Python`.
  - Add `<section class="exec-view" id="executionView" aria-labelledby="execTitle" hidden>...</section>` alongside `#learningPathView`, `#lessonLayout`, `#flowStudioView`, and `#skillView`.
  - Include `<script src="execution-view.js"></script>` before `learning-path.js` (keeping Khatwa's zero-build, static vanilla-JS structure).
- **`learning-path.js`:**
  - Extend `activeView` (`'path' | 'lesson' | 'flow' | 'skill' | 'exec'`) and hash routing (`#exec`) without touching existing lesson progress (`khatwa-done`, `khatwa-ai-done`, `khatwa-last-lesson`) or Phase 1 views.
- **`extras.js`:**
  - Add `#executionView` to `sweep()`'s `NodeFilter.FILTER_REJECT` selector list so `execution-view.js` manages its own Arabic/English strings via `document.documentElement.lang === 'en'` and `khatwa:ui-change`.
- **`styles.css`:**
  - Append scoped `.exec-*` styles reusing Khatwa theme variables (`--paper`, `--card`, `--sunk`, `--stage`, `--editor`, `--ink`, `--ink2`, `--line`, `--clay`, `--clay-soft`, `--olive`, `--ochre`, `--danger`, `--mono`, `--font`, `--head`) so all 5 themes (`paper`, `ocean`, `forest`, `plum`, `night`) and custom accent colors (`custom-color.js` ≥ 4.5:1 contrast) apply automatically.

### 2.2 Cancellable Off-UI-Thread Worker & Progressive Drawing Pipeline

All non-trivial scanning, lexing, parsing, IR lowering, and graph coordinate calculation run **off the main UI thread** inside a dedicated **Static Analysis Web Worker** (`exec-worker.js`, with a same-source `Blob` Worker / cooperative time-sliced `requestAnimationFrame` fallback if strict local `file://` restrictions block worker file URLs). The worker runs **only** Khatwa's static JS parser and layout math—zero Python execution and zero network access.

```text
Main UI Thread (60 fps responsive)                 Static Analysis Worker (off UI thread, cancellable)
──────────────────────────────────                 ───────────────────────────────────────────────────
Paste / edit / pick scope
  │ (byte intake check + 180 ms debounce)
  ├── postMessage({ jobId, mode, source, scope }) ──► 1. Fast Outline Pass (functions & top-level regions)
  │   Show progress + [Cancel] if > 120 ms            2. LanguageAdapter.parse(scopedSource, budgets)
  │                                                      └─► FlowIR  OR  Diagnostic  OR  NeedsScopePick
  │   (User clicks Cancel / pastes new code /         3. FlowGraphBuilder.build(ir, budgets)
  │    watchdog timeout → cancel jobId or                └─► Positioned nodes/edges + coverage metadata
  │    worker.terminate() + fresh worker)
  ◄── postMessage({ jobId, result }) ────────────────┘
  │
  ▼
Progressive Renderer (rAF batches + virtualized/windowed line gutter)
  ├─ Frame 1: Coverage banner + visible SVG viewport + function headers
  └─ Frames 2..k: Remaining SVG node/edge batches (cancellable on new jobId)
```

### 2.3 Language-Neutral Adapter Seam (Python Only in v1, Ready for +2 Languages Later)

Phase 2 v1 ships **Python only**, while isolating all Python-specific syntax inside a `LanguageAdapter` so **two additional programming languages** (intentionally left unselected for a later product decision) can be added in a future phase without rewriting graph construction, budgets, progressive SVG rendering, or line synchronization:

```js
// Shared adapter contract (v1 registers only 'python'):
const pythonAdapter = {
  id: 'python',
  label: { ar: 'Python', en: 'Python' },
  examples: [ /* 4 curated novice snippets */ ],
  scanOutline(sourceText, budgets),          // returns complete functions[] & topLevelRegions[] with line ranges
  parse(sourceText, scopeOrNull, budgets)    // returns { status: 'ok', ir, coverage }
                                             //      | { status: 'needs_scope', reason, outline }
                                             //      | { status: 'error', diagnostic }
};
```

#### Shared `FlowIR` Node Kinds (1-Indexed `loc: { startLine, endLine }` Relative to Original Input)
- `Program { body: IrNode[], functions: FuncDef[], coverage }`
- `Assign { target, exprText, op, loc }` — standard (`=`) and augmented (`+=`, `-=`, `*=`, `/=`, `//=`, `%=`) assignments
- `Action { exprText, ioKind: 'input' | 'output' | null, loc }` — standalone calls/expressions (`print(...)`, `input(...)`, `pass`)
- `Branch { arms: [{ testText, loc, body: IrNode[] }], elseBody: IrNode[] | null, loc }` — `if` / `elif` / `else`
- `Loop { loopKind: 'for' | 'while', headerText, body: IrNode[], loc }`
- `FuncDef { name, paramsText, body: IrNode[], loc }`
- `Return { exprText, loc }`

Crucially, when analyzing a selected function or region spanning lines `A..B` of a larger file, `loc.startLine` and `loc.endLine` preserve the **original file's 1-indexed line numbers (`A..B`)** so source-line highlighting and error messages always match the learner's actual pasted lines.

---

## 3. Budgets, Graceful Pressure Handling & Explicit Region Selection

### 3.1 Transparent Multi-Dimensional Budgets (Replacing Any Fixed Line Cap)

Budgets protect low-memory phones and desktop browsers alike. Every check is linear/deterministic (no catastrophic-backtracking regexes) and reports which specific budget was reached:

| Dimension | Budget Threshold | Action When Reached (Zero Silent Truncation) |
|---|---|---|
| **Input Byte Ceiling** | `MAX_INPUT_BYTES = 512 KB` (`524,288` UTF-8 bytes) | Reject upfront on main thread before copying to worker; show localized byte-budget message (`actual KB / 512 KB`) and suggest pasting a single file or module. |
| **Physical Line Length** | `MAX_LINE_CHARS = 1,000` chars on a single line | Stop at offending line `L` with a clear diagnostic (prevents minified single-line blobs from exhausting horizontal layout/token memory). |
| **Token & AST Memory** | `MAX_TOKENS = 60,000` · `MAX_AST_NODES = 12,000` · `MAX_NESTING_DEPTH = 24` | If exceeded on full-file mode, run/use `scanOutline` and transition to **Explicit Function / Region Selection Mode**; if exceeded inside a single chosen region, report exact structural budget diagnostic. |
| **Wall-Clock Time** | Soft progress indicator at `120 ms`; hard worker watchdog at `1,500 ms` | At `120 ms`, show progress + **Cancel** button. At `1,500 ms`, terminate stalled worker, respawn clean worker, and offer **Explicit Function / Region Selection Mode** (or narrower region selection). |
| **Active Chart Complexity** | `MAX_CHART_NODES = 450` nodes · `MAX_CHART_EDGES = 700` edges per rendered view | Do **not** drop trailing nodes or freeze DOM layout; transition to **Explicit Function / Region Selection Mode** so the chosen unit renders crisply within `450` nodes. |
| **Progressive Paint Budget** | `FIRST_PAINT_NODES = 60` · `BATCH_NODES_PER_FRAME = 75` via `requestAnimationFrame` | Mount initial viewport + collapsible function headers in `< 16 ms`; stream remaining SVG nodes across animation frames without blocking scrolling or clicks. |

### 3.2 Explicit Function / Region Selection & Analyzed-vs-Unanalyzed Transparency

When a large input (e.g., `1,500`–`4,000` lines or `> 450` flowchart nodes) exceeds full-input chart/AST/time budgets—or whenever the learner manually opens the **Scope (`النطاق`)** selector:

1. **Discover Complete Syntactic Units (`scanOutline`):**
   - Extract every complete top-level `def <name>(...):` block (`lines startLine–endLine`, line count).
   - Extract contiguous top-level non-function statement blocks (`Top-level statements · lines startLine–endLine`).
   - Support an optional custom start–end region picker that **snaps to complete top-level statement/function boundaries** so partial/broken blocks are never sliced mid-construct.
2. **Require Explicit Learner Choice (No Silent Auto-Slicing):**
   - Pause chart rendering and display the **Scope Selection Card** explaining *why* full-file rendering paused (e.g., *"Full input has 680 flowchart steps (single-view budget: 450). Select a complete function or top-level region to visualize:"* / Arabic equivalent) with one-click buttons for each function/region.
3. **Show What Was AND Was Not Analyzed:**
   - Render a persistent **Coverage Banner** above the flowchart and source pane whenever a scoped view is active:
     - **Analyzed (`تم تحليله` / `Analyzed`):** `def process_orders(cart) — Lines 820–945 (126 of 2,150 lines)`
     - **Not Analyzed (`خارج نطاق التحليل الحالي` / `Not analyzed in this view`):** `Lines 1–819 and 946–2,150 (2,024 lines not included in this chart)` + one-click **Change Scope (`تغيير النطاق`)** button (and **Analyze Full Input** button whenever full input fits within budgets).
   - In the numbered source inspector, lines outside `820–945` remain visible (not deleted!) with muted styling and a clear gutter pill (`خارج النطاق الحالي` / `Not analyzed in current view`) so learners never mistake a single-function chart for whole-program verification.

---

## 4. Python v1 Static Parser Scope & Diagnostic Categories

### 4.1 Supported Python v1 Subset
Indentation-aware lexer (`INDENT` / `DEDENT` / `NEWLINE`, implicit line-joining inside `()[]{}`  , `#` comments, single/triple-quoted strings) + recursive-descent statement parser:

| Construct | Syntax Accepted in v1 | Flowchart Representation |
|---|---|---|
| **Assignments** | `x = expr`, `a, b = expr`, `x += expr` (`-=`, `*=`, `/=`, `//=`, `%=`) | Rounded rectangle **Process** node (`x = ...`) linked to exact source line(s) |
| **Simple Calls / I/O** | `print(...)`, `input(...)`, function calls, `pass` | Parallelogram **I/O** node for `input`/`print`; Process node otherwise |
| **Decisions (`if` / `elif` / `else`)** | `if cond:`, zero or more `elif cond:`, optional `else:` with indented suites | Diamond **Decision** node per branch condition with `True` (`نعم`) and `False` (`لا`) edges and merge join |
| **Loops (`for` / `while`)** | `for target in iterable:` and `while cond:` | Hexagon/Diamond **Loop Header** node with `Loop` (`تكرار`) body edge, curved back-edge to condition, and `Exit` (`خروج`) edge |
| **Simple Functions (`def`)** | Top-level `def name(a, b=1):` containing v1 statements + `return [expr]` | Dedicated collapsible **Function Container / Lane** (`def name(...)` Start pill → body flowchart → `return` pill) |

### 4.2 Clear Diagnostics: Budget Limits vs. Syntax Errors vs. Unsupported Python
Diagnostics apply exclusively to the **currently analyzed scope** (or full input when unscoped) and return `{ category: 'budget' | 'syntax' | 'unsupported', line, col, messageAr, messageEn, hintAr, hintEn }`:

1. **Budget / Pressure Diagnostics (`budget`):** Byte ceiling (`> 512 KB`), single-line length (`> 1,000` chars), worker timeout (`> 1,500 ms`), or single-region complexity ceiling—always stating the measured value, the budget, and actionable recovery (select a function/region or paste a smaller module).
2. **Syntax & Indentation Errors (`syntax`):** Mixed tabs/spaces, invalid `DEDENT`, missing `:` after block header, empty suite, unclosed string, or unbalanced `()[]{}`—showing exact 1-indexed `Line X, Col Y` with a `"Jump to Line X"` button.
3. **Valid Python Outside v1 Scope (`unsupported`):** `class`, `try` / `except` / `finally` / `raise`, `with`, `async` / `await`, `match` / `case`, `yield`, `import` / `from`, `lambda`, decorators (`@`), comprehensions, nested `def`, `break` / `continue` (if not lowered as jump edges in v1), and `for...else` / `while...else`. Reported explicitly as *"Valid Python, not yet visualized in Execution View v1"* (never falsely labeled a syntax error!).

---

## 5. Novice Path, Bilingual RTL/LTR, Keyboard & Mobile UX

### 5.1 Novice Example Path
Initial load renders Starter Example 01 immediately so beginners see a working chart before writing any code:
1. **01 · المتغيرات والإخراج / Variables & Output** (assignments + `print`)
2. **02 · قرار النجاح `if / else` / Pass or Retry `if / else`** (`grade`, `if / elif / else`)
3. **03 · مجموع قائمة بحلقة `for` / Sum with a `for` Loop** (`total = 0`, `for p in prices:`, `if`)
4. **04 · دالة بسيطة `def` + `while` / Simple Function `def` + `while`** (`def double(n): return n * 2` + loop)

Include **Reset example (`إعادة المثال` / `Reset example`)**, **Clear (`مسح` / `Clear`)**, **Cancel (`إلغاء` / `Cancel`, visible while analyzing)**, and a live stats badge (`Lines: N · Size: X KB` — with no artificial `/ 800` cap).

### 5.2 Bidirectional Source-Line Synchronization (Virtualized for Large Files)
- **Code Editor & Windowed Line Inspector:** Clicking any flowchart node highlights `startLine..endLine` (`--clay-soft` fill + `--clay` inline-start border) and scrolls directly to that line—even at line `1,400+`—using windowed/chunked line rendering so large files don't create thousands of heavy DOM rows simultaneously.
- Clicking any analyzed line in the numbered source inspector selects and scrolls to the most specific flowchart node covering that line; clicking an unanalyzed out-of-scope line offers a one-click prompt to switch scope to the function/region containing that line.

### 5.3 Arabic / English (`RTL` / `LTR`), Keyboard A11y & Mobile (`360px`–`768px`)
- **Bilingual RTL/LTR:** Chrome, scope picker, coverage banner, edge labels (`نعم`/`لا` vs. `True`/`False`), and diagnostics follow `lang` (`ar`/`en`) and `dir` (`rtl`/`ltr`) on `khatwa:ui-change` without losing code, scope, or selected node. Code panes and Python snippets inside nodes stay strictly `dir="ltr"` in `IBM Plex Mono`.
- **Keyboard Access:** Flowchart nodes use focusable `<g role="button" tabindex="0">` (or roving tabindex) with ARIA labels (`kind + snippet + line range`), `:focus-visible` outlines meeting ≥ 4.5:1 across all 5 themes, `Enter`/`Space` to highlight lines, `ArrowUp`/`ArrowDown` (plus branch arrows and `Home`/`End`) to traverse flow, and `Escape` to cancel an in-flight worker job if focused in the view.
- **Mobile (`≤ 900px` down to `360px`):** Segmented `الكود` / `المخطط` (`Code` / `Flowchart`) switcher + sticky **Active Source Line** mini-bar + compact **Coverage Pill** (`Lines A–B of N`) at the top of the Flowchart tab; touch targets ≥ 44×44 CSS px; zero horizontal page overflow.

---

## 6. Acceptance Cases

Phase 2 implementation is complete **only** when all 14 cases pass:

1. **AC-01 · Novice Starter Onboarding:** Opening `#exec` loads Starter Example 01 immediately, renders Start → Process/I/O → End with zero errors, and lets novices switch across all 4 starter examples in one click.
2. **AC-02 · Core Python v1 Constructs:** Snippets using assignments (`=`, `+=`), `if / elif / else`, `for` and `while` loops, and top-level `def fn(...): ... return ...` render accurate node shapes, branch labels, loop back-edges, and collapsible function containers.
3. **AC-03 · Bidirectional Flowchart ↔ Source Sync:** Clicking a flowchart node highlights and scrolls to its exact 1-indexed `startLine..endLine`; clicking an analyzed source line selects and scrolls to its corresponding flowchart node.
4. **AC-04 · `> 800`-Line Full Analysis Off UI Thread & Progressive Drawing:** Pasting a valid **`1,200`-line** Python file (e.g., 25 functions / ~320 total flowchart nodes, within the `450`-node active chart budget) analyzes in the Web Worker without freezing the UI thread, draws progressively across animation frames, and accurately highlights source lines above line 800 (e.g., clicking a node at **line `1,140`** scrolls to and highlights line `1,140`).
5. **AC-05 · Large Input Pressure → Explicit Function / Region Selection (Zero Silent Truncation):** Pasting a **`2,600`-line** Python file whose full CFG exceeds `MAX_CHART_NODES` (`> 450` nodes) does **not** crash, hang, or silently truncate at line 800. Instead, it presents the **Scope Picker** listing all complete `def` functions and top-level regions with exact line ranges.
6. **AC-06 · Explicit Analyzed vs. Not-Analyzed Accounting:** Selecting a function (e.g., `def grade_batch` at `lines 1,320–1,405` of `2,600`) in AC-05 renders its complete flowchart, preserves original line numbers (`1,320–1,405`), explicitly shows **`Analyzed: lines 1,320–1,405`** and **`Not analyzed: lines 1–1,319 and 1,406–2,600`** in the Coverage Banner, dims unanalyzed lines in the gutter, and allows switching to another function/region at any time.
7. **AC-07 · Cancellable Worker & Watchdog Pressure Handling:**
   - Clicking **Cancel** (or pasting replacement code) during an in-flight analysis immediately aborts/terminates the worker job with zero stale chart overwrites.
   - Simulating device pressure (e.g., exceeding `1,500 ms` watchdog via test hook or pasting a `> 512 KB` payload / `> 1,000`-char minified line) recovers gracefully with a clear localized `budget` message, responsive UI controls, and zero silent truncation.
8. **AC-08 · Syntax Error Precision:** Missing `:`, mixed tabs/spaces, bad `DEDENT`, or unclosed delimiters produce a localized `syntax` diagnostic with accurate 1-indexed line/column (matching original file lines even in scoped mode) and a jump-to-line action.
9. **AC-09 · Unsupported Construct Distinction:** Valid Python outside v1 (`class`, `try/except`, `import`, `async def`, comprehensions, `with`, `lambda`) reports a localized `unsupported` diagnostic naming the construct and line—never calling valid Python a syntax error.
10. **AC-10 · Zero Execution, Zero Uploads & XSS Immunity:** Inputs containing `import urllib.request`, `open('/etc/passwd')`, `while True: pass`, or `<svg onload=alert(1)>` never execute, never trigger network requests, never persist to `localStorage`, and escape all text safely.
11. **AC-11 · Arabic / English & RTL / LTR Parity:** Toggling `#uiToggle` preserves code, active scope, and selected node while translating all UI chrome, coverage banners, diagnostics, and edge labels (`نعم`/`لا` ↔ `True`/`False`), keeping code/expressions `dir="ltr"`.
12. **AC-12 · Keyboard-Only Operation:** Full keyboard traversal across starter pills, scope picker, editor, Cancel button, and SVG flowchart nodes (`Tab`, arrow keys, `Enter`/`Space`, `Home`/`End`, `Escape`) with visible ≥ 4.5:1 focus indicators across light and `night` themes.
13. **AC-13 · Mobile Viewport (`390×844` & `360×800`):** Segmented `Code` / `Flowchart` view, sticky Active Source Line bar, compact Scope Coverage pill, ≥ 44×44 px touch targets, and zero horizontal overflow—even on `> 1,000`-line inputs.
14. **AC-14 · Zero Regression on Published Phase 1 + Translation Fix:** Learning Path (`#path`, including the published English recommended-lesson subtitle fix across lessons `01`–`09`), Lesson Lab (`#lesson/*`), Flow Prompts (`#flow/*`), Skill Builder (`#skill`), themes, and custom accent color remain 100% intact.

---

## 7. Handoff for the Next Account

### 7.1 Git Baseline & Branch Rules
1. Fetch `origin` and confirm current production refs before starting implementation:
   - `origin/main` is `eab19c778263393fc9adc0399b15d66a30f393a5` (includes the published English subtitle fix—**leave `main` untouched** until owner review/approval).
   - **Preserve all rollback & plan branches:** `backup/pre-english-subtitle-80dac30` (`80dac302c1166e1d1a8c2f5325f93d111da9e610`), `backup/pre-phase1-834563a` (`834563aec60b19952efdc7e25b2b1be7609bec54`), and `docs/phase2-python-flowchart-plan`.
2. Branch the Phase 2 implementation from current `origin/main` onto a new feature branch (e.g., `feat/phase2-python-execution-view`).

### 7.2 Recommended File Layout & Implementation Sequence
1. **`exec-worker.js` (new static-analysis worker + dual Node-testable export):**
   - `BUDGETS` constants (`MAX_INPUT_BYTES`, `MAX_LINE_CHARS`, `MAX_TOKENS`, `MAX_AST_NODES`, `MAX_NESTING_DEPTH`, `MAX_CHART_NODES`, `MAX_CHART_EDGES`, `WATCHDOG_MS`).
   - `LanguageRegistry` + `pythonAdapter` (`scanOutline` + indentation lexer + recursive-descent v1 parser with original-file line offset support for scoped slices).
   - `FlowGraphBuilder` (CFG lowering over the 7 `FlowIR` node kinds + deterministic layered layout coordinates + coverage summary `{ analyzedRanges, excludedRanges, totalLines }`).
2. **`execution-view.js` (new UI controller & progressive renderer):**
   - Worker lifecycle manager (`runJob`, monotonic `jobId`, `120 ms` progress reveal, `Cancel` action, `1,500 ms` watchdog `terminate()` + respawn, and `file://` Blob/cooperative fallback).
   - Starter examples bar, Scope Picker & persistent Coverage Banner (`Analyzed` vs. `Not analyzed`), windowed line-numbered source inspector, progressive `requestAnimationFrame` SVG flowchart renderer, keyboard navigation, AR/EN `I18N`, and mobile `Code`/`Flowchart` switcher.
3. **Minimal host wiring:** `index.html` (`#navExecBtn`, `#executionView`, `<script src="execution-view.js">`), `extras.js` (exclude `#executionView` from `sweep()`), `learning-path.js` (`'exec'` view & `#exec` hash), and `styles.css` (scoped `.exec-*` styles).

### 7.3 Required Automated & Browser Tests Before Handing Off Implementation
- [ ] `node --check` passes on all `.js` files.
- [ ] Node test script exercises `pythonAdapter` + `FlowGraphBuilder` on:
  - All 4 novice starter examples and core constructs (`=`, `+=`, `if/elif/else`, `for`, `while`, `def`/`return`).
  - **`> 800` lines (`1,200`-line multi-function file)** verifying full static analysis and accurate line mappings past line `1,000`.
  - **Pressure & scope-selection cases:** `2,600`-line (`> 450`-node) input returning `needs_scope` with complete function/region outline, followed by scoped parse of a function at lines `1,320–1,405` verifying exact `analyzedRanges` + `excludedRanges` and zero silent truncation.
  - **Adversarial & budget edge cases:** `> 512 KB` byte rejection, `> 1,000`-char single line, `> 24` nesting depth, syntax errors, unsupported valid Python keywords, and HTML/XSS payloads.
- [ ] Browser tests at Desktop (`1280×800`) and Mobile (`390×844`) in Arabic (`RTL`) and English (`LTR`), `paper` and `night` themes, verifying progressive rendering, mid-run `Cancel`, AC-01 through AC-14, `0` console errors, and `0` network requests.
