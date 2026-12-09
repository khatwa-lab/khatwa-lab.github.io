# Khatwa Phase 2 Plan — Python-First Static “Execution View” Prototype

- **Status:** Docs-only implementation plan (no application files modified)
- **Repository:** `khatwa-lab/khatwa-lab.github.io`
- **Base Commit (`origin/main`):** `80dac302c1166e1d1a8c2f5325f93d111da9e610`
- **Plan Branch:** `docs/phase2-python-flowchart-plan` (kept separate from `fix/english-lesson-subtitle` and `backup/pre-phase1-834563a`)

---

## 1. Goal & Hard Safety Invariants

Add an interactive **Execution View** (`عرض مسار التنفيذ` / `Execution View`) prototype to Khatwa where learners pick a starter snippet or paste up to **800 lines** of Python, and immediately inspect a **clickable control-flow chart** synchronized with **highlighted source lines**.

### Non-Negotiable Invariants
1. **100% Static In-Browser Analysis:** Parse Python text into an AST/control-flow graph using pure client-side JavaScript. **Never execute learner code** (no `eval`, `new Function`, Web Workers running Python runtimes, Pyodide/Wasm interpreters, or server sandboxes).
2. **Zero Uploads & Zero Paid Services:** Learner code never leaves the browser tab. No `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, analytics, or external/paid API calls. Works offline and on static GitHub Pages with **no build step or npm bundle**.
3. **Privacy-Safe Ephemeral Buffer:** Keep pasted learner code in memory only (do not write raw pasted code into `localStorage`, URL hashes, or clipboard unless explicitly copied by the user) so accidentally pasted secrets are never persisted.
4. **Bounded Work:** Enforce strict line, character, token, nesting, and graph-node ceilings synchronously before layout so malformed or adversarial pastes cannot freeze the main thread.

---

## 2. Architecture & Khatwa Integration

### 2.1 Placement in Existing UI (Minimal Touchpoints for Implementation Phase)
- **`index.html`:**
  - Add a fifth tab button in `#modeBar` (`data-view="exec"`): `مسار التنفيذ` / `Execution view` with pill `Python`.
  - Add `<section class="exec-view" id="executionView" aria-labelledby="execTitle" hidden>...</section>` alongside `#learningPathView`, `#lessonLayout`, `#flowStudioView`, and `#skillView`.
  - Load `<script src="execution-view.js"></script>` before `learning-path.js` (or register view hooks cleanly).
- **`learning-path.js`:**
  - Extend `activeView` allowlist (`'path' | 'lesson' | 'flow' | 'skill' | 'exec'`) and hash routing (`#exec`) without altering lesson progress (`khatwa-done`, `khatwa-ai-done`, `khatwa-last-lesson`) or existing views.
- **`extras.js`:**
  - Add `#executionView` to the `sweep()` `NodeFilter.FILTER_REJECT` selector list so `execution-view.js` owns its bilingual rendering via `document.documentElement.lang === 'en'` and `khatwa:ui-change`, matching `#learningPathView`, `#flowStudioView`, and `#skillView`.
- **`styles.css`:**
  - Reuse Khatwa theme tokens (`--paper`, `--card`, `--sunk`, `--stage`, `--editor`, `--ink`, `--ink2`, `--line`, `--clay`, `--clay-soft`, `--olive`, `--ochre`, `--danger`, `--mono`, `--font`, `--head`) so all 5 themes (`paper`, `ocean`, `forest`, `plum`, `night`) and custom accent colors (`custom-color.js`) work automatically at ≥ 4.5:1 contrast.

### 2.2 Three-Stage Pipeline & Language-Agnostic Expansion Seam

To support **Python first** while guaranteeing a clean expansion path to **two additional programming languages later** (intentionally left unselected for a future product decision), `execution-view.js` (or split `exec-ir.js` + `exec-python.js` + `execution-view.js`) must enforce a strict internal boundary:

