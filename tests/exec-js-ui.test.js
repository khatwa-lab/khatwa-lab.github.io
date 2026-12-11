'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const Engine = require('../exec-worker.js');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const VIEW_SRC = fs.readFileSync(path.join(ROOT, 'execution-view.js'), 'utf8');

function createFakeElement(tag, id, attrs) {
  const attributes = new Map(Object.entries(attrs || {}));
  const classes = new Set();
  const listeners = new Map();
  const children = [];
  const el = {
    tagName: String(tag || 'DIV').toUpperCase(),
    id: id || '',
    dataset: {},
    style: {},
    hidden: false,
    open: false,
    value: '',
    placeholder: '',
    scrollTop: 0,
    scrollLeft: 0,
    scrollWidth: 300,
    clientWidth: 300,
    clientHeight: 340,
    scrollHeight: 340,
    selectionStart: 0,
    selectionEnd: 0,
    children,
    _text: '',
    _html: '',
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v == null ? '' : v); },
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v == null ? '' : v); },
    classList: {
      add(...cs) { cs.forEach(c => classes.add(c)); },
      remove(...cs) { cs.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
        else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) {
      attributes.set(k, String(v));
      if (k === 'class') {
        classes.clear();
        String(v).split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
      }
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return attributes.has(k) ? attributes.get(k) : null; },
    removeAttribute(k) { attributes.delete(k); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      const list = listeners.get(ev.type) || [];
      list.forEach(fn => fn(ev));
    },
    appendChild(child) {
      if (child && child._isFragment) {
        children.push(...child.children);
      } else {
        children.push(child);
      }
      return child;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      if (sel === '[data-exec-lang]') return children.filter(c => c.dataset && c.dataset.execLang);
      if (sel === '[data-starter]') return children.filter(c => c.dataset && c.dataset.starter);
      if (sel === '.exec-starter-pill.is-active') return children.filter(c => c.classList && c.classList.contains('is-active'));
      return [];
    },
    focus() {},
    scrollTo() {},
    scrollBy() {},
    getBoundingClientRect() { return { left: 0, width: 100, height: 44 }; },
    close() { this.open = false; },
    showModal() { this.open = true; }
  };
  return el;
}

function mountExecutionView(initialStorage, initialLang) {
  const store = new Map(Object.entries(initialStorage || {}));
  const ids = [
    'executionView', 'navExecPill', 'execEyebrow', 'execTitle', 'execSub',
    'execLangSwitch', 'execLangPython', 'execLangJs',
    'execJsSupport', 'execJsSupportToggle', 'execJsSupportLabel',
    'execJsSupportedTitle', 'execJsSupportedList', 'execJsRejectedTitle', 'execJsRejectedList',
    'execStatsBadge', 'execScopeToggleBtn', 'execStartersLabel', 'execStarterPills',
    'execResetBtn', 'execClearBtn', 'execProgressBar', 'execProgressText', 'execCancelBtn',
    'execCancelNotice', 'execCancelNoticeText', 'execRetryBtn', 'execCoverageBanner',
    'execCovAnalyzedLabel', 'execCovAnalyzedVal', 'execCovExcludedLabel', 'execCovExcludedVal',
    'execChangeScopeBtn', 'execAnalyzeFullBtn', 'execScopeCard', 'execScopeTitle',
    'execScopeReason', 'execScopeFullBtn', 'execScopeCloseBtn', 'execScopeSearch',
    'execScopeCount', 'execScopeList', 'execCustomRangeLabel', 'execCustomFromLabel',
    'execCustomToLabel', 'execCustomStart', 'execCustomEnd', 'execApplyCustomScopeBtn',
    'execDiagCard', 'execDiagBadge', 'execDiagLoc', 'execDiagMsg', 'execDiagHint',
    'execDiagJumpBtn', 'execDiagScopeBtn', 'execMobileTabs', 'execMobCodeTab',
    'execMobCodeLabel', 'execMobChartTab', 'execMobChartLabel', 'execCodePane',
    'execCodeCardTitle', 'execInspectorTitle', 'execActiveLineBadge', 'execEditorCollapseBtn',
    'execEditorWrap', 'execCodeInputLabel', 'execCodeInput', 'execAnalyzeSelection',
    'execSelectionStatus', 'execWritingGuide', 'execWritingLabel', 'execWritingHint',
    'execOutScopePrompt', 'execOutScopeText', 'execOutScopeSwitchBtn', 'execInspector',
    'execInspectorSpacer', 'execInspectorRows', 'execChartPane', 'execChartCardTitle',
    'execGraphMeta', 'execToggleAllFnsBtn', 'execZoomOutBtn', 'execZoomResetBtn',
    'execZoomInBtn', 'execStickyBar', 'execStickyScopePill', 'execStickyLineCode',
    'execStickyShowCodeBtn', 'execChartViewport', 'execPaintStatus', 'execEmptyState',
    'execSvgHost', 'execLegendToggle', 'execLegendStart', 'execLegendProcess',
    'execLegendIo', 'execLegendDecision', 'execLegendLoop'
  ];

  const elements = new Map();
  for (const id of ids) elements.set(id, createFakeElement('div', id));

  const pyBtn = elements.get('execLangPython');
  pyBtn.setAttribute('data-exec-lang', 'python');
  pyBtn.setAttribute('aria-pressed', 'true');
  const jsBtn = elements.get('execLangJs');
  jsBtn.setAttribute('data-exec-lang', 'javascript');
  jsBtn.setAttribute('aria-pressed', 'false');
  elements.get('execLangSwitch').appendChild(pyBtn);
  elements.get('execLangSwitch').appendChild(jsBtn);

  const docListeners = new Map();
  const doc = {
    documentElement: { lang: initialLang || 'ar', dir: (initialLang || 'ar') === 'en' ? 'ltr' : 'rtl' },
    getElementById(id) { return elements.get(id) || null; },
    querySelectorAll() { return []; },
    createDocumentFragment() { return { _isFragment: true, children: [], appendChild(c) { this.children.push(c); return c; } }; },
    createElementNS(_ns, tag) { return createFakeElement(tag, ''); },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      (docListeners.get(ev.type) || []).forEach(fn => fn(ev));
    }
  };

  const rafQueue = [];
  const sandbox = {
    window: null,
    document: doc,
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); }
    },
    performance: { now: () => Date.now() },
    requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame() {},
    setTimeout(fn) { return { fn }; },
    clearTimeout() {},
    addEventListener() {},
    innerWidth: 1280,
    KhatwaExecEngine: Engine
  };
  sandbox.window = sandbox;

  vm.runInNewContext(VIEW_SRC, sandbox, { filename: 'execution-view.js' });

  function flushRaf() {
    while (rafQueue.length) {
      const fn = rafQueue.shift();
      fn();
    }
  }
  flushRaf();

  return { view: sandbox.khatwaExecView, elements, store, doc, flushRaf };
}

