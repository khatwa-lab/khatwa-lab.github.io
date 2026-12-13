/* خُطوة — واجهة «مسار التنفيذ» التفاعلية (Python وJavaScript · تحليل ساكن محلي 100%، عامل خلفي قابل للإلغاء، ورسم تدريجي متزامن مع الأسطر) */
(function () {
  'use strict';

  const Engine = window.KhatwaExecEngine;
  if (!Engine) return;

  const { BUDGETS, LanguageRegistry, utf8ByteLength, scanOutline, snapCustomRange } = Engine;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const isEn = () => root.lang === 'en';
  const tr = (ar, en) => (isEn() ? en : ar);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ROW_H = 26;
  const LANG_STORAGE_KEY = 'khatwa-exec-lang';

  function getSupportedLangIds() {
    if (LanguageRegistry && typeof LanguageRegistry.list === 'function') {
      return LanguageRegistry.list().map(a => a.id);
    }
    return ['python'];
  }

  function normalizeLang(langId) {
    const allowed = getSupportedLangIds();
    return allowed.includes(langId) ? langId : 'python';
  }

  function loadSavedLang() {
    try {
      return normalizeLang(localStorage.getItem(LANG_STORAGE_KEY) || 'python');
    } catch (e) {
      return 'python';
    }
  }

  function saveLang(langId) {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, normalizeLang(langId));
    } catch (e) {
      /* private mode */
    }
  }

  function getAdapter(langId) {
    const id = normalizeLang(langId || state.language);
    return (LanguageRegistry && LanguageRegistry.get(id)) || Engine.pythonAdapter;
  }

  function getExamples(langId) {
    const adapter = getAdapter(langId);
    return (adapter && Array.isArray(adapter.examples) && adapter.examples.length)
      ? adapter.examples
      : (Engine.STARTER_EXAMPLES || []);
  }

  function getLangLabel(langId) {
    const adapter = getAdapter(langId);
    if (adapter && adapter.label) {
      return isEn() ? (adapter.label.en || adapter.id) : (adapter.label.ar || adapter.id);
    }
    return (langId || state.language) === 'javascript' ? 'JavaScript' : 'Python';
  }

  function getOutlineForCurrentLanguage(sourceText) {
    const adapter = getAdapter(state.language);
    if (state.language === 'python') {
      return (adapter && typeof adapter.scanOutline === 'function')
        ? adapter.scanOutline(sourceText)
        : scanOutline(sourceText);
    }
    try {
      if (adapter && typeof adapter.scanOutline === 'function') {
        return adapter.scanOutline(sourceText);
      }
    } catch (e) {
      /* Acorn loads inside the worker on demand; use lightweight fallback outline if needed on main thread */
    }
    const lines = String(sourceText || '').replace(/\r\n?/g, '\n').split('\n');
    const totalLines = lines.length;
    const units = [];
    let braceDepth = 0;
    let currentFn = null;
    for (let i = 0; i < totalLines; i++) {
      const lineNo = i + 1;
      const line = lines[i];
      const trimmed = line.trim();
      if (braceDepth === 0 && !currentFn) {
        const m = trimmed.match(/^function\s+([A-Za-z_$][\w$]*)\s*\(/);
        if (m) {
          currentFn = {
            id: `js-fn-${m[1]}-${lineNo}`,
            kind: 'function',
            name: m[1],
            signature: `function ${m[1]}`,
            labelAr: `الدالة ${m[1]}`,
            labelEn: `Function ${m[1]}`,
            startLine: lineNo,
            endLine: lineNo,
            codeLines: 1,
            lineCount: 1
          };
        }
      }
      for (let j = 0; j < line.length; j++) {
        if (line[j] === '{') braceDepth++;
        else if (line[j] === '}') braceDepth = Math.max(0, braceDepth - 1);
      }
      if (currentFn) {
        currentFn.endLine = lineNo;
        currentFn.codeLines = lineNo - currentFn.startLine + 1;
        currentFn.lineCount = currentFn.codeLines;
        if (braceDepth === 0 && line.includes('}')) {
          units.push(currentFn);
          currentFn = null;
        }
      }
    }
    if (currentFn) units.push(currentFn);
    if (!units.length && totalLines > 0) {
      units.push({
        id: 'js-top-1',
        kind: 'region',
        name: 'JavaScript',
        signature: 'Top-level (1)',
        labelAr: `تعليمات المستوى الأعلى (الأسطر 1–${totalLines})`,
        labelEn: `Top-level statements (lines 1–${totalLines})`,
        startLine: 1,
        endLine: totalLines,
        codeLines: totalLines,
        lineCount: totalLines
      });
    }
    const functionsCount = units.filter(u => u.kind === 'function').length;
    return { totalLines, units, functionsCount, regionsCount: units.length - functionsCount, firstLongLine: null };
  }

  const initialLang = loadSavedLang();
  const initialAdapter = (LanguageRegistry && LanguageRegistry.get(initialLang)) || Engine.pythonAdapter;
  const initialExamples = (initialAdapter && initialAdapter.examples && initialAdapter.examples.length)
    ? initialAdapter.examples
    : (Engine.STARTER_EXAMPLES || []);
  const initialExample = initialExamples[0] || { id: '', code: '' };

  /* ---------- حالة العرض في الذاكرة فقط (لا يُحفظ كود المتعلّم في localStorage أو الشبكة أبداً) ---------- */
  const state = {
    language: initialLang,
    starterId: initialExample.id,
    sourceText: initialExample.code,
    lines: initialExample.code.split('\n'),
    bytes: utf8ByteLength(initialExample.code),
    activeScope: null,          // null | { id, kind, name, labelAr, labelEn, startLine, endLine }
    fullFitsBudget: true,
    outline: null,
    coverage: null,
    graph: null,
    diagnostic: null,
    needsScopeReason: null,
    scopeCardOpen: false,
    scopeFilter: '',
    collapsedContainers: new Set(),
    selectedNodeId: null,
    highlightStart: null,
    highlightEnd: null,
    errorLine: null,
    outOfScopeCandidate: null,
    mobileTab: 'chart',         // 'code' | 'chart'
    mobileCodeMode: 'inspect',  // 'inspect' | 'edit' (<= 600px)
    editorCompact: false,
    zoom: 1,
    zoomMode: 'auto',           // 'auto' | 'manual'
    jobSeq: 0,
    inFlightJobId: null,
    isAnalyzing: false,
    cancelledNotice: false,
    watchdogMs: BUDGETS.WATCHDOG_MS,
    paintGen: 0,
    paintRafId: null
  };

  let workerInstance = null;
  let workerBlobUrl = null;
  let workerMode = 'uninitialized'; // 'url' | 'blob' | 'coop'
  let softProgressTimer = null;
  let watchdogTimer = null;
  let debounceTimer = null;
  let coopRafId = null;

  const nodeDomMap = new Map();
  const edgeDomMap = new Map();
  const lineToNodeMap = new Map();

  const isNarrowCodeMobile = () => window.innerWidth <= 600;
  const isMobileChart = () => window.innerWidth <= 640;

  function centerPillInRail(rail, pill) {
    if (!rail || !pill || rail.scrollWidth <= rail.clientWidth + 2) return;
    const rRect = rail.getBoundingClientRect();
    const pRect = pill.getBoundingClientRect();
    if (!rRect.width || !pRect.width) return;
    const delta = (pRect.left + pRect.width / 2) - (rRect.left + rRect.width / 2);
    if (Math.abs(delta) > 4) {
      rail.scrollBy({ left: delta, behavior: 'auto' });
    }
  }

  function renderEditorToggleText() {
    const btn = $('execEditorCollapseBtn');
    const pane = $('execCodePane');
    if (!btn) return;
    if (pane) pane.setAttribute('data-mobile-code-mode', state.mobileCodeMode);
    if (isNarrowCodeMobile()) {
      const editing = state.mobileCodeMode === 'edit';
      btn.textContent = editing
        ? tr('مفتّش الأسطر ☰', 'Line inspector ☰')
        : tr('تحرير الكود ✎', 'Edit code ✎');
      btn.setAttribute('aria-expanded', String(editing));
    } else {
      btn.textContent = state.editorCompact
        ? tr('توسيع المحرّر', 'Expand editor')
        : tr('تصغير المحرّر', 'Compact editor');
      btn.setAttribute('aria-expanded', String(!state.editorCompact));
    }
  }

  function setMobileCodeMode(mode) {
    state.mobileCodeMode = mode === 'edit' ? 'edit' : 'inspect';
    renderEditorToggleText();
    if (state.mobileCodeMode === 'inspect') {
      requestAnimationFrame(() => renderInspectorWindow());
    }
  }

  /* ---------- تنسيق الأرقام والنطاقات بالعربية والإنجليزية ---------- */
  function fmtNum(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function fmtRangeList(ranges) {
    if (!ranges || !ranges.length) return '';
    const parts = ranges.map(r => (r.startLine === r.endLine ? fmtNum(r.startLine) : `${fmtNum(r.startLine)}–${fmtNum(r.endLine)}`));
    if (parts.length === 1) return parts[0];
    const joiner = tr(' و ', ' and ');
    if (parts.length === 2) return parts[0] + joiner + parts[1];
    return parts.slice(0, -1).join(tr('، ', ', ')) + joiner + parts[parts.length - 1];
  }

  function fmtBytesKb(bytes) {
    if (bytes === 0) return '0 KB';
    const kb = bytes / 1024;
    return (kb < 10 ? kb.toFixed(1) : Math.round(kb).toString()) + ' KB';
  }

  /* ---------- تلوين خفيف وآمن لسطر الكود (Python / JavaScript) في مفتّش الأسطر الافتراضي ---------- */
  const PY_KW = new Set([
    'def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'and', 'or', 'not',
    'is', 'pass', 'break', 'continue', 'True', 'False', 'None', 'class', 'import',
    'from', 'try', 'except', 'finally', 'raise', 'with', 'async', 'await', 'lambda', 'yield'
  ]);
  const PY_BUILTIN = new Set(['print', 'input', 'range', 'len', 'int', 'float', 'str', 'list', 'dict', 'set', 'sum', 'min', 'max', 'abs', 'enumerate']);

  const JS_KW = new Set([
    'let', 'const', 'var', 'function', 'return', 'if', 'else', 'for', 'of', 'in',
    'while', 'do', 'break', 'continue', 'switch', 'case', 'default', 'try', 'catch',
    'finally', 'throw', 'new', 'typeof', 'void', 'delete', 'class', 'extends', 'super',
    'this', 'import', 'export', 'from', 'as', 'async', 'await', 'yield', 'with',
    'debugger', 'instanceof'
  ]);
  const JS_BOOL = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);
  const JS_BUILTIN = new Set(['console', 'log', 'Map', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'Set']);

  function highlightJavaScriptLine(rawLine) {
    let out = '';
    let i = 0;
    const n = rawLine.length;
    while (i < n) {
      const ch = rawLine[i];
      if (ch === '/' && rawLine[i + 1] === '/') {
        out += `<span class="exec-tok-comment">${esc(rawLine.slice(i))}</span>`;
        break;
      }
      if (ch === '/' && rawLine[i + 1] === '*') {
        const endIdx = rawLine.indexOf('*/', i + 2);
        const j = endIdx === -1 ? n : endIdx + 2;
        out += `<span class="exec-tok-comment">${esc(rawLine.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        let j = i + 1;
        while (j < n) {
          if (rawLine[j] === '\\') { j += 2; continue; }
          if (rawLine[j] === ch) { j++; break; }
          j++;
        }
        out += `<span class="str">${esc(rawLine.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code >= 48 && code <= 57) {
        let j = i + 1;
        if (ch === '0' && (rawLine[j] === 'x' || rawLine[j] === 'X' || rawLine[j] === 'b' || rawLine[j] === 'B' || rawLine[j] === 'o' || rawLine[j] === 'O')) {
          j++;
          while (j < n && /[0-9a-fA-F_]/.test(rawLine[j])) j++;
        } else {
          while (j < n && /[0-9._]/.test(rawLine[j])) j++;
          if (j < n && (rawLine[j] === 'e' || rawLine[j] === 'E')) {
            j++;
            if (j < n && (rawLine[j] === '+' || rawLine[j] === '-')) j++;
            while (j < n && /[0-9_]/.test(rawLine[j])) j++;
          }
        }
        out += `<span class="num">${esc(rawLine.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code === 36 || code >= 0x80) {
        let j = i + 1;
        while (j < n) {
          const c2 = rawLine.charCodeAt(j);
          if ((c2 >= 65 && c2 <= 90) || (c2 >= 97 && c2 <= 122) || (c2 >= 48 && c2 <= 57) || c2 === 95 || c2 === 36 || c2 >= 0x80) j++;
          else break;
        }
        const word = rawLine.slice(i, j);
        if (JS_BOOL.has(word)) {
          out += `<span class="bool">${esc(word)}</span>`;
        } else if (JS_KW.has(word)) {
          out += `<span class="kw">${esc(word)}</span>`;
        } else if (JS_BUILTIN.has(word)) {
          out += `<span class="fn">${esc(word)}</span>`;
        } else {
          out += esc(word);
        }
        i = j;
        continue;
      }
      out += esc(ch);
      i++;
    }
    return out;
  }

  function highlightPythonTokens(rawLine) {
    let out = '';
    let i = 0;
    const n = rawLine.length;
    while (i < n) {
      const ch = rawLine[i];
      if (ch === '#') {
        out += `<span class="exec-tok-comment">${esc(rawLine.slice(i))}</span>`;
        break;
      }
      if (ch === '"' || ch === "'") {
        const q = rawLine.slice(i, i + 3) === ch.repeat(3) ? ch.repeat(3) : ch;
        let j = i + q.length;
        while (j < n) {
          if (rawLine[j] === '\\') { j += 2; continue; }
          if (rawLine.slice(j, j + q.length) === q) { j += q.length; break; }
          j++;
        }
        out += `<span class="str">${esc(rawLine.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code >= 48 && code <= 57) {
        let j = i + 1;
        while (j < n && /[0-9._xXoObBa-fA-FeE+-]/.test(rawLine[j])) j++;
        out += `<span class="num">${esc(rawLine.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code >= 0x80) {
        let j = i + 1;
        while (j < n) {
          const c2 = rawLine.charCodeAt(j);
          if ((c2 >= 65 && c2 <= 90) || (c2 >= 97 && c2 <= 122) || (c2 >= 48 && c2 <= 57) || c2 === 95 || c2 >= 0x80) j++;
          else break;
        }
        const word = rawLine.slice(i, j);
        if (word === 'True' || word === 'False' || word === 'None') {
          out += `<span class="bool">${esc(word)}</span>`;
        } else if (PY_KW.has(word)) {
          out += `<span class="kw">${esc(word)}</span>`;
        } else if (PY_BUILTIN.has(word)) {
          out += `<span class="fn">${esc(word)}</span>`;
        } else {
          out += esc(word);
        }
        i = j;
        continue;
      }
      out += esc(ch);
      i++;
    }
    return out;
  }

  function highlightCodeLine(rawLine, language) {
    if (!rawLine) return '';
    if (rawLine.length > 260) {
      return esc(rawLine.slice(0, 260)) +
        `<span class="op" title="${esc(tr('السطر الكامل بالمحرّر', 'Full line in editor'))}">…</span>`;
    }
    const lang = language || state.language;
    return lang === 'javascript' ? highlightJavaScriptLine(rawLine) : highlightPythonTokens(rawLine);
  }

  /* ---------- إدارة Web Worker مع بديل Blob والتنفيذ المتعاون لبروتوكول file:// ---------- */
  function attachWorkerHandlers(w) {
    w.onmessage = function (ev) {
      const msg = ev && ev.data ? ev.data : {};
      if (msg.jobId !== state.inFlightJobId) return;
      clearJobTimers();
      state.inFlightJobId = null;
      state.isAnalyzing = false;
      hideProgressUI();
      if (!msg.ok) {
        handleAnalysisResult({
          status: 'error',
          diagnostic: {
            category: 'syntax',
            code: 'INTERNAL_ERROR',
            line: 1,
            col: 1,
            messageAr: 'تعذّر إكمال التحليل الساكن لهذا المدخل.',
            messageEn: 'Could not complete static analysis for this input.',
            hintAr: String(msg.error || ''),
            hintEn: String(msg.error || '')
          }
        });
        return;
      }
      handleAnalysisResult(msg.result);
    };

    w.onerror = function (errEv) {
      if (errEv && typeof errEv.preventDefault === 'function') errEv.preventDefault();
      if (workerMode === 'url') {
        terminateWorker();
        workerMode = 'blob-needed';
        if (state.inFlightJobId !== null && state.pendingPayload) {
          dispatchToEngine(state.pendingPayload);
        }
        return;
      }
      clearJobTimers();
      state.inFlightJobId = null;
      state.isAnalyzing = false;
      hideProgressUI();
    };
  }

  function ensureWorker() {
    if (workerInstance) return workerInstance;
    if (typeof Worker === 'function' && workerMode !== 'coop') {
      if (workerMode !== 'blob-needed') {
        try {
          const w = new Worker('exec-worker.js');
          workerMode = 'url';
          workerInstance = w;
          attachWorkerHandlers(w);
          return workerInstance;
        } catch (e) {
          workerMode = 'blob-needed';
        }
      }
      if (Engine._factory && typeof Blob === 'function' && typeof URL !== 'undefined' && URL.createObjectURL) {
        try {
          if (!workerBlobUrl) {
            const src = `'use strict';(${Engine._factory.toString()})(self);`;
            workerBlobUrl = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
          }
          const bw = new Worker(workerBlobUrl);
          workerMode = 'blob';
          workerInstance = bw;
          attachWorkerHandlers(bw);
          return workerInstance;
        } catch (e2) {
          workerMode = 'coop';
        }
      }
    }
    workerMode = 'coop';
    return null;
  }

  function terminateWorker() {
    if (workerInstance) {
      try { workerInstance.terminate(); } catch (e) { /* ignore */ }
      workerInstance = null;
    }
    if (coopRafId !== null) {
      cancelAnimationFrame(coopRafId);
      coopRafId = null;
    }
  }

  function clearJobTimers() {
    if (softProgressTimer) { clearTimeout(softProgressTimer); softProgressTimer = null; }
    if (watchdogTimer) { clearTimeout(watchdogTimer); watchdogTimer = null; }
  }

  function cancelProgressivePaint() {
    state.paintGen++;
    if (state.paintRafId !== null) {
      cancelAnimationFrame(state.paintRafId);
      state.paintRafId = null;
    }
    const ps = $('execPaintStatus');
    if (ps) ps.hidden = true;
  }

  function showProgressUI() {
    const bar = $('execProgressBar');
    if (!bar) return;
    bar.hidden = false;
    const langLabel = getLangLabel();
    $('execProgressText').textContent = tr(
      `جارٍ التحليل الساكن لـ ${langLabel} خارج خيط الواجهة...`,
      `Running static ${langLabel} analysis off the UI thread...`
    );
    $('execCancelBtn').textContent = tr('إلغاء', 'Cancel');
  }

  function hideProgressUI() {
    const bar = $('execProgressBar');
    if (bar) bar.hidden = true;
  }

  function cancelCurrentJob(showNotice) {
    const wasRunning = state.isAnalyzing || state.inFlightJobId !== null;
    state.jobSeq++;
    state.inFlightJobId = null;
    state.isAnalyzing = false;
    state.pendingPayload = null;
    clearJobTimers();
    terminateWorker();
    cancelProgressivePaint();
    hideProgressUI();
    if (wasRunning && showNotice) {
      state.cancelledNotice = true;
      renderCancelBanner();
    }
  }

  function dispatchToEngine(payload) {
    const w = ensureWorker();
    if (w) {
      try {
        w.postMessage(payload);
        return;
      } catch (e) {
        terminateWorker();
        workerMode = 'coop';
      }
    }
    // البديل المتعاون لبروتوكول file:// المقيّد
    coopRafId = requestAnimationFrame(() => {
      coopRafId = null;
      if (payload.jobId !== state.inFlightJobId) return;
      const t0 = performance.now();
      const result = Engine.analyzeJob(payload);
      if (payload.simulateDelayMs && payload.simulateDelayMs > state.watchdogMs) {
        // دع مؤقت الحماية يلتقط المحاكاة في وضع البديل أيضاً
        return;
      }
      if (payload.jobId !== state.inFlightJobId) return;
      clearJobTimers();
      state.inFlightJobId = null;
      state.isAnalyzing = false;
      hideProgressUI();
      if (performance.now() - t0 >= 0) {
        handleAnalysisResult(result);
      }
    });
  }

  function runAnalysisJob(opts) {
    const options = opts || {};
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
    state.cancelledNotice = false;
    renderCancelBanner();

    if (state.inFlightJobId !== null) {
      terminateWorker();
      clearJobTimers();
    }
    cancelProgressivePaint();

    const source = state.sourceText;
    const norm = source.replace(/\r\n?/g, '\n');
    state.lines = norm.split('\n');
    state.bytes = utf8ByteLength(source);
    renderStatsBadge();

    /* فحص سقف الحجم بالبايت على الخيط الرئيسي قبل نسخ النص إلى العامل */
    const selected = options.selection;
    const jobSource = selected ? selected.source : source;
    const jobBytes = selected ? utf8ByteLength(jobSource) : state.bytes;
    if (jobBytes > BUDGETS.MAX_INPUT_BYTES) {
      state.inFlightJobId = null;
      state.isAnalyzing = false;
      hideProgressUI();
      const actualKb = (jobBytes / 1024).toFixed(1);
      const maxKb = Math.round(BUDGETS.MAX_INPUT_BYTES / 1024);
      state.graph = null;
      state.coverage = null;
      state.outline = null;
      lineToNodeMap.clear();
      state.needsScopeReason = null;
      state.scopeCardOpen = false;
      state.errorLine = 1;
      state.diagnostic = {
        category: 'budget',
        code: 'MAX_INPUT_BYTES',
        line: 1,
        col: 1,
        measured: jobBytes,
        limit: BUDGETS.MAX_INPUT_BYTES,
        messageAr: `حجم الكود الملصق (${actualKb} KB) يتجاوز ميزانية الإدخال الآمنة (${maxKb} KB).`,
        messageEn: `Pasted input size (${actualKb} KB) exceeds the safe intake budget (${maxKb} KB).`,
        hintAr: 'النص الكامل باقٍ بالمحرّر. ظلّل دالة كاملة أو أسطرًا أصغر واضغط «حلّل التحديد».',
        hintEn: 'The editor keeps all your text. Select a complete function or a smaller group of lines and choose “Analyze selection”.'
      };
      renderAllStatusAndViews();
      return;
    }

    const jobId = ++state.jobSeq;
    state.inFlightJobId = jobId;
    state.isAnalyzing = true;

    if (options.showProgressImmediate) {
      showProgressUI();
    } else {
      softProgressTimer = setTimeout(() => {
        if (state.inFlightJobId === jobId) showProgressUI();
      }, BUDGETS.SOFT_PROGRESS_MS);
    }

    watchdogTimer = setTimeout(() => {
      if (state.inFlightJobId !== jobId) return;
      terminateWorker();
      state.inFlightJobId = null;
      state.isAnalyzing = false;
      state.pendingPayload = null;
      clearJobTimers();
      hideProgressUI();

      const quickOutline = state.bytes <= BUDGETS.MAX_INPUT_BYTES ? getOutlineForCurrentLanguage(state.sourceText) : null;
      state.outline = quickOutline;
      state.graph = null;
      state.errorLine = null;
      state.diagnostic = {
        category: 'budget',
        code: 'WATCHDOG_TIMEOUT',
        line: state.activeScope ? state.activeScope.startLine : 1,
        col: 1,
        measured: state.watchdogMs,
        limit: state.watchdogMs,
        messageAr: `تجاوز التحليل مهلة الاستجابة الآمنة (${fmtNum(state.watchdogMs)} مللي ثانية) فتم إيقاف العامل لحماية سلاسة الواجهة.`,
        messageEn: `Analysis exceeded the ${fmtNum(state.watchdogMs)} ms responsiveness budget; the worker was terminated cleanly to keep the UI responsive.`,
        hintAr: quickOutline && quickOutline.units.length > 1
          ? 'اختر دالة واحدة أو منطقة أصغر من محدّد النطاق أدناه لتحليلها فوراً.'
          : 'جرّب تقليص حجم الكتلة المختارة أو تبسيط التداخل العميق.',
        hintEn: quickOutline && quickOutline.units.length > 1
          ? 'Select a single function or smaller top-level region below to visualize right away.'
          : 'Try selecting a smaller region or simplifying deeply nested blocks.'
      };
      if (quickOutline && quickOutline.units.length > 1) {
        state.scopeCardOpen = true;
        state.needsScopeReason = {
          code: 'WATCHDOG_TIMEOUT',
          messageAr: state.diagnostic.messageAr,
          messageEn: state.diagnostic.messageEn
        };
      }
      renderAllStatusAndViews();
    }, state.watchdogMs);

    const payload = {
      jobId,
      language: state.language,
      mode: 'analyze',
      source: jobSource,
      scope: selected ? null : state.activeScope,
      selection: selected ? { startLine: selected.startLine, totalLines: state.lines.length } : null,
      simulateDelayMs: options.simulateDelayMs || 0
    };
    state.pendingPayload = payload;
    dispatchToEngine(payload);
  }

  /* ---------- معالجة نتيجة التحليل وتحديث الحالة ---------- */
  function handleAnalysisResult(res) {
    if (!res) return;
    if (res.outline) state.outline = res.outline;
    if (res.coverage) state.coverage = res.coverage;

    if (res.status === 'empty') {
      state.graph = null;
      state.diagnostic = null;
      state.needsScopeReason = null;
      state.scopeCardOpen = false;
      state.selectedNodeId = null;
      state.highlightStart = null;
      state.highlightEnd = null;
      state.errorLine = null;
      lineToNodeMap.clear();
      renderAllStatusAndViews({ isEmpty: true });
      return;
    }

    if (res.status === 'needs_scope') {
      state.fullFitsBudget = false;
      state.graph = null;
      state.diagnostic = null;
      state.errorLine = null;
      state.selectedNodeId = null;
      state.highlightStart = null;
      state.highlightEnd = null;
      state.needsScopeReason = res.reason;
      state.scopeCardOpen = true;
      state.coverage = {
        totalLines: res.totalLines || state.lines.length,
        isScoped: false,
        analyzedLines: 0,
        excludedLines: res.totalLines || state.lines.length,
        analyzedRanges: [],
        excludedRanges: [{ startLine: 1, endLine: res.totalLines || state.lines.length }]
      };
      lineToNodeMap.clear();
      renderAllStatusAndViews();
      return;
    }

    if (res.status === 'error') {
      state.graph = null;
      state.needsScopeReason = null;
      state.diagnostic = res.diagnostic;
      state.errorLine = res.diagnostic ? res.diagnostic.line : 1;
      state.selectedNodeId = null;
      state.highlightStart = state.errorLine;
      state.highlightEnd = state.errorLine;
      lineToNodeMap.clear();
      renderAllStatusAndViews();
      if (state.errorLine) {
        scrollToSourceLine(state.errorLine, state.errorLine, { syncEditor: false });
      }
      return;
    }

    if (res.status === 'ok') {
      if (!state.activeScope) state.fullFitsBudget = true;
      state.diagnostic = null;
      state.errorLine = null;
      state.needsScopeReason = null;
      state.scopeCardOpen = false;
      state.graph = res.graph;
      state.outOfScopeCandidate = null;

      buildLineToNodeIndex(res.graph);

      // الحفاظ على العقدة المحددة أو اختيار أول عقدة عملية واضحة تلقائياً
      const existing = state.selectedNodeId && res.graph.nodes.find(n => n.id === state.selectedNodeId);
      const defaultNode = existing ||
        res.graph.nodes.find(n => n.kind !== 'start' && n.kind !== 'end') ||
        res.graph.nodes[0] ||
        null;

      if (defaultNode) {
        state.selectedNodeId = defaultNode.id;
        state.highlightStart = defaultNode.loc.startLine;
        state.highlightEnd = defaultNode.loc.endLine;
      } else {
        state.selectedNodeId = null;
        state.highlightStart = null;
        state.highlightEnd = null;
      }

      renderAllStatusAndViews();
    }
  }

  function buildLineToNodeIndex(graph) {
    lineToNodeMap.clear();
    if (!graph || !graph.nodes) return;
    const priority = {
      decision: 1,
      loop: 1,
      io: 2,
      process: 2,
      return: 2,
      jump: 2,
      func_start: 3,
      start: 4,
      func_end: 5,
      end: 5
    };
    for (const node of graph.nodes) {
      const span = node.loc.endLine - node.loc.startLine;
      const prio = priority[node.kind] || 4;
      for (let ln = node.loc.startLine; ln <= node.loc.endLine; ln++) {
        const prev = lineToNodeMap.get(ln);
        if (!prev) {
          lineToNodeMap.set(ln, { node, span, prio });
        } else if (prio < prev.prio || (prio === prev.prio && span <= prev.span)) {
          lineToNodeMap.set(ln, { node, span, prio });
        }
      }
    }
  }

  function isLineAnalyzed(lineNo) {
    if (!state.coverage) return true;
    if (!state.coverage.analyzedRanges || !state.coverage.analyzedRanges.length) return false;
    for (const r of state.coverage.analyzedRanges) {
      if (lineNo >= r.startLine && lineNo <= r.endLine) return true;
    }
    return false;
  }

  /* ---------- تحديث مبدّل اللغة وقسم «ما يدعمه تحليل JavaScript» ---------- */
  function renderLangSwitch() {
    const group = $('execLangSwitch');
    if (group) {
      group.setAttribute('aria-label', tr('لغة التحليل', 'Analysis language'));
      group.querySelectorAll('[data-exec-lang]').forEach(btn => {
        const active = btn.dataset.execLang === state.language;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    const navPill = $('navExecPill');
    if (navPill) {
      navPill.textContent = getLangLabel();
    }
  }

  function renderJsSupport() {
    const box = $('execJsSupport');
    if (!box) return;
    const isJs = state.language === 'javascript';
    box.hidden = !isJs && state.language !== 'cpp';
    if (state.language === 'cpp') {
      $('execJsSupportLabel').textContent = tr('ما يدعمه تحليل C++', 'What C++ analysis supports');
      $('execJsSupportedTitle').textContent = tr('المدعوم', 'Supported');
      $('execJsSupportedList').textContent = tr('دوال بسيطة، متغيرات، if / else، حلقات for وwhile، وcin وcout.', 'Simple functions, variables, if / else, for and while, and cin/cout.');
      $('execJsRejectedTitle').textContent = tr('حدود المعاينة', 'Preview limits');
      $('execJsRejectedList').textContent = tr('لا يشغّل C++ ولا يترجمه أو يفحص الأنواع. القوالب والأصناف ومعظم التوجيهات خارج النطاق.', 'No C++ execution, compilation, or type checking. Templates, classes, and most directives are out of scope.');
      return;
    }
    if (!isJs) return;

    $('execJsSupportLabel').textContent = tr(
      'ما يدعمه تحليل JavaScript',
      'What JavaScript analysis supports'
    );
    $('execJsSupportedTitle').textContent = tr('المدعوم', 'Supported');
    $('execJsSupportedList').textContent = tr(
      'let وconst، الحساب والمقارنات والمنطق، if / else if / else، حلقات for وfor...of وwhile مع break وcontinue، دوال function في المستوى الأعلى مع return، المصفوفات والكائنات البسيطة وnew Map() (set/get/has/delete)، النصوص والقوالب النصية، وconsole.log().',
      'let and const, arithmetic/comparisons/logic, if / else if / else, for, for...of, and while loops with break/continue, top-level function + return, simple arrays/objects and new Map() (set/get/has/delete), strings/templates, and console.log().'
    );
    $('execJsRejectedTitle').textContent = tr(
      'غير المدعوم (يُرفض برسالة واضحة ورقم السطر)',
      'Not supported (rejected with a clear message and line number)'
    );
    $('execJsRejectedList').textContent = tr(
      'الدوال السهمية (=>)، class، try / catch، switch، var، async / await، import / export، this، التفكيك، التعابير النمطية، الدوال المتداخلة، ومعظم دوال الكائنات الأخرى.',
      'Arrow functions (=>), class, try / catch, switch, var, async / await, import / export, this, destructuring, regular expressions, nested functions, and most other object methods.'
    );
  }

  /* ---------- تحديث عناصر الواجهة الثنائية اللغة (AR / EN) ---------- */
  function renderChromeText() {
    if (!$('executionView')) return;

    const isJs = state.language === 'javascript';
    const langLabel = getLangLabel();
    const examples = getExamples();

    renderLangSwitch();
    renderJsSupport();

    if ($('execBadgeShort')) {
      $('execBadgeShort').textContent = tr('تحليل محلي', 'Local analysis');
    }
    $('execEyebrow').textContent = tr(
      `تحليل ساكن محلي 100% · ${langLabel} · لا يُنفَّذ الكود ولا يُرسل لأي خادم`,
      `100% local static analysis · ${langLabel} · Never executes or transmits code`
    );
    $('execTitle').textContent = tr(
      `مسار التنفيذ التفاعلي (${langLabel})`,
      `${langLabel} Execution View`
    );
    if ($('execSub')) {
      $('execSub').textContent = '';
      $('execSub').hidden = true;
    }

    $('execStartersLabel').textContent = tr('أمثلة تمهيدية للمبتدئين:', 'Starter examples:');
    $('execStarterPills').setAttribute('aria-label', tr(`أمثلة ${langLabel} التمهيدية`, `${langLabel} starter examples`));
    $('execStarterPills').innerHTML = examples.map(ex => {
      const active = state.starterId === ex.id;
      const title = isEn() ? ex.title.en : ex.title.ar;
      return `<button type="button" class="flow-pill exec-starter-pill${active ? ' is-active' : ''}" data-starter="${esc(ex.id)}" aria-pressed="${active}">
        <span class="flow-pill-num" dir="ltr">${esc(ex.num)}</span>
        <span>${esc(title)}</span>
      </button>`;
    }).join('');
    requestAnimationFrame(() => {
      const bar = $('execStarterPills');
      if (bar) centerPillInRail(bar, bar.querySelector('.exec-starter-pill.is-active'));
    });

    $('execResetBtn').textContent = tr('إعادة المثال', 'Reset example');
    $('execClearBtn').textContent = tr('مسح', 'Clear');
    renderStatsBadge();
    renderScopeToggleButton();

    $('execMobCodeLabel').textContent = tr('الكود', 'Code');
    $('execMobChartLabel').textContent = tr('المخطط', 'Flowchart');
    $('execMobileTabs').setAttribute('aria-label', tr('التبديل بين الكود والمخطط', 'Switch between Code and Flowchart'));

    $('execCodeCardTitle').textContent = tr(`كود ${langLabel} ومفتّش الأسطر`, `${langLabel} Code & Line Inspector`);
    $('execCodeInputLabel').textContent = tr(`محرّر كود ${langLabel} (محلي في الذاكرة فقط)`, `${langLabel} source editor (in-memory only)`);
    $('execCodeInput').placeholder = state.language === 'cpp' ? (examples[0]?.code || '') : isJs
      ? tr(
          '// الصق كود JavaScript هنا...\nlet x = 10;\nconsole.log(x);',
          '// Paste JavaScript code here...\nlet x = 10;\nconsole.log(x);'
        )
      : tr(
          '# الصق كود Python هنا...\nx = 10\nprint(x)',
          '# Paste Python code here...\nx = 10\nprint(x)'
        );
    renderEditorToggleText();

    $('execInspectorTitle').textContent = tr('مفتّش الأسطر', 'Line inspector');
    $('execInspector').setAttribute('aria-label', tr(`أسطر كود ${langLabel} المرقّمة`, `Numbered ${langLabel} source lines`));

    $('execChartCardTitle').textContent = tr('مخطط سير التنفيذ', 'Control-Flow Chart');
    $('execZoomOutBtn').setAttribute('aria-label', tr('تصغير المخطط', 'Zoom out'));
    syncZoomResetLabel();
    $('execZoomInBtn').setAttribute('aria-label', tr('تكبير المخطط', 'Zoom in'));
    $('execStickyShowCodeBtn').textContent = tr('عرض في الكود', 'View in code');

    $('execLegendToggle').textContent = tr('مفتاح المخطط', 'Diagram legend');
    $('execLegendStart').textContent = tr('بداية / نهاية / return', 'Start / End / return');
    $('execLegendProcess').textContent = tr('عملية / إسناد', 'Process / Assign');
    $('execLegendIo').textContent = state.language === 'cpp' ? tr('إدخال / إخراج (cin / cout)', 'I/O (cin / cout)') : isJs
      ? tr('إخراج (console.log)', 'Output (console.log)')
      : tr('إدخال / إخراج', 'I/O (print / input)');
    $('execLegendDecision').textContent = state.language === 'cpp' ? tr('شرط if / else', 'Decision (if / else)') : isJs
      ? tr('شرط if / else if', 'Decision (if / else if)')
      : tr('شرط if / elif', 'Decision (if / elif)');
    $('execLegendLoop').textContent = isJs
      ? tr('حلقة for / for...of / while', 'Loop (for / for...of / while)')
      : tr('حلقة for / while', 'Loop (for / while)');

    renderCancelBanner();
    renderCoverageBanner();
    renderScopeCard();
    renderDiagnosticCard();
    renderWritingHint();
    renderActiveLineBadges();
    renderOutOfScopePrompt();
    renderInspectorWindow();
    updateSvgTranslationsInPlace();
    renderGraphMeta();
  }

  function renderWritingHint() {
    $('execWritingLabel').textContent = tr('ساعدني أكتب', 'Help me write');
    $('execAnalyzeSelection').textContent = tr('حلّل التحديد', 'Analyze selection');
    if (!$('execWritingGuide').open) return;
    const isJs = state.language === 'javascript';
    const diagnostic = state.diagnostic;
    let hint = tr('اكتب أمر واحد بكل سطر، وبعدين شوف خطوته بالمخطط.', 'Write one instruction per line, then find its step in the diagram.');
    if (state.language === 'cpp') {
      $('execWritingHint').textContent = tr(
        'ابدأ بمثال C++ فيه main ومتغيرات وشروط وحلقات بسيطة. هذا تحليل ورسم فقط، مو ترجمة أو تشغيل.',
        'Try a main function with variables, simple conditions and loops. This only draws the flow; it does not compile or execute C++.');
      return;
    }
    if (state.sourceText.length < 128 && !state.sourceText.trim()) {
      hint = isJs
        ? tr('جرّب تكتب console.log("مرحبا");', 'Try typing console.log("Hello");')
        : tr('جرّب تكتب print("مرحبا")', 'Try typing print("Hello")');
    } else if (!isJs && diagnostic?.code.startsWith('MISSING_COLON')) {
      hint = tr(`راجع السطر ${diagnostic.line}: شوف إذا يحتاج نقطتين : بالنهاية.`, `Check line ${diagnostic.line}: does it end with a colon :?`);
    } else if (!isJs && diagnostic?.code.includes('INDENT')) {
      hint = tr(`راجع المسافة ببداية السطر ${diagnostic.line} وقارنها بالسطر اللي قبله.`, `Check the spaces at the start of line ${diagnostic.line} against the line above.`);
    } else if (isJs && diagnostic?.category === 'syntax') {
      hint = tr(`راجع السطر ${diagnostic.line}: تأكّد من الأقواس { } و( ) وإغلاق النصوص.`, `Check line ${diagnostic.line}: verify brackets { } / ( ) and closing quotes.`);
    } else if (isJs && diagnostic?.category === 'unsupported') {
      hint = tr('افتح «ما يدعمه تحليل JavaScript» أعلاه لمعرفة الصيغ المدعومة.', 'Open “What JavaScript analysis supports” above to see supported syntax.');
    } else if (diagnostic?.category === 'budget') {
      hint = tr('ظلّل دالة كاملة واضغط «حلّل التحديد».', 'Select one complete function, then choose “Analyze selection”.');
    }
    $('execWritingHint').textContent = hint;
  }

  function renderStatsBadge() {
    const el = $('execStatsBadge');
    if (!el) return;
    const count = state.sourceText === '' ? 0 : state.lines.length;
    el.textContent = tr(
      `الأسطر: ${fmtNum(count)} · الحجم: ${fmtBytesKb(state.bytes)}`,
      `Lines: ${fmtNum(count)} · Size: ${fmtBytesKb(state.bytes)}`
    );
  }

  function renderScopeToggleButton() {
    const btn = $('execScopeToggleBtn');
    if (!btn) return;
    if (!state.outline && state.bytes > BUDGETS.MAX_INPUT_BYTES) {
      btn.textContent = tr('حدّد جزء من الكود', 'Select part of the code');
      btn.removeAttribute('aria-haspopup');
      btn.removeAttribute('aria-expanded');
      return;
    }
    if (state.activeScope) {
      btn.textContent = tr(
        `النطاق: ${fmtNum(state.activeScope.startLine)}–${fmtNum(state.activeScope.endLine)}`,
        `Scope: ${fmtNum(state.activeScope.startLine)}–${fmtNum(state.activeScope.endLine)}`
      );
      btn.classList.add('is-scoped');
    } else {
      btn.textContent = tr('النطاق: الكل', 'Scope: Full');
      btn.classList.remove('is-scoped');
    }
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', String(state.scopeCardOpen));
  }

  function renderCancelBanner() {
    const el = $('execCancelNotice');
    if (!el) return;
    if (!state.cancelledNotice) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    $('execCancelNoticeText').textContent = tr(
      'تم إلغاء عملية التحليل الجارية فوراً دون استبدال المخطط.',
      'Cancelled the in-flight analysis immediately with zero stale chart overwrites.'
    );
    $('execRetryBtn').textContent = tr('إعادة التحليل', 'Analyze now');
  }

  /* ---------- شريط تغطية النطاق (يوضّح بدقّة ما تم تحليله وما لم يتم تحليله) ---------- */
  function renderCoverageBanner() {
    const banner = $('execCoverageBanner');
    if (!banner) return;
    if (!state.activeScope || !state.coverage || !state.coverage.isScoped) {
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    const cov = state.coverage;
    const scopeName = isEn()
      ? (state.activeScope.labelEn || `Lines ${state.activeScope.startLine}–${state.activeScope.endLine}`)
      : (state.activeScope.labelAr || `الأسطر ${state.activeScope.startLine}–${state.activeScope.endLine}`);
    const analyzedStr = fmtRangeList(cov.analyzedRanges);
    const excludedStr = fmtRangeList(cov.excludedRanges);

    $('execCovAnalyzedLabel').textContent = tr('تم تحليله:', 'Analyzed:');
    $('execCovAnalyzedVal').textContent = tr(
      `${scopeName} — الأسطر ${analyzedStr} (${fmtNum(cov.analyzedLines)} من ${fmtNum(cov.totalLines)} سطر)`,
      `${scopeName} — lines ${analyzedStr} (${fmtNum(cov.analyzedLines)} of ${fmtNum(cov.totalLines)} lines)`
    );

    $('execCovExcludedLabel').textContent = tr('لم يتم تحليله:', 'Not analyzed:');
    $('execCovExcludedVal').textContent = tr(
      `الأسطر ${excludedStr} (${fmtNum(cov.excludedLines)} سطراً خارج المخطط الحالي)`,
      `lines ${excludedStr} (${fmtNum(cov.excludedLines)} lines not included in this chart)`
    );

    $('execChangeScopeBtn').textContent = tr('تغيير النطاق', 'Change scope');
    const fullBtn = $('execAnalyzeFullBtn');
    fullBtn.textContent = tr('تحليل الملف كاملاً', 'Analyze full input');
    fullBtn.hidden = !state.fullFitsBudget;
  }

  /* ---------- نافذة اختيار الدالة أو المنطقة الصريحة (Scope Picker Dialog) ---------- */
  function renderScopeCard() {
    const card = $('execScopeCard');
    if (!card) return;
    if (!state.scopeCardOpen || !state.outline) {
      if (typeof card.close === 'function' && card.open) {
        card.close();
      } else {
        card.removeAttribute('open');
      }
      renderScopeToggleButton();
      return;
    }
    card.hidden = false;
    if (typeof card.showModal === 'function') {
      if (!card.open) {
        try { card.showModal(); } catch (e) { card.setAttribute('open', ''); }
      }
    } else {
      card.setAttribute('open', '');
    }
    renderScopeToggleButton();

    $('execScopeTitle').textContent = tr(
      'اختر دالة كاملة أو منطقة لتحليلها بوضوح',
      'Select a Complete Function or Region to Visualize'
    );

    const reasonEl = $('execScopeReason');
    if (state.needsScopeReason) {
      reasonEl.textContent = isEn() ? state.needsScopeReason.messageEn : state.needsScopeReason.messageAr;
      reasonEl.classList.add('is-pressure');
    } else {
      reasonEl.textContent = tr(
        `يحتوي الإدخال على ${fmtNum(state.outline.totalLines)} سطراً (${fmtNum(state.outline.functionsCount)} دالة و ${fmtNum(state.outline.regionsCount)} منطقة). اختر أي وحدة مكتملة للتركيز عليها، أو حلّل الملف كاملاً.`,
        `Input contains ${fmtNum(state.outline.totalLines)} lines (${fmtNum(state.outline.functionsCount)} functions, ${fmtNum(state.outline.regionsCount)} top-level regions). Pick any complete unit to focus on, or analyze full input.`
      );
      reasonEl.classList.remove('is-pressure');
    }

    const closeBtn = $('execScopeCloseBtn');
    closeBtn.textContent = tr('إغلاق ✕', 'Close ✕');
    closeBtn.hidden = false;

    const fullScopeBtn = $('execScopeFullBtn');
    fullScopeBtn.textContent = tr('تحليل الملف كاملاً', 'Analyze full input');
    fullScopeBtn.hidden = !!state.needsScopeReason || !state.activeScope;

    const searchInput = $('execScopeSearch');
    const searchLbl = tr('ابحث باسم الدالة أو رقم السطر...', 'Filter by function name or line number...');
    searchInput.placeholder = searchLbl;
    searchInput.setAttribute('aria-label', searchLbl);
    if (searchInput.value !== state.scopeFilter) searchInput.value = state.scopeFilter;

    const q = state.scopeFilter.trim().toLowerCase();
    const units = (state.outline.units || []).filter(u => {
      if (!q) return true;
      const rangeStr = `${u.startLine}-${u.endLine}`;
      const numMatch = /^\d+$/.test(q) && Number(q) >= u.startLine && Number(q) <= u.endLine;
      return numMatch ||
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.signature && u.signature.toLowerCase().includes(q)) ||
        rangeStr.includes(q);
    });

    $('execScopeCount').textContent = tr(
      `الوحدات المتاحة: ${fmtNum(units.length)} من ${fmtNum(state.outline.units.length)}`,
      `Showing ${fmtNum(units.length)} of ${fmtNum(state.outline.units.length)} complete units`
    );

    const fnBadge = state.language === 'javascript' ? 'function' : 'def';
    const listEl = $('execScopeList');
    if (!units.length) {
      listEl.innerHTML = `<p class="exec-scope-empty">${esc(tr('لا توجد دالة أو منطقة تطابق البحث.', 'No function or region matches this filter.'))}</p>`;
    } else {
      listEl.innerHTML = units.map(u => {
        const isCurrent = state.activeScope &&
          state.activeScope.startLine === u.startLine &&
          state.activeScope.endLine === u.endLine;
        const badge = u.kind === 'function' ? fnBadge : tr('مستوى أعلى', 'top-level');
        const title = u.kind === 'function'
          ? u.signature
          : tr('تعليمات المستوى الأعلى', 'Top-level statements');
        const lineCount = u.lineCount || u.codeLines || (u.endLine - u.startLine + 1);
        const rangeTxt = tr(
          `الأسطر ${fmtNum(u.startLine)}–${fmtNum(u.endLine)} (${fmtNum(lineCount)} سطر)`,
          `lines ${fmtNum(u.startLine)}–${fmtNum(u.endLine)} (${fmtNum(lineCount)} lines)`
        );
        return `<button type="button" class="exec-scope-item${isCurrent ? ' is-active' : ''}" data-unit-id="${esc(u.id)}" aria-pressed="${!!isCurrent}">
          <span class="exec-scope-item-head">
            <span class="exec-scope-kind ${u.kind === 'function' ? 'is-fn' : 'is-reg'}" dir="ltr">${esc(badge)}</span>
            <code class="exec-scope-sig" dir="ltr">${esc(title)}</code>
          </span>
          <span class="exec-scope-range" dir="ltr">${esc(rangeTxt)}</span>
        </button>`;
      }).join('');
    }

    $('execCustomRangeLabel').textContent = tr(
      'أو اختر مدى أسطر مخصّصاً (يُضبط تلقائياً لحدود الدوال والكتل الكاملة):',
      'Or pick a custom line range (snaps automatically to complete top-level block boundaries):'
    );
    $('execCustomFromLabel').textContent = tr('من سطر', 'From');
    $('execCustomToLabel').textContent = tr('إلى سطر', 'To');
    $('execCustomStart').max = String(state.outline.totalLines || 1);
    $('execCustomEnd').max = String(state.outline.totalLines || 1);
    if (!$('execCustomStart').value) $('execCustomStart').value = '1';
    if (!$('execCustomEnd').value) $('execCustomEnd').value = String(Math.min(100, state.outline.totalLines || 1));
    $('execApplyCustomScopeBtn').textContent = tr('تحليل النطاق المخصّص', 'Analyze snapped range');
  }

  /* ---------- بطاقة التشخيص الواضحة (ميزانية | خطأ صياغة | صياغة غير مدعومة) ---------- */
  function renderDiagnosticCard() {
    const card = $('execDiagCard');
    if (!card) return;
    const d = state.diagnostic;
    if (!d) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const isJs = state.language === 'javascript';
    const catClass = d.category === 'budget' || d.category === 'unsupported' ? d.category : 'syntax';
    card.className = `exec-diag-card panel is-${catClass}`;

    let catLabel = '';
    if (d.category === 'budget') {
      catLabel = tr('تنبيه ميزانية الموارد والوضوح', 'Resource & Readability Budget');
    } else if (d.category === 'unsupported') {
      catLabel = state.language === 'cpp' ? tr('صياغة C++ خارج نطاق المعاينة', 'Unsupported C++ in this preview') : isJs
        ? tr('صياغة JavaScript غير مدعومة في التحليل الحالي', 'Unsupported JavaScript · Outside Execution View Scope')
        : tr('صياغة Python صحيحة · خارج نطاق الإصدار الأول v1', 'Valid Python · Outside Execution View v1 Scope');
    } else {
      catLabel = state.language === 'cpp' ? tr('تشخيص تحليل C++', 'C++ analysis diagnostic') : isJs
        ? tr('خطأ في صياغة JavaScript', 'JavaScript Syntax Error')
        : tr('خطأ في صياغة Python أو المسافات البادئة', 'Python Syntax or Indentation Error');
    }

    $('execDiagBadge').textContent = catLabel;
    $('execDiagLoc').textContent = tr(
      `السطر ${fmtNum(d.line)}، العمود ${fmtNum(d.col)}`,
      `Line ${fmtNum(d.line)}, Col ${fmtNum(d.col)}`
    );
    $('execDiagMsg').textContent = isEn() ? d.messageEn : d.messageAr;
    $('execDiagHint').textContent = isEn() ? (d.hintEn || '') : (d.hintAr || '');
    $('execDiagHint').hidden = !((isEn() ? d.hintEn : d.hintAr));

    const jumpBtn = $('execDiagJumpBtn');
    jumpBtn.textContent = tr(`انتقل إلى السطر ${fmtNum(d.line)}`, `Jump to Line ${fmtNum(d.line)}`);
    jumpBtn.hidden = !d.line || d.line > state.lines.length;

    const scopeBtn = $('execDiagScopeBtn');
    const canPickScope = state.outline && state.outline.units && state.outline.units.length > 1;
    scopeBtn.hidden = !canPickScope;
    scopeBtn.textContent = tr('اختر دالة أو منطقة سليمة للتحليل', 'Select a function or region');
  }

  /* ---------- شريط السطر النشط وتغطية النطاق المدمج (Sticky Mobile & Desktop Bar) ---------- */
  function renderActiveLineBadges() {
    const codeBadge = $('execActiveLineBadge');
    const stickyPill = $('execStickyScopePill');
    const stickyCode = $('execStickyLineCode');
    if (!codeBadge || !stickyPill || !stickyCode) return;

    const total = state.sourceText === '' ? 0 : state.lines.length;
    if (state.activeScope && state.coverage && state.coverage.isScoped) {
      stickyPill.textContent = tr(
        `النطاق: ${fmtNum(state.activeScope.startLine)}–${fmtNum(state.activeScope.endLine)} من ${fmtNum(total)}`,
        `Analyzed: ${fmtNum(state.activeScope.startLine)}–${fmtNum(state.activeScope.endLine)} of ${fmtNum(total)}`
      );
      stickyPill.classList.add('is-scoped');
    } else {
      stickyPill.textContent = total > 0
        ? tr(`كامل الكود: 1–${fmtNum(total)}`, `Full: 1–${fmtNum(total)}`)
        : tr('فارغ', 'Empty');
      stickyPill.classList.remove('is-scoped');
    }

    if (state.highlightStart && state.highlightStart <= state.lines.length) {
      const s = state.highlightStart;
      const e = Math.max(s, Math.min(state.lines.length, state.highlightEnd || s));
      const rangeLabel = s === e
        ? tr(`السطر ${fmtNum(s)}`, `Line ${fmtNum(s)}`)
        : tr(`الأسطر ${fmtNum(s)}–${fmtNum(e)}`, `Lines ${fmtNum(s)}–${fmtNum(e)}`);
      codeBadge.textContent = rangeLabel;
      const snippet = (state.lines[s - 1] || '').trim() || tr('(سطر فارغ)', '(blank line)');
      const prefix = s === e ? `L${s}` : `L${s}–${e}`;
      stickyCode.textContent = `${prefix}: ${snippet}`;
      $('execStickyShowCodeBtn').hidden = false;
    } else {
      const langLabel = getLangLabel();
      codeBadge.textContent = tr('اختر عقدة أو سطراً', 'Click a node or line');
      stickyCode.textContent = tr('اضغط أي عقدة في المخطط لإبراز سطر الكود المقابل', `Click any flowchart node to highlight its matching ${langLabel} line`);
      $('execStickyShowCodeBtn').hidden = true;
    }
  }

  function renderOutOfScopePrompt() {
    const box = $('execOutScopePrompt');
    if (!box) return;
    const cand = state.outOfScopeCandidate;
    if (!cand || !state.activeScope) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const unitTitle = cand.unit
      ? (cand.unit.kind === 'function' ? cand.unit.signature : tr(`الأسطر ${cand.unit.startLine}–${cand.unit.endLine}`, `lines ${cand.unit.startLine}–${cand.unit.endLine}`))
      : tr(`السطر ${cand.line}`, `line ${cand.line}`);
    $('execOutScopeText').textContent = tr(
      `السطر ${fmtNum(cand.line)} خارج النطاق المحلّل حالياً.`,
      `Line ${fmtNum(cand.line)} is outside the currently analyzed scope.`
    );
    $('execOutScopeSwitchBtn').textContent = tr(
      `تحليل ${unitTitle}`,
      `Switch scope to ${unitTitle}`
    );
  }

  /* ---------- مفتّش الأسطر الافتراضي (Virtualized Windowed Line Inspector — يدعم آلاف الأسطر بسلاسة) ---------- */
  function renderInspectorWindow() {
    const viewport = $('execInspector');
    const spacer = $('execInspectorSpacer');
    const rowsHost = $('execInspectorRows');
    if (!viewport || !spacer || !rowsHost) return;

    const lines = state.lines;
    const total = state.sourceText === '' ? 0 : lines.length;
    spacer.style.height = `${Math.max(1, total) * ROW_H}px`;

    if (total === 0) {
      const langLabel = getLangLabel();
      rowsHost.style.transform = 'translateY(0px)';
      rowsHost.innerHTML = `<div class="exec-inspector-empty">${esc(tr(`لا توجد أسطر حالياً — اكتب أو الصق كود ${langLabel} في المحرّر أعلاه.`, `No lines yet — type or paste ${langLabel} code in the editor above.`))}</div>`;
      return;
    }

    const scrollTop = viewport.scrollTop || 0;
    const viewH = viewport.clientHeight || 340;
    const overscan = 10;
    const firstIdx = Math.max(0, Math.floor(scrollTop / ROW_H) - overscan);
    const lastIdx = Math.min(total - 1, Math.ceil((scrollTop + viewH) / ROW_H) + overscan);

    const html = [];
    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      const lineNo = idx + 1;
      const analyzed = isLineAnalyzed(lineNo);
      const isHi = state.highlightStart !== null &&
        lineNo >= state.highlightStart &&
        lineNo <= (state.highlightEnd || state.highlightStart);
      const isErr = state.errorLine === lineNo;
      const mapped = analyzed ? lineToNodeMap.get(lineNo) : null;

      let cls = 'exec-line-row';
      if (isHi) cls += ' is-highlighted';
      if (isErr) cls += ' is-error';
      if (!analyzed) cls += ' is-excluded';
      if (mapped) cls += ' is-mapped';

      const pillHtml = !analyzed
        ? `<span class="exec-excluded-tag">${esc(tr('خارج النطاق', 'Not analyzed'))}</span>`
        : '';

      html.push(
        `<div class="${cls}" data-line="${lineNo}" style="height:${ROW_H}px">` +
          `<span class="exec-ln">${lineNo}</span>` +
          `<span class="exec-lc">${highlightCodeLine(lines[idx], state.language)}</span>` +
          pillHtml +
        `</div>`
      );
    }

    rowsHost.style.transform = `translateY(${firstIdx * ROW_H}px)`;
    rowsHost.innerHTML = html.join('');
  }

  function scrollToSourceLine(startLine, endLine, opts) {
    const options = opts || {};
    const total = state.lines.length;
    if (!total) return;
    const s = Math.max(1, Math.min(total, startLine));
    const e = Math.max(s, Math.min(total, endLine || s));
    state.highlightStart = s;
    state.highlightEnd = e;
    renderActiveLineBadges();

    const inspector = $('execInspector');
    if (inspector) {
      const viewH = inspector.clientHeight || 320;
      const targetTop = Math.max(0, (s - 1) * ROW_H - Math.floor(viewH / 2) + ROW_H);
      inspector.scrollTop = targetTop;
      renderInspectorWindow();
    }

    if (options.syncEditor) {
      const ta = $('execCodeInput');
      if (ta && total > 1) {
        const approxRatio = (s - 1) / Math.max(1, total - 1);
        ta.scrollTop = Math.max(0, Math.round(approxRatio * Math.max(0, ta.scrollHeight - ta.clientHeight)));
      }
    }
  }

  /* ---------- رسم مخطط SVG التدريجي عبر requestAnimationFrame + طيّ الدوال + لوحة المفاتيح ---------- */
  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== null && v !== undefined) el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function buildRoundedOrthogonalPath(pts) {
    if (!pts || pts.length < 2) return '';
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
    }
    const rBase = 8;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const next = pts[i + 1];
      const v1x = cur.x - prev.x, v1y = cur.y - prev.y;
      const v2x = next.x - cur.x, v2y = next.y - cur.y;
      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);
      if (len1 < 1 || len2 < 1) {
        d += ` L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`;
        continue;
      }
      const r = Math.min(rBase, len1 / 2, len2 / 2);
      const p1x = cur.x - (v1x / len1) * r;
      const p1y = cur.y - (v1y / len1) * r;
      const p2x = cur.x + (v2x / len2) * r;
      const p2y = cur.y + (v2y / len2) * r;
      d += ` L ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  function computeActiveLayout(graph) {
    const gapY = graph.containerGapY || 28;
    const nodeMap = new Map(graph.nodes.map(n => [n.id, n]));
    const edgeMap = new Map(graph.edges.map(e => [e.id, e]));
    const visibleNodes = [];
    const visibleEdges = [];

    let cursorY = 16;
    for (const c of graph.containers) {
      const collapsed = c.collapsible && state.collapsedContainers.has(c.id);
      c.renderY = cursorY;
      c.renderH = collapsed ? c.collapsedH : c.h;
      c.isCollapsed = collapsed;

      if (!collapsed) {
        for (const nid of c.nodeIds) {
          const n = nodeMap.get(nid);
          n.renderX = c.x + n.relX;
          n.renderY = c.renderY + n.relY;
          visibleNodes.push(n);
        }
        for (const eid of c.edgeIds) {
          const e = edgeMap.get(eid);
          e.renderPoints = e.relPoints.map(pt => ({ x: c.x + pt.x, y: c.renderY + pt.y }));
          e.renderLabelPos = e.relLabelPos ? { x: c.x + e.relLabelPos.x, y: c.renderY + e.relLabelPos.y } : null;
          visibleEdges.push(e);
        }
      }
      cursorY += c.renderH + gapY;
    }

    return {
      width: graph.width,
      height: Math.max(180, cursorY - gapY + 18),
      visibleNodes,
      visibleEdges
    };
  }

  function buildNodeAriaLabel(node) {
    const kindText = isEn() ? node.labelEn : node.labelAr;
    const lineText = node.loc.startLine === node.loc.endLine
      ? tr(`السطر ${node.loc.startLine}`, `Line ${node.loc.startLine}`)
      : tr(`الأسطر ${node.loc.startLine} إلى ${node.loc.endLine}`, `Lines ${node.loc.startLine} to ${node.loc.endLine}`);
    return `${kindText}: ${node.codeText} — ${lineText}`;
  }

  function createSvgNodeElement(node) {
    const x = node.renderX;
    const y = node.renderY;
    const w = node.w;
    const h = node.h;
    const selected = state.selectedNodeId === node.id;

    const g = createSvgEl('g', {
      class: `exec-node tone-${node.tone} shape-${node.shape}${selected ? ' is-selected' : ''}`,
      'data-node-id': node.id,
      'data-start-line': node.loc.startLine,
      'data-end-line': node.loc.endLine,
      role: 'button',
      tabindex: '0',
      'aria-pressed': String(selected),
      'aria-label': buildNodeAriaLabel(node),
      transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)})`
    });

    // حلقة تركيز عالية التباين (≥ 4.5:1 عبر جميع الثيمات الخمسة والوضع الليلي)
    const focusRing = createSvgEl('rect', {
      class: 'exec-focus-ring',
      x: -5,
      y: -5,
      width: w + 10,
      height: h + 10,
      rx: node.shape === 'pill' ? (h + 10) / 2 : 11,
      fill: 'none'
    });
    g.appendChild(focusRing);

    let shapeEl;
    if (node.shape === 'pill') {
      shapeEl = createSvgEl('rect', {
        class: 'exec-node-shape',
        x: 0,
        y: 0,
        width: w,
        height: h,
        rx: h / 2
      });
    } else if (node.shape === 'parallelogram') {
      const sl = 14;
      const pts = `${sl},0 ${w},0 ${w - sl},${h} 0,${h}`;
      shapeEl = createSvgEl('polygon', { class: 'exec-node-shape', points: pts });
    } else if (node.shape === 'diamond') {
      const pts = `${(w / 2).toFixed(1)},0 ${w},${(h / 2).toFixed(1)} ${(w / 2).toFixed(1)},${h} 0,${(h / 2).toFixed(1)}`;
      shapeEl = createSvgEl('polygon', { class: 'exec-node-shape', points: pts });
    } else if (node.shape === 'hexagon') {
      const sl = 18;
      const pts = `${sl},0 ${w - sl},0 ${w},${(h / 2).toFixed(1)} ${w - sl},${h} ${sl},${h} 0,${(h / 2).toFixed(1)}`;
      shapeEl = createSvgEl('polygon', { class: 'exec-node-shape', points: pts });
    } else {
      shapeEl = createSvgEl('rect', {
        class: 'exec-node-shape',
        x: 0,
        y: 0,
        width: w,
        height: h,
        rx: 8
      });
    }
    g.appendChild(shapeEl);

    if (node.kind === 'start' || node.kind === 'end' || node.kind === 'func_end') {
      const titleTxt = createSvgEl('text', {
        class: 'exec-node-pill-text',
        x: (w / 2).toFixed(1),
        y: (h / 2 + 5).toFixed(1),
        'text-anchor': 'middle'
      });
      titleTxt.textContent = node.kind === 'func_end'
        ? tr('نهاية الدالة', state.language === 'javascript' ? 'End function' : 'End def')
        : (isEn() ? node.labelEn : node.labelAr);
      g.appendChild(titleTxt);
    } else {
      const kindSub = createSvgEl('text', {
        class: 'exec-node-sub',
        x: (w / 2).toFixed(1),
        y: node.shape === 'diamond' ? '25' : '18',
        'text-anchor': 'middle'
      });
      const lineTag = node.loc.startLine === node.loc.endLine
        ? `L${node.loc.startLine}`
        : `L${node.loc.startLine}–${node.loc.endLine}`;
      kindSub.textContent = `${isEn() ? node.labelEn : node.labelAr} · ${lineTag}`;
      g.appendChild(kindSub);

      const codeTxt = createSvgEl('text', {
        class: 'exec-node-code',
        x: (w / 2).toFixed(1),
        y: node.shape === 'diamond' ? '45' : '38',
        'text-anchor': 'middle',
        direction: 'ltr',
        'unicode-bidi': 'isolate'
      });
      codeTxt.textContent = node.displayCode;
      g.appendChild(codeTxt);
    }

    const titleTooltip = createSvgEl('title');
    titleTooltip.textContent = `${node.codeText} (L${node.loc.startLine}${node.loc.endLine > node.loc.startLine ? '–' + node.loc.endLine : ''})`;
    g.appendChild(titleTooltip);

    return g;
  }

  function createSvgEdgeElement(edge) {
    const g = createSvgEl('g', {
      class: `exec-edge role-${edge.role}`,
      'data-edge-id': edge.id,
      'data-from': edge.from,
      'data-to': edge.to
    });

    let markerId = 'execArrowNext';
    if (edge.role === 'true') markerId = 'execArrowTrue';
    else if (edge.role === 'false') markerId = 'execArrowFalse';
    else if (edge.role === 'back') markerId = 'execArrowBack';

    const path = createSvgEl('path', {
      class: 'exec-edge-path',
      d: buildRoundedOrthogonalPath(edge.renderPoints),
      fill: 'none',
      'marker-end': `url(#${markerId})`
    });
    g.appendChild(path);

    const lblText = isEn() ? edge.labelEn : edge.labelAr;
    if (lblText && edge.renderLabelPos) {
      const badgeW = Math.max(34, lblText.length * 7 + 14);
      const bx = edge.renderLabelPos.x - badgeW / 2;
      const by = edge.renderLabelPos.y - 10;
      const bg = createSvgEl('rect', {
        class: 'exec-edge-badge',
        x: bx.toFixed(1),
        y: by.toFixed(1),
        width: badgeW.toFixed(1),
        height: 19,
        rx: 9.5
      });
      const txt = createSvgEl('text', {
        class: 'exec-edge-label',
        x: edge.renderLabelPos.x.toFixed(1),
        y: (edge.renderLabelPos.y + 3.5).toFixed(1),
        'text-anchor': 'middle'
      });
      txt.textContent = lblText;
      g.appendChild(bg);
      g.appendChild(txt);
    }
    return g;
  }

  function renderGraphMeta() {
    const metaEl = $('execGraphMeta');
    const toggleFnsBtn = $('execToggleAllFnsBtn');
    if (!metaEl || !toggleFnsBtn) return;

    if (!state.graph) {
      metaEl.textContent = '';
      toggleFnsBtn.hidden = true;
      return;
    }

    const fnContainers = state.graph.containers.filter(c => c.collapsible);
    metaEl.textContent = tr(
      `${fmtNum(state.graph.nodes.length)} خطوة · ${fmtNum(state.graph.edges.length)} مسار`,
      `${fmtNum(state.graph.nodes.length)} nodes · ${fmtNum(state.graph.edges.length)} edges`
    );

    if (fnContainers.length > 1) {
      toggleFnsBtn.hidden = false;
      const allCollapsed = fnContainers.every(c => state.collapsedContainers.has(c.id));
      toggleFnsBtn.textContent = allCollapsed
        ? tr(`توسيع الدوال (${fnContainers.length})`, `Expand functions (${fnContainers.length})`)
        : tr(`طيّ الدوال (${fnContainers.length})`, `Collapse functions (${fnContainers.length})`);
    } else {
      toggleFnsBtn.hidden = true;
    }
  }

  function computeFitZoom(layoutWidth) {
    if (!isMobileChart() || !layoutWidth) return 1;
    const vp = $('execChartViewport');
    // Fallback matches the measured mobile viewport (innerWidth - 86) minus the same 12px margin.
    const vpW = (vp && vp.clientWidth > 80) ? (vp.clientWidth - 12) : Math.max(200, window.innerWidth - 98);
    if (layoutWidth <= vpW) return 1;
    return Math.max(0.5, Math.min(1, Math.floor((vpW / layoutWidth) * 100) / 100));
  }

  function syncZoomResetLabel() {
    const btn = $('execZoomResetBtn');
    if (!btn) return;
    const pct = `${Math.round(state.zoom * 100)}%`;
    btn.textContent = pct;
    const fitZ = state.lastLayout ? computeFitZoom(state.lastLayout.width) : 1;
    if (fitZ < 0.99) {
      btn.setAttribute('aria-label', tr(`التبديل بين ملاءمة العرض و100% (حالياً ${pct})`, `Toggle fit-to-width and 100% (current ${pct})`));
    } else {
      btn.setAttribute('aria-label', tr('إعادة التكبير 100%', 'Reset zoom to 100%'));
    }
  }

  function applyZoomTransform() {
    const svg = $('execSvg');
    if (!svg || !state.lastLayout) return;
    const scaledW = Math.round(state.lastLayout.width * state.zoom);
    const scaledH = Math.round(state.lastLayout.height * state.zoom);
    svg.setAttribute('width', String(scaledW));
    svg.setAttribute('height', String(scaledH));
    syncZoomResetLabel();
  }

  function renderGraphProgressive(graph) {
    cancelProgressivePaint();
    nodeDomMap.clear();
    edgeDomMap.clear();

    const host = $('execSvgHost');
    const emptyEl = $('execEmptyState');
    if (!host || !emptyEl) return;

    const langLabel = getLangLabel();
    if (!graph) {
      host.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = state.needsScopeReason
        ? tr('اختر دالة أو منطقة من بطاقة النطاق أعلاه لعرض مخطط سير التنفيذ الخاص بها.', 'Select a function or region in the Scope Picker above to render its flowchart.')
        : state.diagnostic
          ? tr('أصلح الملاحظة الموضّحة أعلاه أو اختر دالة أخرى لإعادة رسم المخطط.', 'Resolve the diagnostic above or pick another scope to render the flowchart.')
          : tr(`الصق كود ${langLabel} أو اختر أحد الأمثلة التمهيدية الأربعة لعرض مخطط سير التنفيذ.`, `Paste ${langLabel} code or choose one of the 4 starter examples to visualize its control flow.`);
      renderGraphMeta();
      return;
    }

    emptyEl.hidden = true;
    const layout = computeActiveLayout(graph);
    state.lastLayout = layout;
    if (state.zoomMode === 'auto') {
      state.zoom = computeFitZoom(layout.width);
    }

    const svg = createSvgEl('svg', {
      id: 'execSvg',
      class: 'exec-svg',
      viewBox: `0 0 ${layout.width} ${layout.height}`,
      width: Math.round(layout.width * state.zoom),
      height: Math.round(layout.height * state.zoom),
      role: 'group',
      'aria-label': tr(`مخطط سير تنفيذ كود ${langLabel}`, `${langLabel} control-flow diagram`)
    });

    /* رؤوس الأسهم */
    const defs = createSvgEl('defs');
    const markers = [
      ['execArrowNext', 'exec-marker-next'],
      ['execArrowTrue', 'exec-marker-true'],
      ['execArrowFalse', 'exec-marker-false'],
      ['execArrowBack', 'exec-marker-back']
    ];
    for (const [mId, cls] of markers) {
      const m = createSvgEl('marker', {
        id: mId,
        viewBox: '0 0 10 10',
        refX: '8.5',
        refY: '5',
        markerWidth: '6.5',
        markerHeight: '6.5',
        orient: 'auto-start-reverse'
      });
      m.appendChild(createSvgEl('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', class: cls }));
      defs.appendChild(m);
    }
    svg.appendChild(defs);

    const containersLayer = createSvgEl('g', { class: 'exec-containers-layer' });
    const edgesLayer = createSvgEl('g', { class: 'exec-edges-layer' });
    const nodesLayer = createSvgEl('g', { class: 'exec-nodes-layer' });
    svg.appendChild(containersLayer);
    svg.appendChild(edgesLayer);
    svg.appendChild(nodesLayer);

    /* رسم حاويات الدوال ومسار المستوى الأعلى فوراً في الإطار الأول */
    for (const c of graph.containers) {
      const cg = createSvgEl('g', {
        class: `exec-container kind-${c.kind}${c.isCollapsed ? ' is-collapsed' : ''}`,
        'data-container-id': c.id,
        transform: `translate(${c.x.toFixed(1)}, ${c.renderY.toFixed(1)})`
      });
      cg.appendChild(createSvgEl('rect', {
        class: 'exec-container-bg',
        x: 0,
        y: 0,
        width: c.w,
        height: c.renderH,
        rx: 12
      }));

      const hdr = createSvgEl('g', {
        class: `exec-container-header${c.collapsible ? ' is-collapsible' : ''}`,
        'data-toggle-container': c.collapsible ? c.id : null,
        'data-start-line': c.loc.startLine,
        'data-end-line': c.loc.endLine,
        role: c.collapsible ? 'button' : null,
        tabindex: c.collapsible ? '0' : null,
        'aria-expanded': c.collapsible ? String(!c.isCollapsed) : null,
        'aria-label': c.collapsible
          ? tr(
              `${c.isCollapsed ? 'توسيع' : 'طيّ'} ${c.titleAr} (الأسطر ${c.loc.startLine}–${c.loc.endLine})`,
              `${c.isCollapsed ? 'Expand' : 'Collapse'} ${c.titleEn} (lines ${c.loc.startLine}–${c.loc.endLine})`
            )
          : null
      });
      hdr.appendChild(createSvgEl('rect', {
        class: 'exec-container-hdr-hit',
        x: 2,
        y: 2,
        width: c.w - 4,
        height: c.collapsedH - 4,
        rx: 10
      }));
      const hdrTxt = createSvgEl('text', {
        class: 'exec-container-title',
        x: 16,
        y: 27,
        direction: 'ltr',
        'unicode-bidi': 'isolate'
      });
      const chevron = c.collapsible ? (c.isCollapsed ? '▸ ' : '▾ ') : '';
      const lineSpan = `L${c.loc.startLine}–${c.loc.endLine}`;
      hdrTxt.textContent = `${chevron}${c.kind === 'function' ? c.signature : (isEn() ? c.titleEn : c.titleAr)} · ${lineSpan}`;
      hdr.appendChild(hdrTxt);
      cg.appendChild(hdr);
      containersLayer.appendChild(cg);
    }

    host.innerHTML = '';
    host.appendChild(svg);
    renderGraphMeta();
    syncZoomResetLabel();

    /* الدفعة الأولى الفورية (< 16 ms) متبوعة بدفعات requestAnimationFrame */
    const nodes = layout.visibleNodes;
    const edges = layout.visibleEdges;
    const totalNodes = nodes.length;
    const totalEdges = edges.length;
    const myGen = state.paintGen;

    let nodeCursor = 0;
    let edgeCursor = 0;

    function appendNodeBatch(limitCount) {
      const frag = document.createDocumentFragment();
      const end = Math.min(totalNodes, nodeCursor + limitCount);
      while (nodeCursor < end) {
        const n = nodes[nodeCursor++];
        const el = createSvgNodeElement(n);
        nodeDomMap.set(n.id, el);
        frag.appendChild(el);
      }
      nodesLayer.appendChild(frag);
    }

    function appendReadyEdges(forceAll) {
      const frag = document.createDocumentFragment();
      while (edgeCursor < totalEdges) {
        const e = edges[edgeCursor];
        if (!forceAll && (!nodeDomMap.has(e.from) || !nodeDomMap.has(e.to))) {
          break;
        }
        edgeCursor++;
        const el = createSvgEdgeElement(e);
        edgeDomMap.set(e.id, el);
        frag.appendChild(el);
      }
      edgesLayer.appendChild(frag);
    }

    appendNodeBatch(BUDGETS.FIRST_PAINT_NODES);
    appendReadyEdges(nodeCursor >= totalNodes);
    syncSelectedEdgeHighlights();

    if (nodeCursor >= totalNodes && edgeCursor >= totalEdges) {
      const ps = $('execPaintStatus');
      if (ps) ps.hidden = true;
      return;
    }

    const ps = $('execPaintStatus');
    const stepFrame = () => {
      if (state.paintGen !== myGen) return;
      appendNodeBatch(BUDGETS.BATCH_NODES_PER_FRAME);
      appendReadyEdges(nodeCursor >= totalNodes);

      if (nodeCursor < totalNodes || edgeCursor < totalEdges) {
        if (ps) {
          ps.hidden = false;
          ps.textContent = tr(
            `جارٍ رسم المخطط تدريجياً: ${fmtNum(nodeCursor)} / ${fmtNum(totalNodes)}`,
            `Streaming chart: ${fmtNum(nodeCursor)} / ${fmtNum(totalNodes)}`
          );
        }
        state.paintRafId = requestAnimationFrame(stepFrame);
      } else {
        state.paintRafId = null;
        if (ps) ps.hidden = true;
        // ضمان رسم أي أسهم متبقية بترتيب مختلف
        for (const e of edges) {
          if (!edgeDomMap.has(e.id)) {
            const el = createSvgEdgeElement(e);
            edgeDomMap.set(e.id, el);
            edgesLayer.appendChild(el);
          }
        }
        syncSelectedEdgeHighlights();
      }
    };
    state.paintRafId = requestAnimationFrame(stepFrame);
  }

  function flushPendingSvgPaint() {
    if (!state.graph || state.paintRafId === null) return;
    // إكمال الرسم فوراً إذا نقر المستخدم على سطر بعيد أثناء الدفعات التدريجية
    cancelProgressivePaint();
    const savedFirst = BUDGETS.FIRST_PAINT_NODES;
    void savedFirst;
    const host = $('execSvg');
    if (!host || !state.lastLayout) {
      renderGraphProgressive(state.graph);
      return;
    }
    const nodesLayer = host.querySelector('.exec-nodes-layer');
    const edgesLayer = host.querySelector('.exec-edges-layer');
    if (!nodesLayer || !edgesLayer) return;
    for (const n of state.lastLayout.visibleNodes) {
      if (!nodeDomMap.has(n.id)) {
        const el = createSvgNodeElement(n);
        nodeDomMap.set(n.id, el);
        nodesLayer.appendChild(el);
      }
    }
    for (const e of state.lastLayout.visibleEdges) {
      if (!edgeDomMap.has(e.id)) {
        const el = createSvgEdgeElement(e);
        edgeDomMap.set(e.id, el);
        edgesLayer.appendChild(el);
      }
    }
    syncSelectedEdgeHighlights();
  }

  function syncSelectedEdgeHighlights() {
    for (const [, el] of edgeDomMap) {
      const hot = state.selectedNodeId && (el.getAttribute('data-from') === state.selectedNodeId || el.getAttribute('data-to') === state.selectedNodeId);
      el.classList.toggle('is-hot', !!hot);
    }
  }

  function updateSvgTranslationsInPlace() {
    if (!state.graph || !$('execSvg')) return;
    const langLabel = getLangLabel();
    $('execSvg').setAttribute('aria-label', tr(`مخطط سير تنفيذ كود ${langLabel}`, `${langLabel} control-flow diagram`));

    for (const c of state.graph.containers) {
      const hdr = $('execSvg').querySelector(`.exec-container[data-container-id="${c.id}"] .exec-container-header`);
      if (!hdr) continue;
      const txt = hdr.querySelector('.exec-container-title');
      if (txt) {
        const chevron = c.collapsible ? (c.isCollapsed ? '▸ ' : '▾ ') : '';
        txt.textContent = `${chevron}${c.kind === 'function' ? c.signature : (isEn() ? c.titleEn : c.titleAr)} · L${c.loc.startLine}–${c.loc.endLine}`;
      }
      if (c.collapsible) {
        hdr.setAttribute('aria-label', tr(
          `${c.isCollapsed ? 'توسيع' : 'طيّ'} ${c.titleAr} (الأسطر ${c.loc.startLine}–${c.loc.endLine})`,
          `${c.isCollapsed ? 'Expand' : 'Collapse'} ${c.titleEn} (lines ${c.loc.startLine}–${c.loc.endLine})`
        ));
      }
    }

    const nodeById = new Map(state.graph.nodes.map(n => [n.id, n]));
    for (const [nid, el] of nodeDomMap) {
      const n = nodeById.get(nid);
      if (!n) continue;
      el.setAttribute('aria-label', buildNodeAriaLabel(n));
      const pillTxt = el.querySelector('.exec-node-pill-text');
      if (pillTxt) {
        pillTxt.textContent = n.kind === 'func_end'
          ? tr('نهاية الدالة', state.language === 'javascript' ? 'End function' : 'End def')
          : (isEn() ? n.labelEn : n.labelAr);
      }
      const subTxt = el.querySelector('.exec-node-sub');
      if (subTxt) {
        const lineTag = n.loc.startLine === n.loc.endLine ? `L${n.loc.startLine}` : `L${n.loc.startLine}–${n.loc.endLine}`;
        subTxt.textContent = `${isEn() ? n.labelEn : n.labelAr} · ${lineTag}`;
      }
    }

    const edgeById = new Map(state.graph.edges.map(e => [e.id, e]));
    for (const [eid, el] of edgeDomMap) {
      const e = edgeById.get(eid);
      if (!e || !e.renderLabelPos) continue;
      const lbl = isEn() ? e.labelEn : e.labelAr;
      const txt = el.querySelector('.exec-edge-label');
      const bg = el.querySelector('.exec-edge-badge');
      if (txt && bg && lbl) {
        txt.textContent = lbl;
        const badgeW = Math.max(34, lbl.length * 7 + 14);
        bg.setAttribute('width', badgeW.toFixed(1));
        bg.setAttribute('x', (e.renderLabelPos.x - badgeW / 2).toFixed(1));
      }
    }
  }

  /* ---------- التزامن ثنائي الاتجاه بين المخطط وأسطر الكود ---------- */
  function selectFlowNode(nodeId, opts) {
    const options = opts || {};
    if (!state.graph) return;
    const node = state.graph.nodes.find(n => n.id === nodeId);
    if (!node) return;

    // إذا كانت العقدة داخل دالة مطوية، وسّعها أولاً
    if (state.collapsedContainers.has(node.containerId)) {
      state.collapsedContainers.delete(node.containerId);
      state.selectedNodeId = node.id;
      renderGraphProgressive(state.graph);
    }

    if (!nodeDomMap.has(node.id)) {
      flushPendingSvgPaint();
    }

    const prevEl = state.selectedNodeId ? nodeDomMap.get(state.selectedNodeId) : null;
    if (prevEl) {
      prevEl.classList.remove('is-selected');
      prevEl.setAttribute('aria-pressed', 'false');
    }

    state.selectedNodeId = node.id;
    state.outOfScopeCandidate = null;
    renderOutOfScopePrompt();

    const nextEl = nodeDomMap.get(node.id);
    if (nextEl) {
      nextEl.classList.add('is-selected');
      nextEl.setAttribute('aria-pressed', 'true');
      if (options.focusNode) {
        nextEl.focus({ preventScroll: true });
      }
      if (options.scrollChart) {
        scrollChartToNode(node);
      }
    }

    syncSelectedEdgeHighlights();
    if (options.scrollCode !== false) {
      scrollToSourceLine(node.loc.startLine, node.loc.endLine, { syncEditor: options.syncEditor !== false });
    } else {
      state.highlightStart = node.loc.startLine;
      state.highlightEnd = node.loc.endLine;
      renderActiveLineBadges();
      renderInspectorWindow();
    }
  }

  function scrollChartToNode(node) {
    const vp = $('execChartViewport');
    if (!vp || !node) return;
    const cx = (node.renderX + node.w / 2) * state.zoom;
    const cy = (node.renderY + node.h / 2) * state.zoom;
    vp.scrollTo({
      left: Math.max(0, cx - vp.clientWidth / 2),
      top: Math.max(0, cy - vp.clientHeight / 2),
      behavior: 'auto'
    });
  }

  function handleSourceLineClick(lineNo) {
    if (!lineNo || lineNo < 1 || lineNo > state.lines.length) return;
    if (!isLineAnalyzed(lineNo)) {
      const unit = state.outline && state.outline.units
        ? state.outline.units.find(u => lineNo >= u.startLine && lineNo <= u.endLine)
        : null;
      state.outOfScopeCandidate = { line: lineNo, unit };
      state.highlightStart = lineNo;
      state.highlightEnd = lineNo;
      renderActiveLineBadges();
      renderOutOfScopePrompt();
      renderInspectorWindow();
      const swBtn = $('execOutScopeSwitchBtn');
      if (swBtn) swBtn.focus();
      return;
    }

    state.outOfScopeCandidate = null;
    renderOutOfScopePrompt();

    const entry = lineToNodeMap.get(lineNo);
    if (entry && entry.node) {
      selectFlowNode(entry.node.id, { scrollChart: true, scrollCode: false, focusNode: false });
      state.highlightStart = lineNo;
      state.highlightEnd = lineNo;
      renderActiveLineBadges();
      renderInspectorWindow();
    } else {
      state.highlightStart = lineNo;
      state.highlightEnd = lineNo;
      renderActiveLineBadges();
      renderInspectorWindow();
    }
  }

  /* ---------- تبديل تبويب الجوال (الكود / المخطط) ---------- */
  function setMobileTab(tab) {
    state.mobileTab = tab === 'code' ? 'code' : 'chart';
    const rootView = $('executionView');
    if (!rootView) return;
    rootView.setAttribute('data-mobile-tab', state.mobileTab);

    const codeTab = $('execMobCodeTab');
    const chartTab = $('execMobChartTab');
    if (codeTab && chartTab) {
      const onCode = state.mobileTab === 'code';
      codeTab.classList.toggle('is-active', onCode);
      codeTab.setAttribute('aria-selected', String(onCode));
      chartTab.classList.toggle('is-active', !onCode);
      chartTab.setAttribute('aria-selected', String(!onCode));
    }

    if (state.mobileTab === 'code') {
      requestAnimationFrame(() => {
        renderEditorToggleText();
        if (state.highlightStart) {
          scrollToSourceLine(state.highlightStart, state.highlightEnd, { syncEditor: false });
        } else {
          renderInspectorWindow();
        }
      });
    } else {
      requestAnimationFrame(() => {
        if (state.zoomMode === 'auto' && state.lastLayout) {
          state.zoom = computeFitZoom(state.lastLayout.width);
          applyZoomTransform();
        }
        if (state.selectedNodeId && state.graph) {
          const node = state.graph.nodes.find(n => n.id === state.selectedNodeId);
          if (node) scrollChartToNode(node);
        }
      });
    }
  }

  function renderAllStatusAndViews() {
    renderStatsBadge();
    renderScopeToggleButton();
    renderCancelBanner();
    renderCoverageBanner();
    renderScopeCard();
    renderDiagnosticCard();
    renderWritingHint();
    renderActiveLineBadges();
    renderOutOfScopePrompt();
    renderInspectorWindow();
    renderGraphProgressive(state.graph);
  }

  /* ---------- أوامر اختيار اللغة والأمثلة والنطاقات ---------- */
  function loadStarterExample(exampleId) {
    const examples = getExamples();
    const ex = examples.find(item => item.id === exampleId) || examples[0] || { id: '', code: '' };
    state.starterId = ex.id;
    state.sourceText = ex.code;
    state.lines = ex.code.replace(/\r\n?/g, '\n').split('\n');
    state.bytes = utf8ByteLength(ex.code);
    state.activeScope = null;
    state.fullFitsBudget = true;
    state.outline = null;
    state.coverage = null;
    state.diagnostic = null;
    state.needsScopeReason = null;
    state.scopeCardOpen = false;
    state.collapsedContainers.clear();
    state.selectedNodeId = null;
    state.highlightStart = null;
    state.highlightEnd = null;
    state.errorLine = null;
    state.outOfScopeCandidate = null;
    state.scopeFilter = '';
    state.zoomMode = 'auto';
    if ($('execSelectionStatus')) $('execSelectionStatus').textContent = '';
    if ($('execCodeInput')) $('execCodeInput').value = ex.code;
    renderChromeText();
    runAnalysisJob();
  }

  function setLanguage(nextLang, opts) {
    const options = opts || {};
    const normalized = normalizeLang(nextLang);
    if (normalized === state.language && !options.force) return;

    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
    cancelCurrentJob(false);

    state.language = normalized;
    saveLang(normalized);

    /* مسح أي بقايا من المخطط أو التشخيص أو النطاق أو المؤشرات قبل تحميل أمثلة اللغة الجديدة */
    state.graph = null;
    state.lastLayout = null;
    state.activeScope = null;
    state.fullFitsBudget = true;
    state.outline = null;
    state.coverage = null;
    state.diagnostic = null;
    state.needsScopeReason = null;
    state.scopeCardOpen = false;
    state.scopeFilter = '';
    state.collapsedContainers.clear();
    state.selectedNodeId = null;
    state.highlightStart = null;
    state.highlightEnd = null;
    state.errorLine = null;
    state.outOfScopeCandidate = null;
    state.cancelledNotice = false;
    state.zoomMode = 'auto';
    nodeDomMap.clear();
    edgeDomMap.clear();
    lineToNodeMap.clear();
    if ($('execSvgHost')) $('execSvgHost').innerHTML = '';
    if ($('execSelectionStatus')) $('execSelectionStatus').textContent = '';
    if ($('execJsSupport') && normalized !== 'javascript') $('execJsSupport').open = false;

    const firstEx = getExamples(normalized)[0];
    loadStarterExample(firstEx ? firstEx.id : '');
  }

  function applySelectedScope(scopeObj) {
    state.activeScope = scopeObj;
    state.collapsedContainers.clear();
    state.selectedNodeId = null;
    state.outOfScopeCandidate = null;
    state.scopeCardOpen = false;
    state.zoomMode = 'auto';
    renderScopeCard();
    runAnalysisJob();
    if (scopeObj && scopeObj.startLine) {
      requestAnimationFrame(() => scrollToSourceLine(scopeObj.startLine, scopeObj.startLine, { syncEditor: true }));
    }
  }

  /* ---------- التنقّل الكامل بلوحة المفاتيح داخل مخطط SVG ---------- */
  function navigateGraphByKey(currentNodeId, key) {
    if (!state.graph || !state.lastLayout) return;
    const vis = state.lastLayout.visibleNodes;
    if (!vis.length) return;
    const curIdx = vis.findIndex(n => n.id === currentNodeId);
    if (curIdx < 0) return;

    if (key === 'Home') {
      selectFlowNode(vis[0].id, { focusNode: true, scrollChart: true, scrollCode: true });
      return;
    }
    if (key === 'End') {
      selectFlowNode(vis[vis.length - 1].id, { focusNode: true, scrollChart: true, scrollCode: true });
      return;
    }

    const outEdges = state.lastLayout.visibleEdges.filter(e => e.from === currentNodeId);
    const inEdges = state.lastLayout.visibleEdges.filter(e => e.to === currentNodeId && e.role !== 'back');

    let targetId = null;
    if (key === 'ArrowDown') {
      const preferred = outEdges.find(e => e.role === 'next' || e.role === 'loop' || e.role === 'false') || outEdges.find(e => e.role !== 'back');
      if (preferred && nodeDomMap.has(preferred.to)) targetId = preferred.to;
      else if (curIdx + 1 < vis.length) targetId = vis[curIdx + 1].id;
    } else if (key === 'ArrowUp') {
      const parent = inEdges[0];
      if (parent && nodeDomMap.has(parent.from)) targetId = parent.from;
      else if (curIdx > 0) targetId = vis[curIdx - 1].id;
    } else if (key === 'ArrowRight' || key === 'ArrowLeft') {
      if (outEdges.length >= 2) {
        const nodeMap = new Map(vis.map(n => [n.id, n]));
        const sortedTargets = outEdges
          .map(e => nodeMap.get(e.to))
          .filter(Boolean)
          .sort((a, b) => a.renderX - b.renderX);
        if (sortedTargets.length) {
          const picked = key === 'ArrowLeft' ? sortedTargets[0] : sortedTargets[sortedTargets.length - 1];
          targetId = picked.id;
        }
      }
      if (!targetId) {
        const delta = key === 'ArrowRight' ? 1 : -1;
        const nxt = curIdx + delta;
        if (nxt >= 0 && nxt < vis.length) targetId = vis[nxt].id;
      }
    }

    if (targetId) {
      selectFlowNode(targetId, { focusNode: true, scrollChart: true, scrollCode: true });
    }
  }

  /* ---------- ربط الأحداث عند جاهزية الصفحة ---------- */
  function bindEvents() {
    const view = $('executionView');
    if (!view) return;

    /* مبدّل اللغة (Python / JavaScript) بالنقر والكيبورد */
    const langSwitch = $('execLangSwitch');
    if (langSwitch) {
      langSwitch.addEventListener('click', e => {
        const btn = e.target.closest('[data-exec-lang]');
        if (!btn) return;
        setLanguage(btn.dataset.execLang);
      });

      langSwitch.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const btns = Array.from(langSwitch.querySelectorAll('[data-exec-lang]'));
        const idx = btns.indexOf(document.activeElement);
        if (idx < 0) return;
        e.preventDefault();
        const rtl = !isEn();
        let next = idx;
        if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = btns.length - 1;
        else {
          const dir = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
          next = (idx + dir + btns.length) % btns.length;
        }
        btns[next].focus();
      });
    }

    /* الأمثلة التمهيدية + التنقّل بالأسهم */
    $('execStarterPills').addEventListener('click', e => {
      const btn = e.target.closest('[data-starter]');
      if (!btn) return;
      loadStarterExample(btn.dataset.starter);
    });

    $('execStarterPills').addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const pills = Array.from($('execStarterPills').querySelectorAll('[data-starter]'));
      const idx = pills.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      const rtl = !isEn();
      let next = idx;
      if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = pills.length - 1;
      else {
        const dir = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
        next = (idx + dir + pills.length) % pills.length;
      }
      pills[next].focus();
      centerPillInRail($('execStarterPills'), pills[next]);
    });

    $('execResetBtn').addEventListener('click', () => {
      const firstEx = getExamples()[0];
      loadStarterExample(state.starterId || (firstEx ? firstEx.id : ''));
    });

    $('execClearBtn').addEventListener('click', () => {
      state.starterId = '';
      state.sourceText = '';
      state.activeScope = null;
      state.collapsedContainers.clear();
      state.selectedNodeId = null;
      state.outOfScopeCandidate = null;
      $('execCodeInput').value = '';
      if (isNarrowCodeMobile()) {
        setMobileTab('code');
        setMobileCodeMode('edit');
      }
      renderChromeText();
      runAnalysisJob();
      $('execCodeInput').focus();
    });

    /* المحرّر: الكتابة مع إبطاء لطيف (180ms) واللصق الفوري بدون أي اقتطاع */
    const codeInput = $('execCodeInput');
    codeInput.addEventListener('input', () => {
      state.sourceText = codeInput.value;
      state.starterId = '';
      state.activeScope = null;
      state.diagnostic = null;
      state.outline = null;
      $('execSelectionStatus').textContent = '';
      if (state.inFlightJobId !== null) {
        terminateWorker();
        clearJobTimers();
        state.inFlightJobId = null;
        state.isAnalyzing = false;
        hideProgressUI();
      }
      document.querySelectorAll('#execStarterPills .is-active').forEach(b => {
        b.classList.remove('is-active');
        b.setAttribute('aria-pressed', 'false');
      });

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => runAnalysisJob(), 180);
    });

    $('execWritingGuide').addEventListener('toggle', renderWritingHint);
    $('execAnalyzeSelection').addEventListener('click', () => {
      const { selectionStart, selectionEnd, value } = codeInput;
      const status = $('execSelectionStatus');
      if (selectionStart === selectionEnd) {
        status.textContent = tr('ظلّل دالة أو مجموعة أسطر بالمحرّر أولاً.', 'Select a function or some lines in the editor first.');
        return;
      }
      const start = selectionStart === 0 ? 0 : value.lastIndexOf('\n', selectionStart - 1) + 1;
      const nextBreak = value.indexOf('\n', selectionEnd - 1);
      const end = nextBreak === -1 ? value.length : nextBreak;
      const startLine = value.slice(0, start).split('\n').length;
      const source = value.slice(start, end);
      const endLine = startLine + source.split('\n').length - 1;
      state.activeScope = { startLine, endLine, kind: 'selection' };
      state.sourceText = value;
      status.textContent = tr(`التحديد: الأسطر ${startLine}–${endLine}.`, `Selection: lines ${startLine}–${endLine}.`);
      runAnalysisJob({ selection: { source, startLine } });
    });

    $('execEditorCollapseBtn').addEventListener('click', () => {
      if (isNarrowCodeMobile()) {
        const nextMode = state.mobileCodeMode === 'edit' ? 'inspect' : 'edit';
        setMobileCodeMode(nextMode);
        if (nextMode === 'edit') {
          requestAnimationFrame(() => $('execCodeInput').focus());
        }
        return;
      }
      state.editorCompact = !state.editorCompact;
      $('execEditorWrap').classList.toggle('is-compact', state.editorCompact);
      renderEditorToggleText();
    });

    /* إلغاء التحليل الجاري (زر الإلغاء + مفتاح Escape) */
    $('execCancelBtn').addEventListener('click', () => {
      cancelCurrentJob(true);
    });

    $('execRetryBtn').addEventListener('click', () => {
      runAnalysisJob({ showProgressImmediate: true });
    });

    view.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (state.isAnalyzing || state.inFlightJobId !== null) {
          e.preventDefault();
          cancelCurrentJob(true);
        } else if (state.scopeCardOpen && typeof $('execScopeCard').showModal !== 'function') {
          e.preventDefault();
          state.scopeCardOpen = false;
          renderScopeCard();
          $('execScopeToggleBtn').focus();
        }
      }
    });

    /* محدّد النطاق الصريح (Scope Picker Modal) وشريط التغطية */
    $('execScopeToggleBtn').addEventListener('click', () => {
      if (!state.outline && (state.bytes > BUDGETS.MAX_INPUT_BYTES || state.sourceText.length > BUDGETS.MAX_INPUT_BYTES)) {
        if (isNarrowCodeMobile()) {
          setMobileTab('code');
          setMobileCodeMode('edit');
        }
        $('execCodeInput').focus();
        return;
      }
      if (!state.outline && state.bytes <= BUDGETS.MAX_INPUT_BYTES) {
        state.outline = getOutlineForCurrentLanguage(state.sourceText);
      }
      state.scopeCardOpen = !state.scopeCardOpen;
      renderScopeCard();
    });

    $('execChangeScopeBtn').addEventListener('click', () => {
      if (!state.outline && state.bytes <= BUDGETS.MAX_INPUT_BYTES) {
        state.outline = getOutlineForCurrentLanguage(state.sourceText);
      }
      state.scopeCardOpen = true;
      renderScopeCard();
      requestAnimationFrame(() => $('execScopeSearch').focus());
    });

    $('execAnalyzeFullBtn').addEventListener('click', () => {
      applySelectedScope(null);
    });

    $('execScopeFullBtn').addEventListener('click', () => {
      applySelectedScope(null);
    });

    $('execScopeCloseBtn').addEventListener('click', () => {
      state.scopeCardOpen = false;
      renderScopeCard();
      $('execScopeToggleBtn').focus();
    });

    $('execScopeCard').addEventListener('click', e => {
      if (e.target === $('execScopeCard')) {
        state.scopeCardOpen = false;
        renderScopeCard();
        $('execScopeToggleBtn').focus();
      }
    });

    $('execScopeCard').addEventListener('close', () => {
      if (state.scopeCardOpen) {
        state.scopeCardOpen = false;
      }
      renderScopeToggleButton();
    });

    $('execScopeSearch').addEventListener('input', e => {
      state.scopeFilter = e.target.value;
      renderScopeCard();
    });

    $('execScopeList').addEventListener('click', e => {
      const btn = e.target.closest('[data-unit-id]');
      if (!btn || !state.outline) return;
      const unit = state.outline.units.find(u => u.id === btn.dataset.unitId);
      if (!unit) return;
      applySelectedScope({
        id: unit.id,
        kind: unit.kind,
        name: unit.name,
        labelAr: unit.kind === 'function' ? unit.signature : `تعليمات المستوى الأعلى`,
        labelEn: unit.kind === 'function' ? unit.signature : `Top-level statements`,
        startLine: unit.startLine,
        endLine: unit.endLine
      });
    });

    $('execScopeList').addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const items = Array.from($('execScopeList').querySelectorAll('.exec-scope-item'));
      const idx = items.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      let next = idx;
      if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      else if (e.key === 'ArrowDown') next = Math.min(items.length - 1, idx + 1);
      else if (e.key === 'ArrowUp') next = Math.max(0, idx - 1);
      items[next].focus();
      items[next].scrollIntoView({ block: 'nearest' });
    });

    $('execApplyCustomScopeBtn').addEventListener('click', () => {
      if (!state.outline) state.outline = getOutlineForCurrentLanguage(state.sourceText);
      const snapped = snapCustomRange(
        state.outline,
        $('execCustomStart').value,
        $('execCustomEnd').value
      );
      $('execCustomStart').value = String(snapped.startLine);
      $('execCustomEnd').value = String(snapped.endLine);
      applySelectedScope({
        id: snapped.unitId || `custom-${snapped.startLine}-${snapped.endLine}`,
        kind: 'custom',
        name: 'custom',
        labelAr: snapped.labelAr,
        labelEn: snapped.labelEn,
        startLine: snapped.startLine,
        endLine: snapped.endLine
      });
    });

    /* بطاقة التشخيص */
    $('execDiagJumpBtn').addEventListener('click', () => {
      if (!state.diagnostic) return;
      setMobileCodeMode('inspect');
      setMobileTab('code');
      scrollToSourceLine(state.diagnostic.line, state.diagnostic.line, { syncEditor: true });
      $('execInspector').focus();
    });

    $('execDiagScopeBtn').addEventListener('click', () => {
      if (!state.outline && state.bytes <= BUDGETS.MAX_INPUT_BYTES) {
        state.outline = getOutlineForCurrentLanguage(state.sourceText);
      }
      state.scopeCardOpen = true;
      renderScopeCard();
      requestAnimationFrame(() => $('execScopeSearch').focus());
    });

    /* مفتّش الأسطر الافتراضي والتمرير */
    $('execInspector').addEventListener('scroll', () => {
      renderInspectorWindow();
    }, { passive: true });

    $('execInspector').addEventListener('click', e => {
      const row = e.target.closest('[data-line]');
      if (!row) return;
      handleSourceLineClick(Number(row.dataset.line));
    });

    $('execOutScopeSwitchBtn').addEventListener('click', () => {
      const cand = state.outOfScopeCandidate;
      if (!cand) return;
      if (cand.unit) {
        applySelectedScope({
          id: cand.unit.id,
          kind: cand.unit.kind,
          name: cand.unit.name,
          labelAr: cand.unit.kind === 'function' ? cand.unit.signature : 'تعليمات المستوى الأعلى',
          labelEn: cand.unit.kind === 'function' ? cand.unit.signature : 'Top-level statements',
          startLine: cand.unit.startLine,
          endLine: cand.unit.endLine
        });
      } else if (state.outline) {
        const snapped = snapCustomRange(state.outline, cand.line, cand.line);
        applySelectedScope({
          id: `custom-${snapped.startLine}-${snapped.endLine}`,
          kind: 'custom',
          name: 'custom',
          labelAr: snapped.labelAr,
          labelEn: snapped.labelEn,
          startLine: snapped.startLine,
          endLine: snapped.endLine
        });
      }
    });

    /* تفاعلات مخطط SVG (النقر ولوحة المفاتيح وطيّ الدوال والتكبير) */
    $('execSvgHost').addEventListener('click', e => {
      const toggleHdr = e.target.closest('[data-toggle-container]');
      if (toggleHdr) {
        const cid = toggleHdr.getAttribute('data-toggle-container');
        if (cid) {
          if (state.collapsedContainers.has(cid)) state.collapsedContainers.delete(cid);
          else state.collapsedContainers.add(cid);
          const sLine = Number(toggleHdr.getAttribute('data-start-line')) || 1;
          const eLine = Number(toggleHdr.getAttribute('data-end-line')) || sLine;
          renderGraphProgressive(state.graph);
          scrollToSourceLine(sLine, eLine, { syncEditor: false });
        }
        return;
      }

      const nodeEl = e.target.closest('.exec-node');
      if (nodeEl) {
        selectFlowNode(nodeEl.getAttribute('data-node-id'), { scrollChart: false, scrollCode: true, syncEditor: true });
      }
    });

    $('execSvgHost').addEventListener('keydown', e => {
      const toggleHdr = e.target.closest('[data-toggle-container]');
      if (toggleHdr && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const cid = toggleHdr.getAttribute('data-toggle-container');
        if (cid) {
          if (state.collapsedContainers.has(cid)) state.collapsedContainers.delete(cid);
          else state.collapsedContainers.add(cid);
          renderGraphProgressive(state.graph);
          requestAnimationFrame(() => {
            const restored = $('execSvg') && $('execSvg').querySelector(`[data-toggle-container="${cid}"]`);
            if (restored) restored.focus();
          });
        }
        return;
      }

      const nodeEl = e.target.closest('.exec-node');
      if (!nodeEl) return;
      const nid = nodeEl.getAttribute('data-node-id');
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectFlowNode(nid, { scrollChart: false, scrollCode: true, syncEditor: true });
      } else if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        navigateGraphByKey(nid, e.key);
      }
    });

    $('execToggleAllFnsBtn').addEventListener('click', () => {
      if (!state.graph) return;
      const fnContainers = state.graph.containers.filter(c => c.collapsible);
      const allCollapsed = fnContainers.every(c => state.collapsedContainers.has(c.id));
      if (allCollapsed) {
        state.collapsedContainers.clear();
      } else {
        fnContainers.forEach(c => state.collapsedContainers.add(c.id));
      }
      renderGraphProgressive(state.graph);
    });

    $('execZoomOutBtn').addEventListener('click', () => {
      state.zoomMode = 'manual';
      state.zoom = Math.max(0.5, Math.round((state.zoom - 0.15) * 100) / 100);
      applyZoomTransform();
    });
    $('execZoomResetBtn').addEventListener('click', () => {
      const fitZ = state.lastLayout ? computeFitZoom(state.lastLayout.width) : 1;
      if (fitZ < 0.99 && Math.abs(state.zoom - fitZ) < 0.02) {
        state.zoomMode = 'manual';
        state.zoom = 1;
      } else {
        state.zoomMode = 'auto';
        state.zoom = fitZ;
      }
      applyZoomTransform();
    });
    $('execZoomInBtn').addEventListener('click', () => {
      state.zoomMode = 'manual';
      state.zoom = Math.min(1.6, Math.round((state.zoom + 0.15) * 100) / 100);
      applyZoomTransform();
    });

    /* تبويبات الجوال وشريط السطر النشط */
    $('execMobCodeTab').addEventListener('click', () => setMobileTab('code'));
    $('execMobChartTab').addEventListener('click', () => setMobileTab('chart'));
    $('execStickyShowCodeBtn').addEventListener('click', () => {
      setMobileCodeMode('inspect');
      setMobileTab('code');
      if (state.highlightStart) {
        scrollToSourceLine(state.highlightStart, state.highlightEnd, { syncEditor: true });
      }
    });

    /* مزامنة اللغة وعند فتح التبويب */
    document.addEventListener('khatwa:ui-change', () => {
      renderChromeText();
    });

    document.addEventListener('khatwa:exec-open', () => {
      requestAnimationFrame(() => {
        const bar = $('execStarterPills');
        if (bar) centerPillInRail(bar, bar.querySelector('.exec-starter-pill.is-active'));
        if (state.zoomMode === 'auto' && state.lastLayout) {
          state.zoom = computeFitZoom(state.lastLayout.width);
          applyZoomTransform();
        }
        renderEditorToggleText();
        if (state.highlightStart) {
          scrollToSourceLine(state.highlightStart, state.highlightEnd, { syncEditor: false });
        } else {
          renderInspectorWindow();
        }
      });
    });

    window.addEventListener('resize', () => {
      if (!$('executionView').hidden) {
        renderEditorToggleText();
        if (state.zoomMode === 'auto' && state.lastLayout) {
          state.zoom = computeFitZoom(state.lastLayout.width);
          applyZoomTransform();
        }
        renderInspectorWindow();
      }
    });
  }

  /* ---------- التهيئة الأوّلية ---------- */
  function init() {
    const view = $('executionView');
    if (!view) return;
    $('execCodeInput').value = state.sourceText;
    setMobileTab('chart');
    bindEvents();
    renderChromeText();
    runAnalysisJob();
  }

  /* واجهة تحكّم وفحص محلية للاختبارات بدون تسريب أو تخزين خارجي */
  window.khatwaExecView = {
    getState() {
      return {
        language: state.language,
        starterId: state.starterId,
        totalLines: state.sourceText === '' ? 0 : state.lines.length,
        bytes: state.bytes,
        isAnalyzing: state.isAnalyzing,
        workerMode,
        activeScope: state.activeScope,
        coverage: state.coverage,
        selectedNodeId: state.selectedNodeId,
        highlightStart: state.highlightStart,
        highlightEnd: state.highlightEnd,
        diagnostic: state.diagnostic,
        needsScopeReason: state.needsScopeReason,
        scopeCardOpen: state.scopeCardOpen,
        nodesCount: state.graph ? state.graph.nodes.length : 0,
        edgesCount: state.graph ? state.graph.edges.length : 0,
        containersCount: state.graph ? state.graph.containers.length : 0,
        renderedSvgNodes: nodeDomMap.size
      };
    },
    setLanguage(lang) { setLanguage(lang); },
    highlightCodeLine(line, lang) { return highlightCodeLine(line, lang); },
    setCode(code, opts) {
      const options = opts || {};
      state.starterId = '';
      state.sourceText = String(code || '');
      state.activeScope = options.scope || null;
      state.collapsedContainers.clear();
      state.selectedNodeId = null;
      if ($('execCodeInput')) $('execCodeInput').value = state.sourceText;
      runAnalysisJob(options);
    },
    selectStarter(id) { loadStarterExample(id); },
    selectScope(scope) { applySelectedScope(scope); },
    selectNode(nodeId) { selectFlowNode(nodeId, { scrollChart: true, scrollCode: true }); },
    clickLine(lineNo) { handleSourceLineClick(lineNo); },
    cancel() { cancelCurrentJob(true); },
    setWatchdogMs(ms) { state.watchdogMs = Math.max(50, Number(ms) || BUDGETS.WATCHDOG_MS); }
  };

  init();
})();
