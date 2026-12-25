/* خُطوة — واجهة «محاكي الكود» (JavaScript Trace Player UI) */
(function khatwaTracePlayerFactory(globalScope) {
  'use strict';

  const isNode = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
  const UI_TIMEOUT_MS = 5000;
  const PYTHON_BOOT_TIMEOUT_MS = 35000;

  const STARTER_EXAMPLES = Object.freeze([
    {
      id: 'vars-io',
      num: '01',
      title: { ar: 'المتغيرات والإخراج', en: 'Variables & Output' },
      desc: {
        ar: 'تتبّع تغيّر المتغيرات قبل وبعد كل جملة مع طباعة الناتج في وقته.',
        en: 'Watch variables change before and after each statement and see output at the exact line.'
      },
      code: [
        'let score = 8;',
        'score = score + 4;',
        'const total = score * 2;',
        'console.log(total);'
      ].join('\n')
    },
    {
      id: 'branch-if',
      num: '02',
      title: { ar: 'قرار النجاح if / else', en: 'Pass or Retry if / else' },
      desc: {
        ar: 'اختيار المسار الصحيح وتحديث المتغير حسب تحقق الشرط.',
        en: 'Follow the matching branch and observe how variables update.'
      },
      code: [
        'const grade = 72;',
        'let badge = "";',
        'if (grade >= 50) {',
        '  badge = "Pass";',
        '} else {',
        '  badge = "Retry";',
        '}',
        'console.log(badge);'
      ].join('\n')
    },
    {
      id: 'array-map',
      num: '03',
      title: { ar: 'المصفوفات والقاموس Map', en: 'Arrays & Map' },
      desc: {
        ar: 'عرض خلايا المصفوفة ومفاتيح القاموس وقيمها خطوة بخطوة.',
        en: 'Inspect indexed array cells and Map key-value entries step by step.'
      },
      code: [
        'const scores = [10, 25];',
        'scores[2] = 40;',
        'const grades = new Map();',
        'grades.set("sara", 95);',
        'grades.set("ali", 82);',
        'console.log(grades.get("sara"));'
      ].join('\n')
    },
    {
      id: 'fn-loop',
      num: '04',
      title: { ar: 'دالة وحلقة for', en: 'Function & for Loop' },
      desc: {
        ar: 'تتبّع مستوى الاستدعاء (depth) وتكرار الحلقة وقيمة return.',
        en: 'Track call depth, loop iterations, and the returned value.'
      },
      code: [
        'function sumTo(n) {',
        '  let total = 0;',
        '  for (let i = 1; i <= n; i++) {',
        '    total = total + i;',
        '  }',
        '  return total;',
        '}',
        'const result = sumTo(3);',
        'console.log(result);'
      ].join('\n')
    },
    {
      id: 'loop-branch', num: '05',
      title: { ar: 'شرط داخل حلقة', en: 'Condition inside a loop' },
      desc: { ar: 'جرّب n = 2 و1 و0، وشاهد اختلاف المسار.', en: 'Try n = 2, 1, and 0 to compare paths.' },
      code: [
        'const n = 2;',
        'let total = 0;',
        'for (let i = 0; i < n; i++) {',
        '  if (i === 1) {',
        '    total += 10;',
        '  } else {',
        '    total += 1;',
        '  }',
        '}',
        'console.log(total);'
      ].join('\n')
    }
  ]);

  // The selector supports independent drafts. A runtime must opt in; never run another
  // language through QuickJS, and never present a writing-only draft as executable.
  const EDITOR_LANGUAGES = Object.freeze({
    javascript: Object.freeze({ label: 'JavaScript', filename: 'main.js', print: 'console.log("Hello");', initial: STARTER_EXAMPLES[0].code, runtime: true }),
    python: Object.freeze({ label: 'Python', filename: 'main.py', print: 'print("Hello")', initial: 'total = 0\nfor i in range(3):\n    total += i\nprint(total)', runtime: true }),
    cpp: Object.freeze({"label":"C++","filename":"main.cpp","print":"std::cout << \"Hello\" << '\\n';","initial":"#include <iostream>\n\nint main() {\n    std::cout << \"Hello\" << '\\n';\n    return 0;\n}","runtime":false})
  });

  function getWritingHint(langId, source, diagnostic) {
    const language = EDITOR_LANGUAGES[langId];
    if (!language) return { ar: 'اختر لغة أولاً.', en: 'Choose a language first.' };
    if (!String(source || '').trim()) {
      if (langId === 'cpp') return { ar: 'ابدأ بتضمين iostream ثم اكتب دالة main، وضع أمر الطباعة بداخلها.', en: 'Include iostream, write a main function, then put the print command inside main.' };
      return { ar: 'جرّب: ' + language.print, en: 'Try: ' + language.print };
    }
    if (langId === 'javascript' && diagnostic) {
      const line = Number(diagnostic.line);
      return {
        ar: (Number.isInteger(line) && line > 0 ? 'السطر ' + line + ': ' : '') + 'راجع رسالة التشخيص وتأكد من إغلاق الأقواس وعلامات الاقتباس.',
        en: (Number.isInteger(line) && line > 0 ? 'Line ' + line + ': ' : '') + 'Check the diagnostic and verify that brackets and quotes are closed.'
      };
    }
    if (langId === 'python') return { ar: 'حط نقطتين بعد الشرط أو الحلقة، وخلّ أوامر الكتلة مزاحة بمسافات متساوية.', en: 'End a condition or loop header with a colon and indent its body consistently.' };
    if (langId === 'cpp') return { ar: 'اكتب الأوامر داخل main، واختم أمر الطباعة بفاصلة منقوطة.', en: 'Put statements inside main and end the print statement with a semicolon.' };
    return { ar: 'اكتب أمر واحد بكل سطر. استخدم Ctrl+Enter للتشغيل ومتابعة السطر والقيم.', en: 'Write one statement per line. Use Ctrl+Enter to run and follow the line and variable values.' };
  }

  /* ---------- أدوات التهريب والتلوين الخفيف (مطابق لأسلوب highlightJavaScriptLine في execution-view.js) ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* أيقونات Lucide مضمّنة في index.html (رموز lc-*)؛ الاسم يأتي من الكود فقط وليس من بيانات المستخدم */
  function ico(name, flip) {
    return '<svg class="ui-ico' + (flip ? ' rtl-flip' : '') + '" aria-hidden="true"><use href="#lc-' + name + '"/></svg>';
  }

  const JS_KW = new Set([
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'of', 'in',
    'while', 'do', 'break', 'continue', 'switch', 'case', 'default', 'try', 'catch',
    'finally', 'throw', 'new', 'typeof', 'void', 'delete', 'class', 'extends', 'super',
    'this', 'import', 'export', 'from', 'as', 'async', 'await', 'yield', 'with',
    'debugger', 'instanceof'
  ]);
  const JS_BOOL = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);
  const JS_BUILTIN = new Set([
    'console', 'log', 'Map', 'Math', 'Number', 'String', 'Boolean', 'Array',
    'Object', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'Set'
  ]);

  function highlightJavaScriptLine(rawLine) {
    const line = String(rawLine == null ? '' : rawLine);
    let out = '';
    let i = 0;
    const n = line.length;
    while (i < n) {
      const ch = line[i];
      if (ch === '/' && line[i + 1] === '/') {
        out += `<span class="exec-tok-comment">${esc(line.slice(i))}</span>`;
        break;
      }
      if (ch === '/' && line[i + 1] === '*') {
        const endIdx = line.indexOf('*/', i + 2);
        const j = endIdx === -1 ? n : endIdx + 2;
        out += `<span class="exec-tok-comment">${esc(line.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        let j = i + 1;
        while (j < n) {
          if (line[j] === '\\') { j += 2; continue; }
          if (line[j] === ch) { j++; break; }
          j++;
        }
        out += `<span class="str">${esc(line.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code >= 48 && code <= 57) {
        let j = i + 1;
        while (j < n && /[0-9a-fA-FxXbBoO._]/.test(line[j])) j++;
        out += `<span class="num">${esc(line.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code === 36 || code >= 0x80) {
        let j = i + 1;
        while (j < n) {
          const c2 = line.charCodeAt(j);
          if ((c2 >= 65 && c2 <= 90) || (c2 >= 97 && c2 <= 122) || (c2 >= 48 && c2 <= 57) || c2 === 95 || c2 === 36 || c2 >= 0x80) j++;
          else break;
        }
        const word = line.slice(i, j);
        if (JS_BOOL.has(word)) out += `<span class="bool">${esc(word)}</span>`;
        else if (JS_KW.has(word)) out += `<span class="kw">${esc(word)}</span>`;
        else if (JS_BUILTIN.has(word)) out += `<span class="fn">${esc(word)}</span>`;
        else out += esc(word);
        i = j;
        continue;
      }
      out += esc(ch);
      i++;
    }
    return out || '&nbsp;';
  }

  /* ---------- فحص وتصنيف كائنات وصف القيم الواردة من trace-worker.js ---------- */
  function compactValueText(val) {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    const t = typeof val;
    if (t === 'string') {
      if (/^\[(NaN|Infinity|-Infinity|Getter|Circular|MaxDepth|Symbol|BigInt|Function(?:: .+)?)\]$/.test(val)) {
        return val;
      }
      return JSON.stringify(val);
    }
    if (t === 'number' || t === 'boolean') return String(val);
    if (Array.isArray(val)) {
      const preview = val.slice(0, 6).map(compactValueText).join(', ');
      return '[' + preview + (val.length > 6 ? ', …' : '') + ']';
    }
    if (t === 'object') {
      if (val.__type === 'uninitialized') return '—';
      if (val.__type === 'undefined') return 'undefined';
      if (val.__type === 'empty') return 'empty';
      if (val.__type === 'Array') {
        const items = Array.isArray(val.items) ? val.items : [];
        const preview = items.slice(0, 5).map(compactValueText).join(', ');
        return `Array(${val.length ?? items.length}) [${preview}${val.truncated || items.length > 5 ? ', …' : ''}]`;
      }
      if (val.__type === 'Map') {
        const size = typeof val.size === 'number' ? val.size : (Array.isArray(val.entries) ? val.entries.length : 0);
        return `Map(${size})`;
      }
      const keys = Object.keys(val).filter(k => k !== '__truncatedKeys');
      const preview = keys.slice(0, 4).map(k => `${k}: ${compactValueText(val[k])}`).join(', ');
      return '{' + preview + (keys.length > 4 || val.__truncatedKeys ? ', …' : '') + '}';
    }
    return String(val);
  }

  function describeValue(val) {
    if (val === null) {
      return { kind: 'null', text: 'null' };
    }
    if (val === undefined) {
      return { kind: 'undefined', text: 'undefined' };
    }
    const t = typeof val;
    if (t === 'string') {
      if (/^\[(NaN|Infinity|-Infinity|Getter|Circular|MaxDepth|Symbol|BigInt|Function(?:: .+)?)\]$/.test(val)) {
        return { kind: 'special', text: val };
      }
      return { kind: 'primitive', text: JSON.stringify(val), raw: val };
    }
    if (t === 'number' || t === 'boolean') {
      return { kind: 'primitive', text: String(val), raw: val };
    }
    if (Array.isArray(val)) {
      return {
        kind: 'array',
        length: val.length,
        items: val.map((item, idx) => ({ index: idx, text: compactValueText(item) })),
        truncated: false,
        remaining: 0,
        text: compactValueText(val)
      };
    }
    if (t === 'object') {
      if (val.__type === 'uninitialized') {
        return { kind: 'uninitialized', text: '—' };
      }
      if (val.__type === 'undefined') {
        return { kind: 'undefined', text: 'undefined' };
      }
      if (val.__type === 'empty') {
        return { kind: 'empty', text: 'empty' };
      }
      if (val.__type === 'Array') {
        const rawItems = Array.isArray(val.items) ? val.items : [];
        const totalLen = typeof val.length === 'number' ? val.length : rawItems.length;
        return {
          kind: 'array',
          length: totalLen,
          items: rawItems.map((item, idx) => ({ index: idx, text: compactValueText(item) })),
          truncated: !!val.truncated || totalLen > rawItems.length,
          remaining: Math.max(0, totalLen - rawItems.length),
          text: compactValueText(val)
        };
      }
      if (val.__type === 'Map') {
        const rawEntries = Array.isArray(val.entries) ? val.entries : [];
        const totalSize = typeof val.size === 'number' ? val.size : rawEntries.length;
        return {
          kind: 'map',
          size: totalSize,
          entries: rawEntries.map(pair => ({
            key: compactValueText(Array.isArray(pair) ? pair[0] : undefined),
            value: compactValueText(Array.isArray(pair) ? pair[1] : undefined)
          })),
          truncated: !!val.truncated || totalSize > rawEntries.length,
          remaining: Math.max(0, totalSize - rawEntries.length),
          text: compactValueText(val)
        };
      }
      const keys = Object.keys(val).filter(k => k !== '__truncatedKeys');
      const remaining = typeof val.__truncatedKeys === 'number' ? val.__truncatedKeys : 0;
      return {
        kind: 'object',
        size: keys.length + remaining,
        entries: keys.map(k => ({ key: k, value: compactValueText(val[k]) })),
        truncated: remaining > 0,
        remaining,
        text: compactValueText(val)
      };
    }
    return { kind: 'primitive', text: String(val) };
  }

  /* ---------- التحقق الصارم من رسائل Worker وتحويلها إلى حالة آمنة ---------- */
  function makeInternalError(code, ar, en, line) {
    return {
      status: 'error',
      steps: [],
      truncated: false,
      diagnostic: {
        category: 'runtime',
        code: code || 'TRACE_INTERNAL_ERROR',
        line: Math.max(1, Number(line) || 1),
        col: 1,
        messageAr: ar,
        messageEn: en,
        hintAr: 'جرّب إعادة التشغيل أو التحقق من الكود.',
        hintEn: 'Try running again or review your code.'
      }
    };
  }

  function normalizeDiagnostic(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return {
      category: typeof raw.category === 'string' ? raw.category : 'runtime',
      code: typeof raw.code === 'string' ? raw.code : 'TRACE_ERROR',
      line: Math.max(1, Number.isFinite(Number(raw.line)) ? Math.floor(Number(raw.line)) : 1),
      col: Math.max(1, Number.isFinite(Number(raw.col)) ? Math.floor(Number(raw.col)) : 1),
      messageAr: typeof raw.messageAr === 'string' && raw.messageAr ? raw.messageAr : 'حدث خطأ أثناء تنفيذ الكود.',
      messageEn: typeof raw.messageEn === 'string' && raw.messageEn ? raw.messageEn : 'An error occurred while running the code.',
      hintAr: typeof raw.hintAr === 'string' ? raw.hintAr : '',
      hintEn: typeof raw.hintEn === 'string' ? raw.hintEn : '',
      measured: raw.measured,
      limit: raw.limit
    };
  }

  const VALID_STATUSES = new Set(['ok', 'truncated', 'error']);
  const VALID_EVENTS = new Set(['line', 'call', 'return', 'output', 'error']);

  function normalizeWorkerResponse(rawMsg) {
    if (!rawMsg || typeof rawMsg !== 'object') {
      return makeInternalError(
        'TRACE_INVALID_MESSAGE',
        'استلمت الواجهة رسالة غير متوقعة من محرّك التتبّع.',
        'Received an unexpected message from the trace worker.'
      );
    }
    const res = rawMsg.result;
    if (!res || typeof res !== 'object' || !VALID_STATUSES.has(res.status) || !Array.isArray(res.steps)) {
      return makeInternalError(
        'TRACE_INVALID_PAYLOAD',
        'بنية نتيجة محرّك التتبّع غير صالحة أو غير مكتملة.',
        'Trace worker returned an invalid or incomplete payload.'
      );
    }
    const steps = [];
    for (let i = 0; i < res.steps.length; i++) {
      const s = res.steps[i];
      if (!s || typeof s !== 'object' || !VALID_EVENTS.has(s.event)) {
        return makeInternalError(
          'TRACE_INVALID_STEP',
          'بنية إحدى خطوات التتبّع غير صالحة.',
          'Trace worker returned a malformed step entry.'
        );
      }
      const rawVars = Array.isArray(s.vars) ? s.vars : [];
      const vars = [];
      for (let j = 0; j < rawVars.length; j++) {
        const v = rawVars[j];
        if (!v || typeof v !== 'object' || typeof v.name !== 'string') continue;
        vars.push({
          name: v.name,
          scope: typeof v.scope === 'string' && v.scope ? v.scope : 'global',
          ...(Object.hasOwn(v, 'before') ? { before: v.before } : {}),
          ...(Object.hasOwn(v, 'after') ? { after: v.after } : {}),
          changed: typeof v.changed === 'boolean' ? v.changed : null
        });
      }
      steps.push({
        n: Number.isFinite(Number(s.n)) ? Number(s.n) : (i + 1),
        line: Math.max(1, Number.isFinite(Number(s.line)) ? Math.floor(Number(s.line)) : 1),
        col: Math.max(1, Number.isFinite(Number(s.col)) ? Math.floor(Number(s.col)) : 1),
        event: s.event,
        depth: Math.max(0, Number.isFinite(Number(s.depth)) ? Math.floor(Number(s.depth)) : 0),
        vars,
        output: typeof s.output === 'string' ? s.output : undefined,
        fn: typeof s.fn === 'string' ? s.fn : undefined,
        value: Object.prototype.hasOwnProperty.call(s, 'value') ? s.value : undefined
      });
    }
    const diagnostic = normalizeDiagnostic(res.reason || res.diagnostic);
    return {
      status: res.status,
      steps,
      truncated: !!res.truncated || res.status === 'truncated',
      diagnostic
    };
  }

  /* ---------- تحويل trace إلى حالة مشهد خطوة واحدة للواجهة ---------- */
  function buildStepViewModel(normalizedTrace, stepIndex, sourceText) {
    const trace = normalizedTrace || { status: 'ok', steps: [], truncated: false, diagnostic: null };
    const steps = Array.isArray(trace.steps) ? trace.steps : [];
    const lines = String(sourceText || '').replace(/\r\n?/g, '\n').split('\n');

    if (!steps.length) {
      return {
        hasSteps: false,
        stepIndex: -1,
        stepNumber: 0,
        totalSteps: 0,
        line: trace.diagnostic ? trace.diagnostic.line : 1,
        col: trace.diagnostic ? trace.diagnostic.col : 1,
        event: null,
        depth: 0,
        fn: null,
        returnValue: null,
        lineCode: '',
        vars: [],
        outputs: [],
        truncated: !!trace.truncated,
        diagnostic: trace.diagnostic || null
      };
    }

    const clamped = Math.max(0, Math.min(steps.length - 1, Number(stepIndex) || 0));
    const cur = steps[clamped];

    // تجميع المخرجات حتى الخطوة الحالية فقط (لا يظهر أي ناتج قبل سطر الطباعة)
    const outputs = [];
    let activeFn = cur.fn || null;
    for (let i = 0; i <= clamped; i++) {
      const st = steps[i];
      if (st.event === 'output' && typeof st.output === 'string') {
        outputs.push({ n: st.n, line: st.line, text: st.output });
      }
      if (st.event === 'call' && st.fn) {
        activeFn = st.fn;
      } else if (st.depth === 0) {
        activeFn = null;
      }
    }

    const vars = (cur.vars || []).map(v => {
      const unknown = { kind: 'unavailable', text: '—' };
      const before = Object.hasOwn(v, 'before') ? describeValue(v.before) : unknown;
      const after = Object.hasOwn(v, 'after') ? describeValue(v.after) : unknown;
      return {
        name: v.name,
        scope: v.scope,
        changed: v.changed,
        isPending: after.kind === 'uninitialized',
        before,
        after
      };
    });

    const lineCode = lines[cur.line - 1] !== undefined ? lines[cur.line - 1].trim() : '';

    return {
      hasSteps: true,
      stepIndex: clamped,
      stepNumber: clamped + 1,
      totalSteps: steps.length,
      line: cur.line,
      col: cur.col,
      event: cur.event,
      depth: cur.depth,
      fn: activeFn,
      returnValue: cur.event === 'return' ? describeValue(cur.value) : null,
      lineCode,
      printedNow: cur.event === 'output' && typeof cur.output === 'string',
      vars,
      outputs,
      truncated: !!trace.truncated,
      diagnostic: trace.diagnostic || null
    };
  }

  /* ---------- نموذج المشهد المرئي (ذاكرة البرنامج كما في الدروس) ---------- */
  function buildSceneModel(vm) {
    if (!vm || !vm.hasSteps) return { caption: '', boxes: [], printed: null, terminal: [] };
    const boxes = [];
    for (const v of vm.vars || []) {
      const after = v.after;
      if (!after || after.kind === 'unavailable') continue;
      const before = v.before || { kind: 'unavailable', text: '—' };
      const changed = v.changed === true;
      const box = {
        name: v.name, scope: v.scope, kind: after.kind, text: after.text,
        pending: after.kind === 'uninitialized',
        changed, isNew: before.kind === 'uninitialized' && after.kind !== 'uninitialized',
        from: null, items: null, entries: null, truncated: !!after.truncated, remaining: after.remaining || 0,
        changedCells: [], changedKeys: []
      };
      if (isScalarChange(v)) box.from = before.kind === 'uninitialized' ? null : before.text;
      if (after.kind === 'array') {
        box.items = after.items || [];
        if (changed) {
          const old = before.kind === 'array' ? before.items || [] : [];
          box.items.forEach((it, i) => { if (!old[i] || old[i].text !== it.text) box.changedCells.push(i); });
        }
      } else if (after.kind === 'map' || after.kind === 'object') {
        box.entries = after.entries || [];
        if (changed) {
          const old = new Map(((before.kind === 'map' || before.kind === 'object') ? before.entries || [] : []).map(e => [e.key, e.value]));
          box.entries.forEach(e => { if (!old.has(e.key) || old.get(e.key) !== e.value) box.changedKeys.push(e.key); });
        }
      }
      boxes.push(box);
    }
    const terminal = (vm.outputs || []).slice(-4).map(o => ({ line: o.line, text: o.text }));
    return {
      caption: ['L' + vm.line, vm.lineCode].filter(Boolean).join(' · '),
      boxes,
      printed: vm.printedNow && terminal.length ? terminal[terminal.length - 1].text : null,
      terminal
    };
  }

  /* ---------- واجهة المتصفح ---------- */
  function shouldAnimateStep(intent, previous, next, reducedMotion) {
    return intent === 'advance' && next === previous + 1 && !reducedMotion;
  }

  function isScalarChange(v) {
    const scalar = kind => ['primitive', 'null', 'undefined'].includes(kind);
    return v.changed === true && scalar(v.after.kind) &&
      (scalar(v.before.kind) || v.before.kind === 'uninitialized');
  }

  // Match only unique source nodes. A static route is not a runtime observation.
  function buildFlowOverlay(graph, steps, stepIndex) {
    if (!graph || !steps?.length) return { active: null, edge: null, visited: new Set(), traversed: new Set() };
    const nodesByLine = new Map();
    for (const node of graph.nodes) {
      if (node.kind === 'start' || node.kind === 'end' || !node.loc) continue;
      for (let line = node.loc.startLine; line <= node.loc.endLine; line++) {
        nodesByLine.set(line, nodesByLine.has(line) ? null : node.id);
      }
    }
    const edgeByPair = new Map();
    for (const e of graph.edges) {
      const key = e.from + ':' + e.to;
      edgeByPair.set(key, edgeByPair.has(key) ? null : e.id);
    }
    const end = Math.min(steps.length - 1, stepIndex);
    const visited = new Set(), traversed = new Set();
    let active = null, edge = null;
    for (let i = 0; i <= end; i++) {
      const from = active;
      active = nodesByLine.get(steps[i].line) || null;
      edge = from && active && from !== active ? edgeByPair.get(from + ':' + active) || null : null;
      if (active) visited.add(active);
      if (edge) traversed.add(edge);
    }
    return { active, edge, visited, traversed };
  }

  function initBrowserUI() {
    if (typeof document === 'undefined') return null;
    const $ = id => document.getElementById(id);
    const rootView = $('tracePlayerView');
    const navBtn = $('navTraceBtn');
    if (!rootView || !navBtn) return null;

    const getLang = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');
    const tr = (ar, en) => (getLang() === 'en' ? en : ar);
    const prefersReducedMotion = () =>
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const state = {
      active: false,
      activeExampleId: STARTER_EXAMPLES[0].id,
      editorLanguage: 'javascript',
      editorDrafts: Object.fromEntries(Object.entries(EDITOR_LANGUAGES).map(([id,lang]) => [id,lang.initial])),
      source: STARTER_EXAMPLES[0].code,
      trace: null,
      stepIndex: 0,
      playing: false,
      playTimer: null,
      speedMs: 800,
      worker: null,
      workerReady: false,
      workerLoading: false,
      reqSeq: 0,
      pendingReqId: null,
      watchdogTimer: null,
      stats: {
        workerCreated: 0,
        workerTerminated: 0,
        lastTerminateReason: '',
        lastBootMs: null
      }
    };

    let flowWorker = null, flowTimer = null, flowGraph = null, flowStatus = 'idle';
    let flowSvg = null, flowLanguage = null;
    function stopFlowWorker() {
      if (flowWorker) flowWorker.terminate();
      if (flowTimer != null) clearTimeout(flowTimer);
      flowWorker = null;
      flowTimer = null;
    }
    function invalidateRun() {
      stopAutoPlay();
      if (state.pendingReqId !== null) {
        terminateWorker('source-changed');
        setLoadingBar(false);
      }
      stopFlowWorker();
      flowGraph = null;
      flowSvg = null;
      flowStatus = 'idle';
      state.trace = null;
      state.stepIndex = 0;
    }
    function analyzeFlow(source, language) {
      stopFlowWorker();
      flowStatus = 'loading';
      try {
        const worker = new Worker('exec-worker.js');
        flowWorker = worker;
        const finish = result => {
          if (flowWorker !== worker) return;
          stopFlowWorker();
          flowGraph = result?.status === 'ok' ? result.graph : null;
          flowStatus = flowGraph ? 'ready' : 'unavailable';
          renderAll();
        };
        worker.onmessage = event => {
          const data = event.data;
          if (data?.jobId === 1) finish(data.ok ? data.result : null);
        };
        worker.onerror = () => finish(null);
        flowTimer = setTimeout(() => finish(null), UI_TIMEOUT_MS);
        worker.postMessage({ jobId: 1, mode: 'analyze', language, source });
      } catch (_) {
        stopFlowWorker();
        flowStatus = 'unavailable';
      }
    }
    function renderFlow(vm) {
      const section = $('tpFlowSection'), host = $('tpFlowChart'), status = $('tpFlowStatus');
      if (!section || !host || !status) return;
      section.hidden = !vm.hasSteps;
      if (!vm.hasSteps) {
        host.replaceChildren();
        flowSvg = null;
        return;
      }
      $('tpFlowTitle').textContent = tr('مخطط التنفيذ من نفس التشغيل', 'Flowchart from the same run');
      const legend = $('tpFlowLegend');
      if (legend) {
        legend.hidden = !flowGraph;
        if (legend.dataset.locale !== getLang()) {
          legend.dataset.locale = getLang();
          legend.setAttribute('aria-label', tr('مفتاح المخطط', 'Flowchart legend'));
          legend.innerHTML = ['active', 'observed', 'neutral'].map((key,i) => '<li class="tp-flow-key--' + key + '">' +
            esc([tr('الخطوة الحالية','Current step'),tr('مسار مرصود','Observed path'),tr('غير مرصود','Not observed')][i]) + '</li>').join('');
        }
      }
      if (!flowGraph) {
        status.textContent = flowStatus === 'loading'
          ? tr('جارٍ إعداد المخطط…', 'Building the flowchart…')
          : tr('المخطط غير متاح لهذا المثال. المشهد والتتبّع ما زالا يعملان.', 'No flowchart for this example. Scene and trace remain available.');
        host.hidden = true;
        return;
      }
      host.hidden = false;
      const g = flowGraph, locale = getLang();
      if (flowSvg !== g || flowLanguage !== locale) {
        const edges = g.edges.map(e => {
          const points = e.points.map(p => Number(p.x) + ',' + Number(p.y)).join(' ');
          const caption = tr(e.labelAr, e.labelEn);
          return '<g class="tp-flow-edge"><polyline points="' + points + '" marker-end="url(#tpFlowArrowNeutral)"/>' +
            (e.labelPos && caption ? '<text x="' + Number(e.labelPos.x) + '" y="' + Number(e.labelPos.y) + '">' + esc(caption) + '</text>' : '') + '</g>';
        }).join('');
        const nodes = g.nodes.map(n => {
          const {x,y,w,h} = n, cx = x + w / 2, cy = y + h / 2;
          const polygon = points => '<polygon points="' + points.map(([px,py]) => px+','+py).join(' ') + '"/>';
          const skew = Math.min(15,w/8);
          let box;
          switch (n.shape) {
            case 'diamond': box = polygon([[cx,y],[x+w,cy],[cx,y+h],[x,cy]]); break;
            case 'hexagon': box = polygon([[x+skew,y],[x+w-skew,y],[x+w,cy],[x+w-skew,y+h],[x+skew,y+h],[x,cy]]); break;
            case 'parallelogram': box = polygon([[x+skew,y],[x+w,y],[x+w-skew,y+h],[x,y+h]]); break;
            default: box = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (n.shape === 'pill' ? 22 : 9) + '"/>';
          }
          const name = tr(n.labelAr,n.labelEn), snippet = n.kind === 'start' || n.kind === 'end' ? String(name || '') : String(n.displayCode || name || '');
          return '<g class="tp-flow-node" data-kind="' + esc(n.kind) + '"><title>' + esc(name + ': ' + snippet) + '</title>' + box +
            '<text x="' + cx + '" y="' + cy + '" dominant-baseline="middle" text-anchor="middle" direction="ltr">' + esc(snippet.length > 27 ? snippet.slice(0,26) + '…' : snippet) + '</text></g>';
        }).join('');
        host.innerHTML = '<svg role="img" aria-labelledby="tpFlowTitle tpFlowStatus" viewBox="0 0 ' + Number(g.width) + ' ' + Number(g.height) + '">' +
          '<defs>' + ['Neutral', 'Observed', 'Active'].map(fill => '<marker id="tpFlowArrow' + fill +
            '" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto">' +
            '<path class="tp-flow-arrow--' + fill.toLowerCase() + '" d="M0 0 L8 4 L0 8Z"/></marker>').join('') +
          '</defs>' + edges + nodes + '</svg>';
        flowSvg = g;
        flowLanguage = locale;
      }
      const path = buildFlowOverlay(g, state.trace.steps, vm.stepIndex);
      host.querySelectorAll('.tp-flow-node').forEach((el,i) => {
        const id = g.nodes[i].id;
        el.classList.toggle('is-visited',path.visited.has(id));
        el.classList.toggle('is-active',path.active === id);
      });
      host.querySelectorAll('.tp-flow-edge').forEach((el,i) => {
        const id = g.edges[i].id;
        el.classList.toggle('is-visited',path.traversed.has(id));
        el.classList.toggle('is-active',path.edge === id);
        el.firstElementChild.setAttribute('marker-end', 'url(#tpFlowArrow' +
          (path.edge === id ? 'Active' : path.traversed.has(id) ? 'Observed' : 'Neutral') + ')');
      });
      status.textContent = path.active ? tr(
        'السطر ' + vm.line + ' · يضيء فقط ما طابقه التتبّع.',
        'Line ' + vm.line + ' · Only confirmed trace matches are highlighted.'
      ) : tr('لا توجد عقدة مطابقة بوضوح لهذه الخطوة.', 'This step has no unambiguous matching node.');
    }

    function clearWatchdog() {
      if (state.watchdogTimer) {
        clearTimeout(state.watchdogTimer);
        state.watchdogTimer = null;
      }
    }

    function stopAutoPlay() {
      state.playing = false;
      if (state.playTimer) {
        clearInterval(state.playTimer);
        state.playTimer = null;
      }
      updatePlayButtonLabel();
    }

    function setEngineBadge(kind, arText, enText) {
      const badge = $('tpEngineStatus');
      const mark = $('tpEngineMark');
      const txt = $('tpEngineText');
      if (!badge || !mark || !txt) return;
      badge.className = 'tp-engine-badge' + (kind ? ' is-' + kind : '');
      mark.innerHTML = ico(kind === 'ready' ? 'check' : (kind === 'loading' ? 'loader-circle' : (kind === 'error' ? 'circle-alert' : 'circle')));
      txt.textContent = tr(arText, enText);
    }

    function setLoadingBar(show, arText, enText) {
      const bar = $('tpLoadingBar');
      const txt = $('tpLoadingText');
      if (!bar || !txt) return;
      bar.hidden = !show;
      if (show) txt.textContent = tr(arText || 'جارٍ تحميل المحرك...', enText || 'Loading engine...');
    }

    function terminateWorker(reason) {
      clearWatchdog();
      state.pendingReqId = null;
      state.workerReady = false;
      state.workerLoading = false;
      setLoadingBar(false);
      if (state.worker) {
        try { state.worker.terminate(); } catch (_e) {}
        state.worker = null;
        state.stats.workerTerminated += 1;
        state.stats.lastTerminateReason = reason || 'terminated';
      }
      setEngineBadge('', 'متوقف', 'Idle');
    }

    function handleWorkerFailure(diagResult) {
      stopAutoPlay();
      clearWatchdog();
      state.pendingReqId = null;
      state.workerLoading = false;
      setLoadingBar(false);
      setEngineBadge('error', 'تعذّر التشغيل', 'Engine error');
      state.trace = diagResult;
      state.stepIndex = 0;
      renderAll();
    }

    function ensureWorker() {
      if (state.worker) return state.worker;
      if (typeof Worker !== 'function') {
        handleWorkerFailure(makeInternalError(
          'TRACE_NO_WORKER',
          'المتصفح لا يدعم Web Worker في هذا الوضع.',
          'Web Worker is unavailable in this environment.'
        ));
        return null;
      }
      try {
        const language = state.editorLanguage;
        const w = new Worker(language === 'python' ? 'python-trace-worker.js' : 'trace-worker.js');
        state.worker = w;
        state.workerReady = false;
        state.stats.workerCreated += 1;

        w.addEventListener('message', event => {
          if (state.worker !== w || state.editorLanguage !== language) return;
          const msg = event ? event.data : null;
          if (!msg || typeof msg !== 'object') {
            handleWorkerFailure(normalizeWorkerResponse(msg));
            return;
          }
          if (msg.id !== state.pendingReqId) return;
          clearWatchdog();
          state.pendingReqId = null;

          if (msg.type === 'warmup') {
            state.workerLoading = false;
            setLoadingBar(false);
            if (msg.ok) {
              state.workerReady = true;
              state.stats.lastBootMs = typeof msg.bootMs === 'number' ? msg.bootMs : null;
              setEngineBadge('ready', 'المحرك جاهز', 'Engine ready');
            } else {
              setEngineBadge('error', 'فشل تحميل المحرك', 'Engine load failed');
              handleWorkerFailure(makeInternalError(
                'TRACE_WARMUP_FAILED',
                'تعذّر تهيئة محرك ' + EDITOR_LANGUAGES[language].label + ' داخل المتصفح.',
                'Failed to initialize the ' + EDITOR_LANGUAGES[language].label + ' engine in the browser.'
              ));
            }
            return;
          }

          if (msg.type === 'trace') {
            state.workerLoading = false;
            state.workerReady = true;
            setLoadingBar(false);
            const normalized = normalizeWorkerResponse(msg);
            if (normalized.diagnostic && normalized.diagnostic.code === 'TRACE_WORKER_ERROR') {
              terminateWorker('worker-internal-error');
            }
            state.trace = normalized;
            state.stepIndex = 0;
            if (normalized.status === 'ok') {
              setEngineBadge('ready', 'المحرك جاهز', 'Engine ready');
            } else if (normalized.status === 'truncated') {
              setEngineBadge('error', 'توقّف عند الحد', 'Limit reached');
            } else {
              setEngineBadge('error', 'يوجد خطأ بالكود', 'Error detected');
            }
            if (normalized.steps.length) analyzeFlow(state.source, language);
            renderAll();
            return;
          }

          handleWorkerFailure(normalizeWorkerResponse(msg));
        });

        w.addEventListener('error', err => {
          if (state.worker !== w || state.editorLanguage !== language) return;
          const detail = (err && err.message) ? String(err.message) : '';
          terminateWorker('worker-error');
          handleWorkerFailure(makeInternalError(
            'TRACE_WORKER_LOAD_ERROR',
            'تعذّر تحميل محرّك التتبّع (تأكّد من التشغيل عبر خادم محلي أو اتصال سليم).' + (detail ? ' ' + detail : ''),
            'Failed to load the trace worker (make sure the page is served over HTTP/HTTPS).' + (detail ? ' ' + detail : '')
          ));
        });

        return w;
      } catch (err) {
        handleWorkerFailure(makeInternalError(
          'TRACE_WORKER_INIT_ERROR',
          'تعذّر إنشاء Web Worker في هذا البروتوكول (مثل file://).',
          'Could not create Web Worker in this protocol (such as file://).'
        ));
        return null;
      }
    }

    function sendWorkerRequest(payload, loadingAr, loadingEn) {
      const w = ensureWorker();
      if (!w) return;
      clearWatchdog();
      const id = ++state.reqSeq;
      state.pendingReqId = id;
      state.workerLoading = true;
      setEngineBadge('loading', loadingAr, loadingEn);
      setLoadingBar(true, loadingAr, loadingEn);

      // لا نمرّر أي ميزانية من الواجهة؛ المحرّك يطبّق ميزانياته الثابتة الآمنة
      const message = payload.type === 'warmup'
        ? { id, type: 'warmup' }
        : { id, type: 'trace', source: String(payload.source || '') };

      const timeout = state.editorLanguage === 'python' && !state.workerReady ? PYTHON_BOOT_TIMEOUT_MS : UI_TIMEOUT_MS;
      state.watchdogTimer = setTimeout(() => {
        if (state.pendingReqId !== id) return;
        terminateWorker('timeout');
        handleWorkerFailure(makeInternalError(
          'TRACE_UI_TIMEOUT',
          'انتهت مهلة الانتظار (' + (timeout / 1000) + ' ثوانٍ) وتم إنهاء المحرّك.',
          'The ' + (timeout / 1000) + '-second time limit was exceeded and the worker was terminated.'
        ));
      }, timeout);

      w.postMessage(message);
    }

    function warmupEngine() {
      if (!EDITOR_LANGUAGES[state.editorLanguage].runtime) return;
      if (state.workerReady || state.workerLoading) return;
      sendWorkerRequest({ type: 'warmup' }, 'جارٍ تحميل المحرك...', 'Loading engine...');
    }

    function runTrace() {
      if (!EDITOR_LANGUAGES[state.editorLanguage].runtime) return;
      invalidateRun();
      const input = $('tpCodeInput');
      state.source = input ? input.value : state.source;
      renderAll();
      sendWorkerRequest(
        { type: 'trace', source: state.source },
        state.workerReady ? 'جارٍ تنفيذ التتبّع...' : 'جارٍ تحميل المحرك...',
        state.workerReady ? 'Running trace...' : 'Loading engine...'
      );
    }

    /* ---------- تزامن المحرر المرقّم والتلوين الخفيف ---------- */
    function syncEditorOverlay() {
      const input = $('tpCodeInput');
      const gutter = $('tpGutter');
      const layer = $('tpHighlightLayer');
      if (!input || !gutter || !layer) return;
      const text = input.value.replace(/\r\n?/g, '\n');
      state.source = text;
      state.editorDrafts[state.editorLanguage] = text;
      const lines = text.split('\n');
      const nums = [];
      const highlighted = [];
      for (let i = 0; i < lines.length; i++) {
        nums.push(String(i + 1));
        highlighted.push(state.editorLanguage === 'javascript' ? highlightJavaScriptLine(lines[i]) : esc(lines[i]));
      }
      gutter.textContent = nums.join('\n');
      layer.innerHTML = highlighted.join('\n') + '\n';
      layer.scrollTop = input.scrollTop;
      layer.scrollLeft = input.scrollLeft;
      gutter.scrollTop = input.scrollTop;
    }

    function jumpToLine(lineNum) {
      const targetLine = Math.max(1, Number(lineNum) || 1);
      const input = $('tpCodeInput');
      if (input) {
        const lines = input.value.replace(/\r\n?/g, '\n').split('\n');
        let offset = 0;
        for (let i = 0; i < Math.min(targetLine - 1, lines.length); i++) {
          offset += lines[i].length + 1;
        }
        input.focus();
        input.setSelectionRange(offset, offset + (lines[targetLine - 1] || '').length);
      }
      const row = $('tpLinesList') && $('tpLinesList').querySelector(`[data-tp-line="${targetLine}"]`);
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    }

    /* ---------- رسم العناصر ---------- */
    function renderStaticCopy() {
      if ($('navTraceLabel')) $('navTraceLabel').textContent = tr('محاكي الكود', 'Code simulator');
      if ($('tpBadgeShort')) $('tpBadgeShort').textContent = tr('تنفيذ محلي', 'Local execution');
      if ($('tpEyebrow')) {
        $('tpEyebrow').textContent = tr(
          'يُنفَّذ الكود محلياً داخل بيئة معزولة بجهازك فقط، ولا يُرسل لأي خادم',
          'Code runs locally inside an isolated sandbox on your device only, and is never sent to any server'
        );
      }
      if ($('tpTitle')) $('tpTitle').textContent = tr('محاكي الكود التفاعلي', 'Interactive Code Simulator');
      if ($('tpStartersLabel')) $('tpStartersLabel').textContent = tr('أمثلة البدء (JavaScript):', 'Starter examples (JavaScript):');
      if ($('tpStarterPills')) $('tpStarterPills').setAttribute('aria-label', tr('أمثلة بدء JavaScript', 'JavaScript starter examples'));
      if ($('tpRunBtn')) $('tpRunBtn').innerHTML = ico('play') + ' ' + esc(tr('شغّل', 'Run'));
      if ($('tpResetExampleBtn')) $('tpResetExampleBtn').textContent = tr('إعادة المثال', 'Reset example');
      if ($('tpClearBtn')) $('tpClearBtn').textContent = tr('مسح', 'Clear');
      renderEditorLanguage();
      if ($('tpLinesPanel')) $('tpLinesPanel').setAttribute('aria-label', tr('تتبّع أسطر الكود', 'Code line execution tracker'));
      if ($('tpStageTitle')) $('tpStageTitle').textContent = tr('مشهد الخطوة والمتغيرات', 'Step Stage & Variables');
      if ($('tpControls')) $('tpControls').setAttribute('aria-label', tr('أدوات تشغيل الخطوات', 'Step playback controls'));
      if ($('tpPrevBtn')) $('tpPrevBtn').innerHTML = ico('step-back', true) + ' ' + esc(tr('السابقة', 'Previous'));
      if ($('tpNextBtn')) $('tpNextBtn').innerHTML = esc(tr('التالية', 'Next')) + ' ' + ico('step-forward', true);
      if ($('tpRestartBtn')) $('tpRestartBtn').innerHTML = ico('rotate-ccw') + ' ' + esc(tr('إعادة', 'Reset'));
      if ($('tpSliderLabel')) $('tpSliderLabel').textContent = tr('شريط التنقّل بين الخطوات', 'Step scrubber');
      if ($('tpSpeedGroup')) $('tpSpeedGroup').setAttribute('aria-label', tr('سرعة التشغيل', 'Playback speed'));
      if ($('tpSceneCaption')) $('tpSceneCaption').textContent = tr('قيم في ذاكرة البرنامج', 'VALUES IN PROGRAM MEMORY');
      if ($('tpVarsLabel')) $('tpVarsLabel').textContent = tr('المتغيرات في هذه الخطوة', 'Variables at this step');
      if ($('tpDiagJumpBtn')) $('tpDiagJumpBtn').textContent = tr('انتقل إلى السطر', 'Jump to line');
      updatePlayButtonLabel();
      renderStarterPills();
    }

    function updatePlayButtonLabel() {
      const btn = $('tpPlayBtn');
      if (!btn) return;
      btn.innerHTML = state.playing
        ? ico('pause') + ' ' + esc(tr('إيقاف مؤقت', 'Pause'))
        : ico('play') + ' ' + esc(tr('تشغيل تلقائي', 'Auto play'));
      btn.setAttribute('aria-pressed', String(state.playing));
    }

    function renderStarterPills() {
      const wrap = $('tpStarterPills');
      if (!wrap) return;
      const lang = getLang();
      wrap.innerHTML = STARTER_EXAMPLES.map(ex => {
        const active = ex.id === state.activeExampleId;
        return `<button class="flow-lesson-pill${active ? ' is-active' : ''}" type="button" data-tp-example="${esc(ex.id)}" aria-pressed="${active ? 'true' : 'false'}" title="${esc(ex.desc[lang])}"><span class="pill-num" dir="ltr">${esc(ex.num)}</span><span>${esc(ex.title[lang])}</span></button>`;
      }).join('');
    }

    function renderValueHTML(desc) {
      if (!desc) return `<code class="tp-val-code" dir="ltr">—</code>`;
      if (desc.kind === 'array') {
        const cells = desc.items.length
          ? desc.items.map(it => `<div class="tp-array-cell"><small>${it.index}</small><span>${esc(it.text)}</span></div>`).join('')
          : `<span class="tp-trunc-note">${esc(tr('مصفوفة فارغة []', 'Empty array []'))}</span>`;
        const trunc = desc.truncated
          ? `<div class="tp-trunc-note">${esc(tr(`+ ${desc.remaining} عنصر مخفي (الإجمالي ${desc.length})`, `+ ${desc.remaining} hidden items (total ${desc.length})`))}</div>`
          : '';
        return `<div class="tp-array-wrap" dir="ltr"><div class="tp-array-cells">${cells}</div>${trunc}</div>`;
      }
      if (desc.kind === 'map' || desc.kind === 'object') {
        const rows = desc.entries.length
          ? desc.entries.map(en => `<div class="tp-map-row"><span class="tp-map-key">${esc(en.key)}</span><span class="tp-val-arrow" aria-hidden="true">→</span><span class="tp-map-val">${esc(en.value)}</span></div>`).join('')
          : `<span class="tp-trunc-note">${esc(desc.kind === 'map' ? tr('قاموس Map فارغ', 'Empty Map') : tr('كائن فارغ {}', 'Empty object {}'))}</span>`;
        const trunc = desc.truncated
          ? `<div class="tp-trunc-note">${esc(tr(`+ ${desc.remaining} عنصر مخفي`, `+ ${desc.remaining} hidden entries`))}</div>`
          : '';
        return `<div class="tp-map-wrap" dir="ltr"><div class="tp-map-cells">${rows}</div>${trunc}</div>`;
      }
      return `<code class="tp-val-code" dir="ltr">${esc(desc.text)}</code>`;
    }

    function renderDiagnosticCard(diag) {
      const card = $('tpDiagCard');
      if (!card) return;
      if (!diag) {
        card.hidden = true;
        return;
      }
      const cat = ['syntax', 'unsupported', 'budget', 'runtime'].includes(diag.category) ? diag.category : 'runtime';
      card.className = `exec-diag-card panel is-${cat}`;
      card.hidden = false;

      const catLabels = {
        syntax: tr('خطأ صياغة', 'Syntax error'),
        unsupported: tr('صياغة غير مدعومة', 'Unsupported syntax'),
        budget: tr('تجاوز الميزانية', 'Budget limit reached'),
        runtime: tr('خطأ وقت التشغيل', 'Runtime error')
      };
      $('tpDiagBadge').textContent = '! ' + (catLabels[cat] || catLabels.runtime);
      $('tpDiagLoc').textContent = `L${diag.line}:${diag.col}`;
      $('tpDiagMsg').textContent = getLang() === 'en' ? diag.messageEn : diag.messageAr;
      const hint = getLang() === 'en' ? diag.hintEn : diag.hintAr;
      $('tpDiagHint').textContent = hint || '';
      $('tpDiagHint').hidden = !hint;
      $('tpDiagJumpBtn').dataset.jumpLine = String(diag.line);
    }

    function renderLinesPanel(vm) {
      const list = $('tpLinesList');
      if (!list) return;
      const lines = state.source.replace(/\r\n?/g, '\n').split('\n');
      const activeLine = vm.hasSteps ? vm.line : (vm.diagnostic ? vm.diagnostic.line : -1);
      const isErrLine = vm.event === 'error' || (!vm.hasSteps && !!vm.diagnostic);

      list.innerHTML = lines.map((line, idx) => {
        const ln = idx + 1;
        const isActive = ln === activeLine;
        const cls = 'tp-line-row' + (isActive ? (isErrLine ? ' is-error' : ' is-active') : '');
        const marker = isActive ? (isErrLine ? '!' : '▶') : '';
        const ariaCurrent = isActive ? ' aria-current="step"' : '';
        return `<div class="${cls}" data-tp-line="${ln}"${ariaCurrent}><span class="tp-line-marker" aria-hidden="true">${marker}</span><span class="tp-line-num">${ln}</span><span class="tp-line-code">${highlightJavaScriptLine(line)}</span></div>`;
      }).join('');

      const activeBadge = $('tpActiveLineBadge');
      if (activeBadge) {
        if (vm.hasSteps) {
          activeBadge.hidden = false;
          activeBadge.innerHTML = ico('play') + ' ' + esc(tr(`السطر ${vm.line}`, `Line ${vm.line}`));
        } else {
          activeBadge.hidden = true;
        }
      }

      if (activeLine > 0) {
        const activeRow = list.querySelector(`[data-tp-line="${activeLine}"]`);
        if (activeRow) {
          activeRow.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      }
    }

    function renderScene(vm, animate) {
      const sec = $('tpSceneSection');
      if (!sec) return;
      const model = buildSceneModel(vm);
      sec.hidden = false;
      const cap = $('tpSceneCaption');
      if (cap) cap.title = model.caption;
      const arrive = on => (animate && on ? ' tp-motion-arrive' : '');
      $('tpScene').innerHTML = model.boxes.length ? model.boxes.map(b => {
        const cls = 'data-box tp-sbox' + (b.changed ? ' active' : '') + (b.pending ? ' is-pending' : '') + (b.isNew ? ' is-new' : '');
        const ghost = b.from != null ? `<s class="tp-ghost">${esc(b.from)}</s>` : '';
        let inner;
        if (b.items) {
          inner = '<div class="tp-cells" dir="ltr">' + (b.items.length ? b.items.map((it, i) =>
            `<div class="array-cell${b.changedCells.includes(i) ? ' selected' + arrive(true) : ''}"><small>${it.index}</small><b>${esc(it.text)}</b></div>`).join('') : '<span class="tp-trunc-note">[]</span>') +
            (b.remaining ? `<span class="tp-trunc-note">+${b.remaining}</span>` : '') + '</div>';
        } else if (b.entries) {
          inner = '<div class="tp-srows" dir="ltr">' + (b.entries.length ? b.entries.map(e =>
            `<div class="tp-srow${b.changedKeys.includes(e.key) ? ' is-hot' + arrive(true) : ''}"><span>${esc(e.key)}</span><i aria-hidden="true">→</i><b>${esc(e.value)}</b></div>`).join('') : '<span class="tp-trunc-note">{}</span>') + '</div>';
        } else {
          inner = `${ghost}<b>${b.pending ? '·' : esc(b.text)}</b>`;
        }
        return `<div class="${cls}${arrive(b.changed || b.isNew)}"><label>${esc(b.name)}</label>${inner}</div>`;
      }).join('') : `<span class="tp-trunc-note">${esc(tr('لا قيم في الذاكرة بعد.', 'No values in memory yet.'))}</span>`;
      const term = $('tpSceneTerm');
      term.hidden = !model.terminal.length;
      term.innerHTML = model.terminal.map((t, i) => {
        const cur = model.printed != null && i === model.terminal.length - 1;
        return `<div class="tp-sterm-line${cur ? ' is-hot' + arrive(true) : ''}"><span>&gt;</span> ${esc(t.text)}</div>`;
      }).join('');
    }

    function renderWritingGuide() {
      const langId = state.editorLanguage;
      const hint = getWritingHint(langId, state.source, state.trace?.diagnostic);
      $('tpWritingLabel').textContent = tr('ساعدني أكتب', 'Help me write');
      $('tpInsertPrint').textContent = tr('أدرج أمر طباعة', 'Insert a print statement');
      $('tpWritingHint').textContent = tr(hint.ar, hint.en);
    }

    function renderEditorLanguage() {
      const lang = EDITOR_LANGUAGES[state.editorLanguage];
      $('tpLanguageLabel').textContent = tr('لغة الكود', 'Code language');
      $('tpLanguage').value = state.editorLanguage;
      $('tpEditorFilename').textContent = lang.filename;
      $('tpCodeCardTitle').textContent = tr('محرّر كود ' + lang.label, lang.label + ' Code Editor');
      $('tpCodeInputLabel').textContent = $('tpCodeCardTitle').textContent;
      $('tpOutputLabel').textContent = state.editorLanguage === 'python'
        ? tr('لوحة الناتج (print)', 'Console output (print)')
        : tr('لوحة الناتج (console.log)', 'Console output (console.log)');
      $('tpRuntimeNote').textContent = state.editorLanguage === 'python'
        ? tr('تشغيل Python محلي: أعداد، شروط، حلقات وطباعة. بدون استيراد مكتبات أو دوال مخصّصة.',
          'Local Python: numbers, conditions, loops and print. No imports or custom functions.')
        : lang.runtime ? tr('الكتابة والتشغيل متاحان', 'Writing and execution available')
        : tr('الكتابة متاحة للمعاينة؛ التشغيل غير متاح بعد.', 'Writing preview only; execution is not available yet.');
      $('tpRunBtn').disabled = !lang.runtime;
      $('tpStarterPills').hidden = state.editorLanguage !== 'javascript';
      $('tpStartersLabel').hidden = state.editorLanguage !== 'javascript';
      renderWritingGuide();
    }

    function setEditorLanguage(next) {
      if (!Object.hasOwn(EDITOR_LANGUAGES, next) || next === state.editorLanguage) return;
      const input = $('tpCodeInput');
      state.editorDrafts[state.editorLanguage] = input.value;
      invalidateRun();
      terminateWorker('language-changed');
      state.editorLanguage = next;
      input.value = state.editorDrafts[next];
      syncEditorOverlay();
      renderEditorLanguage();
      if (EDITOR_LANGUAGES[next].runtime) {
        if (state.workerReady) setEngineBadge('ready', 'المحرك جاهز', 'Engine ready');
        else warmupEngine();
      } else {
        setEngineBadge('idle', 'الكتابة فقط', 'Writing only');
      }
      renderAll();
    }

    function renderAll(animateStep = false) {
      const vm = buildStepViewModel(state.trace, state.stepIndex, state.source);
      renderFlow(vm);
      renderWritingGuide();

      // 1. بطاقة التشخيص (تظهر للأخطاء وتجاوز الميزانية مع إبقاء الخطوات الجزئية متاحة)
      renderDiagnosticCard(vm.diagnostic);

      // 2. لوحة الأسطر المرقّمة والسطر النشط
      renderLinesPanel(vm);

      // 3. عدّاد الخطوات ومستوى الاستدعاء (depth)
      $('tpStepCounter').textContent = tr(
        `الخطوة ${vm.stepNumber} من ${vm.totalSteps}`,
        `Step ${vm.stepNumber} of ${vm.totalSteps}`
      );

      const depthBadge = $('tpDepthBadge');
      const depthBars = $('tpDepthBars');
      const depthText = $('tpDepthText');
      if (depthBadge && depthBars && depthText) {
        depthBadge.classList.toggle('is-nested', vm.depth > 0);
        depthBars.textContent = vm.depth > 0 ? '▸'.repeat(Math.min(vm.depth, 6)) : '▪';
        depthText.textContent = vm.depth > 0
          ? tr(`المستوى ${vm.depth}${vm.fn ? ' · دالة ' + vm.fn : ''}`, `Depth ${vm.depth}${vm.fn ? ' · fn ' + vm.fn : ''}`)
          : tr('المستوى 0 (عام)', 'Depth 0 (global)');
      }

      // 4. أزرار المشغّل والشريط
      const disabled = !vm.hasSteps;
      $('tpPlayBtn').disabled = disabled;
      $('tpPrevBtn').disabled = disabled || vm.stepIndex <= 0;
      $('tpNextBtn').disabled = disabled || vm.stepIndex >= vm.totalSteps - 1;
      $('tpRestartBtn').disabled = disabled || vm.stepIndex === 0;
      const slider = $('tpStepSlider');
      slider.disabled = disabled || vm.totalSteps <= 1;
      slider.min = '1';
      slider.max = String(Math.max(1, vm.totalSteps));
      slider.value = String(Math.max(1, vm.stepNumber));
      slider.setAttribute('aria-valuetext', tr(`الخطوة ${vm.stepNumber} من ${vm.totalSteps}`, `Step ${vm.stepNumber} of ${vm.totalSteps}`));

      // 5. شريط الحدث الحالي
      const banner = $('tpEventBanner');
      if (vm.hasSteps) {
        banner.hidden = false;
        const chip = $('tpEventChip');
        const eventMeta = {
          line: { cls: '', icon: vm.vars.some(isScalarChange) ? 'refresh-cw' : 'play', label: vm.vars.some(isScalarChange) ? tr('تغيّر القيمة', 'Value change') : tr('سطر', 'Line') },
          call: { cls: 'is-call', icon: 'arrow-up-right', label: tr(`استدعاء ${vm.fn || ''}`, `Call ${vm.fn || ''}`) },
          return: { cls: 'is-return', icon: 'corner-down-left', label: tr(`إرجاع ${vm.returnValue ? vm.returnValue.text : ''}`, `Return ${vm.returnValue ? vm.returnValue.text : ''}`) },
          output: { cls: '', icon: 'printer', label: tr('طباعة', 'Output') },
          error: { cls: 'is-error', icon: 'circle-alert', label: tr('خطأ تشغيل', 'Runtime error') }
        }[vm.event] || { cls: '', label: vm.event };
        chip.className = 'tp-event-chip ' + eventMeta.cls;
        chip.innerHTML = (eventMeta.icon ? ico(eventMeta.icon) + ' ' : '') + esc(eventMeta.label);
        $('tpEventCode').textContent = [`L${vm.line}`, vm.lineCode].filter(Boolean).join(' · ');
      } else {
        banner.hidden = true;
      }

      // 6. حالة الفراغ مقابل المتغيرات والناتج
      const emptyEl = $('tpEmptyState');
      const varsSec = $('tpVarsSection');
      const outSec = $('tpOutputSection');
      if (!vm.hasSteps) {
        emptyEl.hidden = false;
        if (vm.diagnostic) {
          emptyEl.innerHTML = `<button type="button" class="btn btn-soft mini-btn tp-review-diag-btn" id="tpReviewDiagBtn"><svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${esc(tr('راجع التشخيص', 'Review diagnostic'))}</span></button>`;
          const revBtn = $('tpReviewDiagBtn');
          if (revBtn) {
            revBtn.addEventListener('click', () => {
              const card = $('tpDiagCard');
              if (card) {
                card.setAttribute('tabindex', '-1');
                card.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                card.focus({ preventScroll: true });
              }
            });
          }
        } else {
          emptyEl.textContent = EDITOR_LANGUAGES[state.editorLanguage].runtime
            ? tr('اضغط «شغّل» لبدء تتبّع الكود خطوة بخطوة.', 'Click Run to start tracing the code step by step.')
            : tr('تقدر تكتب كود ' + EDITOR_LANGUAGES[state.editorLanguage].label + ' هنا، لكن التشغيل قيد التطوير.', 'You can write ' + EDITOR_LANGUAGES[state.editorLanguage].label + ' here, but its execution is still in development.');
        }
        if ($('tpSceneSection')) $('tpSceneSection').hidden = true;
        varsSec.hidden = true;
        outSec.hidden = true;
        return;
      }

      emptyEl.hidden = true;
      varsSec.hidden = false;
      renderScene(vm, animateStep);
      const varsGrid = $('tpVarsGrid');
      if (!vm.vars.length) {
        varsGrid.innerHTML = `<div class="tp-empty-state">${esc(tr('لا توجد متغيرات مهيّأة بعد في هذه الخطوة.', 'No initialized variables yet at this step.'))}</div>`;
      } else {
        varsGrid.innerHTML = vm.vars.map(v => {
          const stateCls = v.changed ? 'is-changed' : (v.isPending ? 'is-pending' : '');
          const badgeText = v.changed == null || v.after.kind === 'unavailable' ? '—' : v.changed
            ? tr('Δ تغيّر', 'Δ Changed')
            : (v.isPending ? tr('… بانتظار', '… Pending') : tr('= ثابت', '= Steady'));
          let bodyHTML = '';
          if (v.changed && v.after.kind !== 'array' && v.after.kind !== 'map' && v.after.kind !== 'object') {
            bodyHTML = `<div class="if-var-diff">` +
              `<div class="if-val-slot"><small>${esc(tr('قبل', 'Before'))}</small>${renderValueHTML(v.before)}</div>` +
              `<span class="tp-val-arrow" aria-hidden="true">→</span>` +
              `<div class="if-val-slot${animateStep && isScalarChange(v) ? ' tp-motion-arrive' : ''}"><small>${esc(tr('بعد', 'After'))}</small>${renderValueHTML(v.after)}</div>` +
              `</div>`;
          } else if (v.changed) {
            bodyHTML = `<div class="tp-array-wrap">` +
              `<div class="tp-trunc-note">${esc(tr('قبل:', 'Before:'))} <code dir="ltr">${esc(v.before.text)}</code></div>` +
              renderValueHTML(v.after) +
              `</div>`;
          } else {
            bodyHTML = `<div class="if-var-steady">${renderValueHTML(v.after)}</div>`;
          }
          return `<div class="if-var-card ${stateCls}" data-tp-var="${esc(v.name)}">` +
            `<div class="if-var-head">` +
            `<div class="tp-var-head-left"><span class="if-var-name" dir="ltr">${esc(v.name)}</span><span class="tp-var-scope" dir="ltr">${esc(v.scope)}</span></div>` +
            `<span class="if-state-badge ${stateCls}">${esc(badgeText)}</span>` +
            `</div>` +
            `<div class="if-var-body">${bodyHTML}</div>` +
            `</div>`;
        }).join('');
      }

      // 7. لوحة الناتج (تُظهر فقط المخرجات التي وصل إليها التنفيذ فعلياً)
      outSec.hidden = false;
      const consoleBox = $('tpConsoleBox');
      if (!vm.outputs.length) {
        consoleBox.innerHTML = `<div class="tp-console-empty">${esc(tr('لا يوجد ناتج مطبوع حتى هذه الخطوة.', 'No output printed up to this step.'))}</div>`;
      } else {
        consoleBox.innerHTML = vm.outputs.map((o, index) => {
          const current = vm.printedNow && index === vm.outputs.length - 1;
          const cls = current ? ' tp-current-print' + (animateStep ? ' tp-motion-arrive' : '') : '';
          return `<div class="tp-console-line${cls}"><span class="tp-console-ln">${current ? '▸ ' : ''}L${o.line}</span><span>${esc(o.text)}</span></div>`;
        }).join('');
      }
    }

    function stepTo(nextIdx, intent) {
      if (!state.trace || !state.trace.steps.length) return;
      const previous = state.stepIndex;
      const maxIdx = state.trace.steps.length - 1;
      state.stepIndex = Math.max(0, Math.min(maxIdx, nextIdx));
      if (state.stepIndex >= maxIdx && state.playing) {
        stopAutoPlay();
      }
      renderAll(shouldAnimateStep(intent, previous, state.stepIndex, prefersReducedMotion()));
    }

    function toggleAutoPlay() {
      if (!state.trace || !state.trace.steps.length) return;
      if (state.playing) {
        stopAutoPlay();
        return;
      }
      if (state.stepIndex >= state.trace.steps.length - 1) {
        state.stepIndex = 0;
        renderAll();
      }
      state.playing = true;
      updatePlayButtonLabel();
      state.playTimer = setInterval(() => {
        if (!state.trace || state.stepIndex >= state.trace.steps.length - 1) {
          stopAutoPlay();
          return;
        }
        stepTo(state.stepIndex + 1, 'advance');
      }, state.speedMs);
    }

    function selectExample(exId) {
      if (state.editorLanguage !== 'javascript') {
        invalidateRun();
        $('tpCodeInput').value = EDITOR_LANGUAGES[state.editorLanguage].initial;
        syncEditorOverlay();
        renderAll();
        return;
      }
      const found = STARTER_EXAMPLES.find(e => e.id === exId) || STARTER_EXAMPLES[0];
      invalidateRun();
      state.activeExampleId = found.id;
      state.source = found.code;
      state.trace = null;
      state.stepIndex = 0;
      const input = $('tpCodeInput');
      if (input) input.value = found.code;
      syncEditorOverlay();
      renderStarterPills();
      renderAll();
    }

    /* ---------- إدارة فتح/إغلاق القسم وإنهاء Worker عند المغادرة ---------- */
    const otherViewIds = ['homeDashboardView', 'learningPathView', 'lessonLayout', 'flowStudioView', 'executionView'];

    function openTraceView(opts) {
      const options = opts || {};
      if (typeof stopPlayback === 'function') {
        try { stopPlayback(); } catch (_e) {}
      }
      state.active = true;
      otherViewIds.forEach(id => {
        const el = $(id);
        if (el) el.hidden = true;
      });
      if ($('modeBar')) $('modeBar').hidden = false;
      rootView.hidden = false;

      document.querySelectorAll('#modeBar .mode-tab').forEach(btn => {
        const on = btn === navBtn;
        btn.classList.toggle('is-active', on);
        if (on) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      if (options.updateHash !== false && location.hash !== '#trace') {
        try {
          if (options.replaceHash) history.replaceState(null, '', '#trace');
          else history.pushState(null, '', '#trace');
        } catch (_e) {
          location.hash = '#trace';
        }
      }

      renderStaticCopy();
      syncEditorOverlay();
      renderAll();
      warmupEngine();

      if (options.scroll !== false) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      if (options.focusTarget !== false) {
        requestAnimationFrame(() => {
          const title = $('tpTitle');
          if (title && typeof title.focus === 'function') title.focus({ preventScroll: true });
        });
      }
    }

    function closeTraceView(reason) {
      if (!state.active && rootView.hidden && !state.worker) return;
      state.active = false;
      stopAutoPlay();
      rootView.hidden = true;
      navBtn.classList.remove('is-active');
      navBtn.removeAttribute('aria-current');
      terminateWorker(reason || 'leave');
      stopFlowWorker();
      if (flowStatus === 'loading') flowStatus = 'unavailable';
    }

    /* ---------- ربط الأحداث ---------- */
    navBtn.addEventListener('click', e => {
      e.stopPropagation();
      openTraceView({ focusTarget: true });
    });

    // أي نقرة على تبويب آخر في modeBar تغلق محاكي الكود وتنهي الـ Worker فوراً
    const modeBar = $('modeBar');
    if (modeBar) {
      modeBar.addEventListener('click', e => {
        const otherTab = e.target.closest('.mode-tab[data-view]');
        if (otherTab) closeTraceView('tab-switch');
      });
    }

    // مراقبة إظهار أي قسم آخر برمجياً (مثل فتح درس من المسار) لإغلاق المحاكي وإنهاء Worker
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver(() => {
        if (!state.active) return;
        const anyOtherVisible = otherViewIds.some(id => {
          const el = $(id);
          return el && !el.hidden;
        });
        if (anyOtherVisible) {
          closeTraceView('other-view-opened');
        }
      });
      otherViewIds.forEach(id => {
        const el = $(id);
        if (el) obs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
      });
    }

    window.addEventListener('hashchange', () => {
      if (location.hash === '#trace') {
        openTraceView({ updateHash: false, focusTarget: false });
      } else if (state.active) {
        closeTraceView('hashchange');
      }
    });

    window.addEventListener('beforeunload', () => terminateWorker('unload'));

    document.addEventListener('khatwa:ui-change', () => {
      renderStaticCopy();
      renderAll();
    });

    $('tpStarterPills').addEventListener('click', e => {
      const btn = e.target.closest('[data-tp-example]');
      if (!btn) return;
      selectExample(btn.dataset.tpExample);
    });

    $('tpRunBtn').addEventListener('click', runTrace);

    $('tpResetExampleBtn').addEventListener('click', () => {
      selectExample(state.activeExampleId);
    });

    $('tpClearBtn').addEventListener('click', () => {
      invalidateRun();
      state.source = '';
      state.trace = null;
      state.stepIndex = 0;
      const input = $('tpCodeInput');
      if (input) {
        input.value = '';
        input.focus();
      }
      syncEditorOverlay();
      renderAll();
    });

    const codeInput = $('tpCodeInput');
    $('tpLanguage').addEventListener('change', e => setEditorLanguage(e.currentTarget.value));
    $('tpInsertPrint').addEventListener('click', () => {
      const start = codeInput.selectionStart;
      const end = codeInput.selectionEnd;
      const prefix = start > 0 && codeInput.value[start - 1] !== '\n' ? '\n' : '';
      const suffix = end < codeInput.value.length && codeInput.value[end] !== '\n' ? '\n' : '';
      codeInput.setRangeText(prefix + EDITOR_LANGUAGES[state.editorLanguage].print + suffix, start, end, 'end');
      codeInput.dispatchEvent(new Event('input', { bubbles: true }));
      codeInput.focus();
    });
    codeInput.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.isComposing && EDITOR_LANGUAGES[state.editorLanguage].runtime) {
        e.preventDefault();
        runTrace();
      }
    });
    codeInput.addEventListener('input', () => {
      invalidateRun();
      state.source = codeInput.value;
      syncEditorOverlay();
      renderAll();
    });
    codeInput.addEventListener('scroll', () => {
      const layer = $('tpHighlightLayer');
      const gutter = $('tpGutter');
      if (layer) {
        layer.scrollTop = codeInput.scrollTop;
        layer.scrollLeft = codeInput.scrollLeft;
      }
      if (gutter) gutter.scrollTop = codeInput.scrollTop;
    });

    $('tpPlayBtn').addEventListener('click', toggleAutoPlay);
    $('tpPrevBtn').addEventListener('click', () => { stopAutoPlay(); stepTo(state.stepIndex - 1); });
    $('tpNextBtn').addEventListener('click', () => { stopAutoPlay(); stepTo(state.stepIndex + 1, 'advance'); });
    $('tpRestartBtn').addEventListener('click', () => { stopAutoPlay(); stepTo(0); });

    $('tpStepSlider').addEventListener('input', e => {
      stopAutoPlay();
      stepTo((Number(e.target.value) || 1) - 1);
    });

    $('tpSpeedGroup').addEventListener('click', e => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      const ms = Number(btn.dataset.speed);
      if (!Number.isFinite(ms) || ms <= 0) return;
      state.speedMs = ms;
      $('tpSpeedGroup').querySelectorAll('.tp-speed-btn').forEach(b => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      if (state.playing) {
        stopAutoPlay();
        toggleAutoPlay();
      }
    });

    $('tpDiagJumpBtn').addEventListener('click', e => {
      jumpToLine(Number(e.currentTarget.dataset.jumpLine) || 1);
    });

    // اختصارات لوحة المفاتيح للخطوات (دون اعتراض الكتابة داخل المحرّر)
    rootView.addEventListener('keydown', e => {
      if (!state.active || !state.trace || !state.trace.steps.length) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      const isRtl = document.documentElement.dir !== 'ltr';
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stopAutoPlay();
        stepTo(state.stepIndex + (isRtl ? -1 : 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stopAutoPlay();
        stepTo(state.stepIndex + (isRtl ? 1 : -1));
      }
    });

    // التهيئة الأولية
    codeInput.value = state.source;
    renderStaticCopy();
    syncEditorOverlay();
    renderAll();

    if (location.hash === '#trace' || globalScope.__khatwaInitialHash === '#trace') {
      openTraceView({ updateHash: true, replaceHash: true, focusTarget: false });
    }

    return {
      open: openTraceView,
      close: closeTraceView,
      run: runTrace,
      selectExample,
      stepTo,
      getStats: () => Object.assign({ isWorkerAlive: !!state.worker, active: state.active }, state.stats)
    };
  }

  const exportsObj = {
    UI_TIMEOUT_MS,
    STARTER_EXAMPLES,
    EDITOR_LANGUAGES,
    getWritingHint,
    esc,
    ico,
    highlightJavaScriptLine,
    describeValue,
    normalizeWorkerResponse,
    buildStepViewModel,
    buildSceneModel,
    buildFlowOverlay,
    shouldAnimateStep,
    isScalarChange
  };

  if (isNode) {
    module.exports = exportsObj;
  } else {
    const controller = initBrowserUI();
    globalScope.KhatwaTracePlayer = Object.assign({}, exportsObj, controller || {});
  }
})(typeof self !== 'undefined' ? self : globalThis);