```text
Source Text (≤ 800 lines)
   │
   ▼  [1. LanguageAdapter.parse(source, budgets)]   <-- Python v1 adapter (future: +2 language adapters)
Normalized FlowIR  ──or──►  Structured Diagnostic { kind, code, line, col, ar, en }
   │
   ▼  [2. FlowGraphBuilder.build(ir, budgets)]      <-- Language-independent CFG + layout coordinates
FlowGraph { mainGraph, functions[], lineIndex }
   │
   ▼  [3. ExecutionViewUI.render(graph)]            <-- Language-independent SVG + line gutter + a11y
Interactive SVG Flowchart  ◄──click / key──►  Highlighted Source Lines
```

#### Adapter Contract (Language-Neutral)
```js
// Every language module implements only this interface:
const adapter = {
  id: 'python',                  // future adapters register their own id/label/examples
  label: { ar: 'Python', en: 'Python' },
  examples: [ /* 4 curated novice snippets */ ],
  parse(sourceText, budgets)     // returns { ok: true, ir } | { ok: false, error }
};
```

#### Normalized `FlowIR` Node Kinds (Shared Across Languages)
Every IR node carries `loc: { startLine, endLine }` (1-indexed, inclusive) and `codeText` (trimmed single-line summary, truncated safely at 48 chars with ellipsis):
- `Program { body: IrNode[], functions: FuncDef[] }`
- `Assign { target, exprText, op, loc }` — standard (`=`) and augmented (`+=`, `-=`, `*=`, `/=`) assignments
- `Action { exprText, loc }` — standalone simple expressions/calls (e.g., `print(...)`, `pass`)
- `Branch { arms: [{ testText, loc, body: IrNode[] }], elseBody: IrNode[] | null, loc }` — covers `if` / `elif` / `else` (and future `else if`)
- `Loop { loopKind: 'for' | 'while', headerText, body: IrNode[], loc }`
- `FuncDef { name, paramsText, body: IrNode[], loc }`
- `Return { exprText, loc }`

Adding each of the next two languages later requires **only** writing a new `LanguageAdapter` that emits these seven `FlowIR` nodes plus starter examples and localized diagnostics—zero rewrites to graph lowering, SVG layout, line highlighting, keyboard navigation, or mobile UI.

---

## 3. Python v1 Static Parser Scope & Error Model

### 3.1 Supported Python v1 Subset
Implemented via a deterministic indentation-aware lexer (`INDENT` / `DEDENT` / `NEWLINE`, parentheses/bracket line-joining, `#` comments, triple/single-quoted string skipping) and recursive-descent statement parser:

| Construct | Syntax Accepted in v1 | Flowchart Representation |
|---|---|---|
| **Assignments** | `x = expr`, `a, b = expr`, `x += expr` (`-=`, `*=`, `//=`, `/=`, `%=`) | Rounded rectangle **Process** node (`x = ...`) mapped to assignment line(s) |
| **Simple Calls / Expressions** | `print(...)`, `input(...)`, function calls, `pass` | Parallelogram **I/O** node when root call is `input`/`print`; Process node otherwise |
| **Decisions (`if` / `elif` / `else`)** | `if cond:`, zero or more `elif cond:`, optional `else:` with indented suites | Diamond **Decision** node per condition with `True` (`نعم`) and `False` (`لا`) edges converging at a join point |
| **Loops (`for` / `while`)** | `for target in iterable:` and `while cond:` (without `for...else` / `while...else`) | Hexagon/Diamond **Loop Header** node with `Loop` (`تكرار`) body entry, curved back-edge from end of suite to header, and `Exit` (`خروج`) edge |
| **Simple Functions (`def`)** | Top-level `def name(a, b=1):` suites containing any v1 statements + `return [expr]` | Dedicated **Function Container / Lane** (`def name(...)` Start pill → body flowchart → `return` pill), plus highlighted call indicator if called in top-level flow |