test('index.html wires language switcher button group, nav pill, and native JS support disclosure', () => {
  assert.match(HTML, /id="navExecPill"/);
  assert.match(HTML, /id="execLangSwitch"[^>]*role="group"/);
  assert.match(HTML, /id="execLangPython"[^>]*data-exec-lang="python"[^>]*aria-pressed="true"/);
  assert.match(HTML, /id="execLangJs"[^>]*data-exec-lang="javascript"[^>]*aria-pressed="false"/);
  assert.match(HTML, /<details[^>]*id="execJsSupport"[^>]*hidden/);
  assert.match(HTML, /<summary[^>]*id="execJsSupportToggle"/);
});

test('language selection defaults to Python, persists JavaScript in localStorage, and restores on reload', () => {
  const m1 = mountExecutionView({}, 'ar');
  assert.equal(m1.view.getState().language, 'python');
  assert.equal(m1.elements.get('execJsSupport').hidden, true);
  assert.equal(m1.elements.get('execLangPython').getAttribute('aria-pressed'), 'true');
  assert.equal(m1.elements.get('execLangJs').getAttribute('aria-pressed'), 'false');

  m1.view.setLanguage('javascript');
  m1.flushRaf();
  assert.equal(m1.view.getState().language, 'javascript');
  assert.equal(m1.store.get('khatwa-exec-lang'), 'javascript');
  assert.equal(m1.elements.get('execJsSupport').hidden, false);
  assert.equal(m1.elements.get('execLangJs').getAttribute('aria-pressed'), 'true');
  assert.equal(m1.elements.get('execLangPython').getAttribute('aria-pressed'), 'false');

  const m2 = mountExecutionView({ 'khatwa-exec-lang': m1.store.get('khatwa-exec-lang') }, 'en');
  assert.equal(m2.view.getState().language, 'javascript');
  assert.equal(m2.view.getState().starterId, 'variables');
  assert.equal(m2.elements.get('navExecPill').textContent, 'JavaScript');
});