*Expression parsing rule:* Expressions inside assignments, conditions, loop headers, call arguments, and `return` only need balanced-delimiter + basic operator validation (catching unmatched `(`, `[`, `{`, quotes, trailing operators, or invalid `=` inside `if` condition) rather than full runtime type evaluation.

### 3.2 Clear Diagnostics: Syntax Errors vs. Unsupported Constructs
Diagnostics must never mislabel valid advanced Python as a "syntax error." All diagnostics return `{ category: 'limit' | 'syntax' | 'unsupported', line, col, messageAr, messageEn, hintAr, hintEn }` and highlight the offending line in the editor gutter:

1. **Budget / Limit Errors (`limit`):**
   - `> 800` lines (e.g., 801 lines pasted): *"يتجاوز الكود الحد الأقصى (800 سطر). قلّل عدد الأسطر لعرض المخطط."* / *"Code exceeds the 800-line limit. Shorten the snippet to view the flowchart."*
   - Oversized payload (`> 40,000` chars, `> 12,000` tokens, `> 16` nesting levels, or `> 400` flowchart nodes): clear explanation of which ceiling was hit.
2. **Syntax & Indentation Errors (`syntax`):**
   - Mixed tabs and spaces, inconsistent `DEDENT` level, missing `:` after `if`/`elif`/`else`/`for`/`while`/`def`, empty indented block where a suite is expected, unclosed string literal, or unbalanced `()` / `[]` / `{}`.
   - Displays exact 1-indexed `Line X, Col Y` and a button to jump directly to `Line X`.
3. **Valid Python Outside v1 Scope (`unsupported`):**
   - Explicit recognition of keywords/forms not yet visualized in v1: `class`, `try` / `except` / `finally` / `raise`, `with`, `async` / `await`, `match` / `case`, `yield`, `import` / `from`, `lambda`, decorators (`@`), list/dict/set comprehensions, nested `def` inside another `def`/`if`/loop, `break` / `continue` (unless lowered as explicit jump edges—if deferred in v1, diagnose cleanly), and `for...else` / `while...else`.
   - Message distinguishes clearly: *"صياغة Python صحيحة، لكن العنصر `<keyword>` في السطر X غير مدعوم بعد في الإصدار التجريبي لمسار التنفيذ (يدعم حالياً: المتغيرات، if/else، حلقات for/while، والدوال البسيطة)."* / *"Valid Python, but `<keyword>` on line X is not yet supported in this Execution View prototype (currently supports assignments, if/else, for/while loops, and simple functions)."*

---

## 4. Bounded Work & Performance Budgets

Checked deterministically in single linear/bounded passes (no backtracking regexes on arbitrary lines):

| Guard | Hard Ceiling | Behavior When Exceeded |
|---|---|---|
| `MAX_LINES` | **800 lines** (`\r\n`, `\r`, or `\n` normalized) | Abort before lexing; show `limit` banner with actual line count (`e.g., 912 / 800`) |
| `MAX_CHARS` | **40,000 UTF-16 code units** | Abort before lexing (blocks single-line megabyte pastes) |
| `MAX_LINE_LENGTH` | **400 chars per physical line** | Abort at offending line `L` with readable line-too-long diagnostic |
| `MAX_TOKENS` | **12,000 tokens** | Abort lexer loop immediately with `limit` diagnostic |
| `MAX_NESTING_DEPTH` | **16 block/delimiter levels** | Abort recursive descent before call-stack growth |
| `MAX_FLOW_NODES` | **400 rendered flowchart nodes** | Abort graph lowering with guidance to inspect a smaller function/section |
| Input Scheduling | **180 ms debounce** + explicit **Visualize (`اعرض المخطط` / `Build flowchart`)** button | Zero input lag while typing/pasting; target parse + SVG render **< 30 ms** at 800 lines |

---

## 5. UX, Novice Path, Bilingual RTL/LTR, Keyboard & Mobile