test('switching to JavaScript removes all Python copy in AR and EN and loads all 4 JS starter examples', () => {
  for (const uiLang of ['ar', 'en']) {
    const m = mountExecutionView({}, uiLang);
    m.view.setLanguage('javascript');
    m.flushRaf();

    const textFields = [
      'navExecPill', 'execEyebrow', 'execTitle', 'execSub',
      'execCodeCardTitle', 'execCodeInputLabel', 'execLegendIo',
      'execLegendDecision', 'execLegendLoop', 'execJsSupportLabel',
      'execJsSupportedList', 'execJsRejectedList'
    ];
    for (const id of textFields) {
      const txt = m.elements.get(id).textContent;
      assert.doesNotMatch(txt, /python/i, `Unexpected "Python" in #${id} (${uiLang}): ${txt}`);
    }
    assert.doesNotMatch(m.elements.get('execCodeInput').placeholder, /python/i);
    assert.doesNotMatch(m.elements.get('execStarterPills').getAttribute('aria-label'), /python/i);
    assert.doesNotMatch(m.elements.get('execInspector').getAttribute('aria-label'), /python/i);

    const jsExamples = Engine.LanguageRegistry.get('javascript').examples;
    assert.equal(jsExamples.length, 4);
    for (const ex of jsExamples) {
      m.view.selectStarter(ex.id);
      m.flushRaf();
      const st = m.view.getState();
      assert.equal(st.language, 'javascript');
      assert.equal(st.diagnostic, null, `JS starter ${ex.id} should have no error`);
      assert.ok(st.nodesCount > 0, `JS starter ${ex.id} should render nodes`);
    }
  }
});

test('switching back and forth between Python and JavaScript leaves no stale diagnostics or chart state', () => {
  const m = mountExecutionView({}, 'ar');
  m.view.setLanguage('javascript');
  m.flushRaf();
  m.view.setCode('const f = () => 1;');
  m.flushRaf();
  assert.equal(m.view.getState().diagnostic.category, 'unsupported');
  assert.equal(m.elements.get('execDiagCard').hidden, false);

  m.view.setLanguage('python');
  m.flushRaf();
  assert.equal(m.view.getState().language, 'python');
  assert.equal(m.view.getState().diagnostic, null);
  assert.equal(m.elements.get('execDiagCard').hidden, true);
  assert.equal(m.elements.get('execJsSupport').hidden, true);
  assert.equal(m.view.getState().starterId, 'vars-io');
  assert.ok(m.view.getState().nodesCount > 0);
});

test('JavaScript rejections (arrow, class, try, switch) surface verbatim engine messages and line numbers in AR and EN', () => {
  const cases = [
    ['arrow', 'let a = 1;\nconst f = () => a;', 2],
    ['class', 'let a = 1;\nclass Box {}', 2],
    ['try', 'let a = 1;\ntry {\n  a = 2;\n} catch (e) {}', 2],
    ['switch', 'let a = 1;\nswitch (a) {\n  case 1: break;\n}', 2]
  ];

  for (const [label, code, expectedLine] of cases) {
    const m = mountExecutionView({ 'khatwa-exec-lang': 'javascript' }, 'ar');
    m.view.setCode(code);
    m.flushRaf();
    const st = m.view.getState();
    assert.equal(st.diagnostic.category, 'unsupported', `${label} must be unsupported`);
    assert.equal(st.diagnostic.line, expectedLine, `${label} line mismatch`);
    assert.equal(m.elements.get('execDiagMsg').textContent, st.diagnostic.messageAr);
    assert.match(m.elements.get('execDiagLoc').textContent, new RegExp(String(expectedLine)));

    m.doc.documentElement.lang = 'en';
    m.doc.documentElement.dir = 'ltr';
    m.doc.dispatchEvent({ type: 'khatwa:ui-change' });
    assert.equal(m.elements.get('execDiagMsg').textContent, st.diagnostic.messageEn);
    assert.match(m.elements.get('execDiagLoc').textContent, new RegExp(`Line ${expectedLine}`));
  }
});

test('highlightCodeLine highlights JavaScript tokens and escapes HTML/XSS payloads safely', () => {
  const m = mountExecutionView({}, 'en');
  const jsHtml = m.view.highlightCodeLine('const ok = true; // <img onerror=alert(1)>', 'javascript');
  assert.match(jsHtml, /<span class="kw">const<\/span>/);
  assert.match(jsHtml, /<span class="bool">true<\/span>/);
  assert.match(jsHtml, /<span class="exec-tok-comment">\/\/ &lt;img onerror=alert\(1\)&gt;<\/span>/);
  assert.doesNotMatch(jsHtml, /<img/);

  const tplHtml = m.view.highlightCodeLine('console.log(`score=${42}`);', 'javascript');
  assert.match(tplHtml, /<span class="fn">console<\/span>/);
  assert.match(tplHtml, /<span class="fn">log<\/span>/);
  assert.match(tplHtml, /<span class="str">`score=\$\{42\}`<\/span>/);

  const pyHtml = m.view.highlightCodeLine('print("<b>hi</b>") # note', 'python');
  assert.match(pyHtml, /<span class="fn">print<\/span>/);
  assert.match(pyHtml, /&lt;b&gt;hi&lt;\/b&gt;/);
  assert.doesNotMatch(pyHtml, /<b>/);
});