### 5.1 Novice Example Path (Zero-Friction Onboarding)
Default initial load shows a curated example immediately—never an empty error screen. Provide 4 one-click starter pills aligned with Khatwa's existing lessons:
1. **01 · المتغيرات والإخراج / Variables & Output** (~6 lines: assignments + `print`)
2. **02 · قرار النجاح `if / else` / Pass or Retry `if / else`** (~8 lines: `grade`, `if / elif / else`)
3. **03 · مجموع قائمة بحلقة `for` / Sum with a `for` Loop** (~7 lines: `total = 0`, `for p in prices:`, `if`)
4. **04 · دالة بسيطة `def` + `while` / Simple Function `def` + `while`** (~11 lines: `def double(n): return n * 2` + main loop)

Include **Reset example (`إعادة المثال` / `Reset example`)** and **Clear (`مسح` / `Clear`)** controls, plus a persistent line counter badge (`12 / 800 lines` · `12 / 800 سطر`).

### 5.2 Source Pane & Bidirectional Line Highlighting
- **Dual-Mode Code Surface:**
  - **Edit mode:** `<textarea dir="ltr" spellcheck="false" autocapitalize="off" autocorrect="off">` with synchronized line-number gutter (`1..N`) and line-count indicator.
  - **Inspect / Synced Line View (or live backdrop line list):** Clickable numbered code lines (`data-line="1..N"`) so clicking **any flowchart node** highlights `startLine..endLine` with `--clay-soft` background + `--clay` inline-start border, scrolls the line range smoothly into view, and displays a compact status bar: e.g., `Selected: if grade >= 50 (Line 3)` / `المحدّد: شرط if grade >= 50 (السطر 3)`.
  - Clicking **any numbered source line** selects the most specific flowchart node covering that line (and scrolls/pans the flowchart node into view).
  - Editing the code updates or marks the chart ready to refresh, clearing stale line highlights cleanly.

### 5.3 Arabic / English & RTL / LTR Rules
- Respect `document.documentElement.lang` (`ar` | `en`) and `dir` (`rtl` | `ltr`), updating immediately on `khatwa:ui-change` without losing the learner's current code or selected node.
- **Code & Node Expressions:** Always `dir="ltr"` and `font-family: var(--mono)` (even inside Arabic UI) so Python indentation, operators (`>=`, `+=`), and identifiers never suffer BiDi reordering.
- **UI Chrome, Node-Type Badges, Edge Labels (`نعم`/`لا` vs. `True`/`False`), and Diagnostics:** Follow active language and RTL/LTR layout direction.

### 5.4 Keyboard Accessibility (WCAG 2.1 AA)
- Flowchart SVG uses `role="group"` with `aria-label`, and each interactive node is rendered as a focusable `<g role="button" tabindex="0">` (or roving `tabindex` across topological order) with:
  - Accessible name combining node kind, code snippet, and line range: e.g., `"Decision: grade >= 50, line 3"` / `"قرار: grade >= 50، السطر 3"`.
  - `aria-pressed="true"` (or `aria-current="step"`) on the active node.
  - High-contrast focus ring (`stroke: var(--clay); stroke-width: 3px; outline` visible in all 5 themes including `night`).
- Keyboard bindings on flowchart nodes:
  - `Enter` or `Space`: select node and highlight/scroll corresponding source line(s).
  - `ArrowDown` / `ArrowUp`: move focus to next / previous node in execution-reading order.
  - `ArrowRight` / `ArrowLeft`: when focused on a Decision/Loop branch node, move between `True` and `False` outgoing branch targets (respecting RTL/LTR or explicit branch order).
  - `Home` / `End`: jump to first / last node in the chart.
- Parse results and error diagnostics announce concisely via a polite live region (`role="status" aria-live="polite"`).

### 5.5 Mobile Layout (`360px`–`768px`)
- Avoid cramped side-by-side panes on narrow viewports:
  - At `≤ 900px`, switch to a **segmented mobile switcher** (`الكود` / `المخطط` · `Code` / `Flowchart`) **plus a sticky 2-line “Active Source Line” mini-bar pinned at the top of the Flowchart tab**.
  - When a mobile learner taps a flowchart node, the sticky mini-bar immediately shows the highlighted line number(s) and Python line text (`Line 4: total += price`) with a `"Show in Code" / "اعرض في الكود"` tap action that jumps to the Code tab scrolled to that line.
- All buttons, starter pills, and flowchart node hit areas maintain **≥ 44×44 CSS px** touch targets, vertical top-down SVG layout scaled cleanly to container width (with optional `− / Reset / +` zoom buttons for deep branches), and **zero horizontal page overflow** (`document.documentElement.scrollWidth <= window.innerWidth`).

---

## 6. Acceptance Cases

Implementation in the next phase is complete **only** when all 12 cases pass:

1. **AC-01 · Novice Starter Load:** Opening `#exec` with a fresh session loads Starter Example 01 (`Variables & Output`), renders Start → Process/I/O nodes → End with zero errors, and displays the accurate line count (`X / 800`).
2. **AC-02 · Core Constructs Coverage:** Pasting or selecting snippets containing (a) assignments (`=`, `+=`), (b) `if / elif / else`, (c) `for` and `while` loops, and (d) top-level `def fn(x): ... return ...` renders distinct, connected node shapes with labeled branch/loop edges (`True`/`False`, loop back-edge, function container).
3. **AC-03 · Flowchart → Source Line Highlight:** Clicking any flowchart node highlights its exact 1-indexed `startLine..endLine` in the source pane, updates the active selection readout, and scrolls off-screen lines (e.g., line 450 of a 600-line file) into view.
4. **AC-04 · Source Line → Flowchart Sync:** Clicking a numbered source line in the inspect gutter highlights and scrolls to the corresponding flowchart node (and shows a non-crashing "comment / blank line" status when clicking comments or whitespace).
5. **AC-05 · 800-Line Boundary Enforcement:**
   - An **800-line** valid Python snippet (e.g., repeated assignments/branches within node budget) parses and renders in **< 100 ms** without UI freeze.
   - An **801-line** snippet (and a **1-line, 50,000-character** paste) is rejected immediately before graph layout with a localized `limit` diagnostic showing the exact limit.
6. **AC-06 · Syntax Error Precision:** Introducing a missing `:`, bad indentation, or unclosed `(` reports a localized `syntax` diagnostic with accurate 1-indexed line number and highlights that line in the code pane without uncaught console exceptions.
7. **AC-07 · Unsupported Construct Distinction:** Pasting valid Python outside v1 scope (e.g., `class Foo:`, `try:`, `import os`, `[x for x in nums]`, `async def f():`) displays the localized `unsupported` diagnostic naming the construct and line—never mislabeling it as a syntax error.
8. **AC-08 · Zero Execution & Zero Network Proof:** Pasting side-effect payloads (`import urllib.request`, `open('/etc/passwd')`, `while True: pass`, `<img src=x onerror=alert(1)>`) produces **zero** code execution, **zero** DOM XSS injection (all code/labels HTML-escaped), **zero** outbound network requests in DevTools Network panel, and **zero** infinite browser hangs.
9. **AC-09 · Bilingual AR/EN & RTL/LTR Switching:** Toggling `#uiToggle` between Arabic and English while on `#exec` preserves the learner's current Python code and selected node, flips chrome direction (`dir="rtl"` ↔ `dir="ltr"`), translates all labels/diagnostics/branch tags, and keeps code + node expressions strictly `dir="ltr"`.
10. **AC-10 · Keyboard-Only Navigation:** Tabbing into `#executionView` reaches starter pills, code controls, and flowchart nodes; `ArrowDown`/`ArrowUp` (and branch arrows) move focus predictably with visible `:focus-visible` styling across light and `night` themes, and `Enter`/`Space` highlights the linked source lines.
11. **AC-11 · Mobile Viewport (`390×844` & `360×800`):** No horizontal overflow; touch targets ≥ 44 px; tapping a flowchart node updates the pinned active-line bar immediately and allows jumping to the highlighted line in the Code view.
12. **AC-12 · Zero Regression on Phase 1:** Learning Path (`#path`, all 13 lessons, progress bar), Lesson Lab (`#lesson/*`, 4 languages, animations, quizzes), Google Flow Prompts (`#flow/*`), Skill Builder (`#skill`), themes, and custom accent color continue working identically with zero console errors.

---

## 7. Handoff for the Next Account

### 7.1 Git & Branch Instructions
1. Fetch latest refs and verify baseline:
   - `origin/main` is `80dac302c1166e1d1a8c2f5325f93d111da9e610` (or includes `fix/english-lesson-subtitle` if the owner has merged it by then—always branch from current `origin/main` as instructed by the owner).
   - **Never delete or overwrite** `backup/pre-phase1-834563a` (`834563aec60b19952efdc7e25b2b1be7609bec54`) or `fix/english-lesson-subtitle` (`eab19c778263393fc9adc0399b15d66a30f393a5`).
2. Create a dedicated feature branch for implementation (e.g., `feat/phase2-python-execution-view`) from `origin/main`. Do **not** commit implementation code onto `main` or `docs/phase2-python-flowchart-plan`.

### 7.2 Recommended File Layout & Implementation Order
Keep Khatwa's zero-build, static vanilla-JS structure:
1. **`execution-view.js` (new, self-contained IIFE or 2 small scripts if > 900 lines):**
   - Step 1: Implement `BUDGETS`, `FlowIR` constructors, and `LanguageRegistry` (`registerAdapter`, `getAdapter('python')`).
   - Step 2: Implement the Python indentation lexer + recursive-descent v1 parser + `limit` / `syntax` / `unsupported` diagnostics, and validate against unit test cases via `node` CLI harness (pure functions exported conditionally when `typeof module !== 'undefined'`).
   - Step 3: Implement `FlowGraphBuilder` (CFG lowering for `Assign`, `Action`, `Branch`, `Loop`, `FuncDef`, `Return` + deterministic top-down coordinate layout + `lineIndex` map).
   - Step 4: Implement `ExecutionViewUI` (starter examples, editor + synced line-number inspector, SVG renderer, click & keyboard handlers, AR/EN `I18N` table, mobile Code/Flowchart switcher + sticky active-line bar).
2. **`index.html` (minimal edit):** Add `#navExecBtn` in `#modeBar`, `#executionView` container markup, and `<script src="execution-view.js"></script>`.
3. **`extras.js` (1-line edit):** Append `#executionView` to the `p.closest(...)` exclusion selector in `sweep()`.
4. **`learning-path.js` (minimal edit):** Add `'exec'` to `setView` / `parseHash` / `buildHash` / `renderModeBar` so `#exec` participates in top-level tab navigation and focus management.
5. **`styles.css` (append-only section):** Scoped `.exec-*` rules using existing CSS variables plus `@media (max-width: 900px)` mobile layout.

### 7.3 Pre-Push Verification Checklist for Implementation Account
- [ ] `node --check` passes on every `.js` file.
- [ ] Automated Node smoke script tests parser + `FlowGraphBuilder` across all 4 starter snippets, an 800-line valid file, an 801-line file, a 50k-char single line, deep nesting (`> 16`), 5 syntax error cases, 6 unsupported Python keyword cases, and XSS strings.
- [ ] Browser verification at Desktop (`1280×800`) and Mobile (`390×844`) in both Arabic (`RTL`) and English (`LTR`), light (`paper`) and dark (`night`) themes, confirming AC-01 through AC-12 and **0 console errors / 0 outbound network requests**.
- [ ] Push only the feature branch (never `main`), verify remote SHA via `git ls-remote origin`, and hand off the compare URL for owner review and physical phone testing.
