/* خُطوة — محرّك تتبّع تنفيذ JavaScript خطوة بخطوة داخل QuickJS (WASM) في Web Worker بدون واجهة متصفح */
(function khatwaTraceWorkerFactory(globalScope) {
  'use strict';

  const isNode = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
  const isDedicatedWorker = !isNode && typeof self !== 'undefined' && typeof importScripts === 'function';

  const DEFAULT_BUDGETS = Object.freeze({
    maxSteps: 2000,
    timeoutMs: 1500,
    memoryLimitBytes: 32 * 1024 * 1024, // 32 MB
    maxStackSizeBytes: 256 * 1024,      // 256 KB
    maxOutputBytes: 10 * 1024,          // 10 KB
    maxArrayItems: 200,
    maxObjectKeys: 50,
    maxSnapshotDepth: 4,
    maxStringLength: 2000,
    maxCallDepth: 100                   // أعمق استدعاء مسموح قبل أن يقترب مكدّس QuickJS من الانهيار
  });

  /* حدود دنيا وعليا صارمة لأي ميزانية يمرّرها المستدعي (الصفحة): القيم غير الرقمية تعود للافتراضي */
  const BUDGET_LIMITS = Object.freeze({
    maxSteps: [1, 20000],
    timeoutMs: [50, 4000],                          // أقل من مهلة الواجهة (5 ثوانٍ)
    memoryLimitBytes: [1024 * 1024, 64 * 1024 * 1024],
    maxStackSizeBytes: [32 * 1024, 512 * 1024],
    maxOutputBytes: [64, 64 * 1024],
    maxArrayItems: [1, 500],
    maxObjectKeys: [1, 100],
    maxSnapshotDepth: [1, 6],
    maxStringLength: [16, 5000],
    maxCallDepth: [1, 300]
  });

  function sanitizeBudgets(custom) {
    const out = Object.assign({}, DEFAULT_BUDGETS);
    if (!custom || typeof custom !== 'object') return out;
    for (const key of Object.keys(BUDGET_LIMITS)) {
      if (!Object.prototype.hasOwnProperty.call(custom, key)) continue;
      const raw = custom[key];
      let n = NaN;
      if (typeof raw === 'number') n = raw;
      else if (typeof raw === 'string' && raw.trim() !== '') n = Number(raw);
      if (!Number.isFinite(n)) continue;
      const lo = BUDGET_LIMITS[key][0];
      const hi = BUDGET_LIMITS[key][1];
      out[key] = Math.min(hi, Math.max(lo, Math.floor(n)));
    }
    return out;
  }

  function makeDiagnostic(category, code, line, col, messageAr, messageEn, hintAr, hintEn, extra) {
    return Object.assign({
      category,
      code,
      line: Math.max(1, line || 1),
      col: Math.max(1, col || 1),
      messageAr,
      messageEn,
      hintAr: hintAr || '',
      hintEn: hintEn || ''
    }, extra || {});
  }

  function utf8ByteLength(str) {
    const s = String(str || '');
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(s).length;
    }
    let bytes = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code <= 0x7f) bytes += 1;
      else if (code <= 0x7ff) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; }
      else bytes += 3;
    }
    return bytes;
  }

  /* ---------- تحميل محوّل JavaScript الموجود في exec-worker.js و vendor/acorn.js ---------- */
  let execEngine = null;
  let acornParser = null;

  function loadExecDependencies() {
    if (execEngine && acornParser) return { execEngine, acornParser };
    if (isNode) {
      execEngine = require('./exec-worker.js');
      acornParser = require('./vendor/acorn.js');
    } else {
      if (!globalScope.KhatwaExecEngine && typeof importScripts === 'function') {
        importScripts('exec-worker.js');
      }
      if (!globalScope.acorn && typeof importScripts === 'function') {
        importScripts('vendor/acorn.js');
      }
      execEngine = globalScope.KhatwaExecEngine;
      acornParser = globalScope.acorn;
    }
    if (!execEngine || !execEngine.LanguageRegistry) {
      throw new Error('KhatwaExecEngine.LanguageRegistry is unavailable');
    }
    if (!acornParser || typeof acornParser.parse !== 'function') {
      throw new Error('vendor/acorn.js is unavailable');
    }
    return { execEngine, acornParser };
  }

  /* ---------- تحميل وحدة QuickJS WASM (singlefile sync) مع التخزين المؤقت ---------- */
  let quickjsPromise = null;

  async function loadQuickJS() {
    if (quickjsPromise) return quickjsPromise;
    quickjsPromise = (async () => {
      let variantUrl = './vendor/quickjs/variant/index.mjs';
      if (isNode) {
        const path = require('path');
        const { pathToFileURL } = require('url');
        variantUrl = pathToFileURL(path.join(__dirname, 'vendor', 'quickjs', 'variant', 'index.mjs')).href;
      }
      const modNs = await import(variantUrl);
      const variant = modNs.default || modNs;
      const moduleLoader = await variant.importModuleLoader();
      const wasmModule = await moduleLoader();
      const QuickJSFFI = await variant.importFFI();
      const ffi = new QuickJSFFI(wasmModule);
      return { wasmModule, ffi };
    })();
    return quickjsPromise;
  }

  /* ---------- اختيار معرّف داخلي لا يتصادم مع أي رمز في كود المستخدم ---------- */
  function pickInternalPrefix(source) {
    let prefix = '__kt_';
    let idx = 0;
    while (source.indexOf(prefix) !== -1) {
      idx += 1;
      prefix = '__kt' + idx + '_';
    }
    return prefix;
  }

  /* ---------- تحليل النطاقات وحقن التتبّع عبر قصّ النص بمواقع عُقد Acorn (بدون مولّد كود) ---------- */
  function collectBlockDeclarations(statements) {
    const names = [];
    const seen = Object.create(null);
    for (let i = 0; i < statements.length; i++) {
      const st = statements[i];
      if (!st) continue;
      if (st.type === 'VariableDeclaration') {
        for (let j = 0; j < st.declarations.length; j++) {
          const id = st.declarations[j].id;
          if (id && id.type === 'Identifier' && !seen[id.name]) {
            seen[id.name] = true;
            names.push(id.name);
          }
        }
      }
    }
    return names;
  }

  function buildSnapExpr(scopeChain) {
    const entries = [];
    const shadowed = Object.create(null);
    // من الأعمق للأوسع لاكتشاف المتغيرات المظلّلة مع الحفاظ على ترتيب التعريف
    for (let s = scopeChain.length - 1; s >= 0; s--) {
      const sc = scopeChain[s];
      for (let i = sc.vars.length - 1; i >= 0; i--) {
        const name = sc.vars[i];
        if (shadowed[name]) continue;
        shadowed[name] = true;
        entries.push('[' + JSON.stringify(sc.name) + ',' + JSON.stringify(name) + ',function(){return ' + name + ';}]');
      }
    }
    entries.reverse();
    return '[' + entries.join(',') + ']';
  }

  function instrumentSource(source, ast, prefix) {
    const rtName = prefix + 'rt';
    const edits = [];
    let seq = 0;

    function insert(pos, text, priority) {
      edits.push({ pos, priority: priority || 0, seq: seq++, text });
    }

    function locOf(node) {
      const start = (node && node.loc && node.loc.start) || { line: 1, column: 0 };
      return { line: start.line, col: start.column + 1 };
    }

    function endLocOf(node) {
      const end = (node && node.loc && node.loc.end) || { line: 1, column: 0 };
      return { line: end.line, col: end.column + 1 };
    }

    function wrapAsBlockIfNeeded(node, scopeChain) {
      if (!node) return;
      if (node.type === 'BlockStatement') {
        visitBlock(node, scopeChain);
        return;
      }
      insert(node.start, '{', -20);
      visitStatement(node, scopeChain);
      insert(node.end, ';}', 20);
    }

    function visitBlock(blockNode, parentChain) {
      const blockVars = collectBlockDeclarations(blockNode.body || []);
      const scopeName = parentChain.length ? parentChain[parentChain.length - 1].name : 'global';
      const nextChain = blockVars.length
        ? parentChain.concat([{ name: scopeName, vars: blockVars }])
        : parentChain;
      const body = blockNode.body || [];
      for (let i = 0; i < body.length; i++) {
        visitStatement(body[i], nextChain);
      }
    }

    function visitStatement(stmt, scopeChain) {
      if (!stmt) return;
      const { line, col } = locOf(stmt);
      const snap = buildSnapExpr(scopeChain);

      switch (stmt.type) {
        case 'FunctionDeclaration': {
          const fnName = (stmt.id && stmt.id.name) || 'anonymous';
          const paramNames = [];
          const seenP = Object.create(null);
          for (let i = 0; i < (stmt.params || []).length; i++) {
            const p = stmt.params[i];
            if (p && p.type === 'Identifier' && !seenP[p.name]) {
              seenP[p.name] = true;
              paramNames.push(p.name);
            }
          }
          const bodyVars = collectBlockDeclarations((stmt.body && stmt.body.body) || []);
          const fnScopeVars = paramNames.slice();
          for (let i = 0; i < bodyVars.length; i++) {
            if (!seenP[bodyVars[i]]) {
              seenP[bodyVars[i]] = true;
              fnScopeVars.push(bodyVars[i]);
            }
          }
          const fnChain = scopeChain.concat([{ name: fnName, vars: fnScopeVars }]);
          const entrySnap = buildSnapExpr(scopeChain.concat([{ name: fnName, vars: paramNames }]));
          const fullFnSnap = buildSnapExpr(fnChain);
          const endLoc = endLocOf(stmt);

          // إدراج الدخول والخروج داخل جسم الدالة (بعد '{' وقبل '}')
          insert(
            stmt.body.start + 1,
            rtName + '.enter(' + JSON.stringify(fnName) + ',' + line + ',' + col + ',' + entrySnap + ');try{',
            -10
          );
          const stmts = stmt.body.body || [];
          for (let i = 0; i < stmts.length; i++) {
            visitStatement(stmts[i], fnChain);
          }
          insert(
            stmt.body.end - 1,
            ';' + rtName + '.exit(' + JSON.stringify(fnName) + ',' + endLoc.line + ',' + endLoc.col + ',' + fullFnSnap + ');}finally{' + rtName + '.pop();}',
            10
          );
          break;
        }

        case 'BlockStatement': {
          visitBlock(stmt, scopeChain);
          break;
        }

        case 'VariableDeclaration':
        case 'ExpressionStatement': {
          insert(stmt.start, rtName + '.pre(' + line + ',' + col + ',' + snap + ');', -5);
          insert(stmt.end, ';' + rtName + '.post(' + snap + ');', 5);
          break;
        }

        case 'ReturnStatement': {
          insert(stmt.start, rtName + '.step(' + line + ',' + col + ',' + snap + ');', -5);
          if (stmt.argument) {
            insert(stmt.argument.start, rtName + '.ret(' + line + ',' + col + ',(', -3);
            insert(stmt.argument.end, '),' + snap + ')', 3);
          } else {
            // بعد كلمة 'return' مباشرة (6 محارف)
            insert(stmt.start + 6, ' ' + rtName + '.ret(' + line + ',' + col + ',undefined,' + snap + ')', 3);
          }
          break;
        }

        case 'IfStatement': {
          insert(stmt.start, rtName + '.step(' + line + ',' + col + ',' + snap + ');', -5);
          wrapAsBlockIfNeeded(stmt.consequent, scopeChain);
          if (stmt.alternate) {
            wrapAsBlockIfNeeded(stmt.alternate, scopeChain);
          }
          break;
        }

        case 'WhileStatement': {
          insert(stmt.test.start, '(' + rtName + '.step(' + line + ',' + col + ',' + snap + '), (', -5);
          insert(stmt.test.end, '))', 5);
          wrapAsBlockIfNeeded(stmt.body, scopeChain);
          break;
        }

        case 'ForStatement': {
          const initVars = [];
          if (stmt.init && stmt.init.type === 'VariableDeclaration') {
            for (let i = 0; i < stmt.init.declarations.length; i++) {
              const id = stmt.init.declarations[i].id;
              if (id && id.type === 'Identifier') initVars.push(id.name);
            }
          }
          const scopeName = scopeChain.length ? scopeChain[scopeChain.length - 1].name : 'global';
          const loopChain = initVars.length
            ? scopeChain.concat([{ name: scopeName, vars: initVars }])
            : scopeChain;
          const loopSnap = buildSnapExpr(loopChain);

          insert(stmt.start, rtName + '.step(' + line + ',' + col + ',' + snap + ');', -5);
          if (stmt.body.type === 'BlockStatement') {
            insert(stmt.body.start + 1, rtName + '.step(' + line + ',' + col + ',' + loopSnap + ');', -15);
            visitBlock(stmt.body, loopChain);
          } else {
            insert(stmt.body.start, '{' + rtName + '.step(' + line + ',' + col + ',' + loopSnap + ');', -20);
            visitStatement(stmt.body, loopChain);
            insert(stmt.body.end, ';}', 20);
          }
          break;
        }

        case 'ForOfStatement': {
          const leftVars = [];
          if (stmt.left && stmt.left.type === 'VariableDeclaration') {
            for (let i = 0; i < stmt.left.declarations.length; i++) {
              const id = stmt.left.declarations[i].id;
              if (id && id.type === 'Identifier') leftVars.push(id.name);
            }
          }
          const scopeName = scopeChain.length ? scopeChain[scopeChain.length - 1].name : 'global';
          const loopChain = leftVars.length
            ? scopeChain.concat([{ name: scopeName, vars: leftVars }])
            : scopeChain;
          const loopSnap = buildSnapExpr(loopChain);

          insert(stmt.start, rtName + '.step(' + line + ',' + col + ',' + snap + ');', -5);
          if (stmt.body.type === 'BlockStatement') {
            insert(stmt.body.start + 1, rtName + '.step(' + line + ',' + col + ',' + loopSnap + ');', -15);
            visitBlock(stmt.body, loopChain);
          } else {
            insert(stmt.body.start, '{' + rtName + '.step(' + line + ',' + col + ',' + loopSnap + ');', -20);
            visitStatement(stmt.body, loopChain);
            insert(stmt.body.end, ';}', 20);
          }
          break;
        }

        case 'BreakStatement':
        case 'ContinueStatement': {
          insert(stmt.start, rtName + '.step(' + line + ',' + col + ',' + snap + ');', -5);
          break;
        }

        default:
          break;
      }
    }

    const topVars = collectBlockDeclarations(ast.body || []);
    const rootChain = [{ name: 'global', vars: topVars }];
    const body = ast.body || [];
    for (let i = 0; i < body.length; i++) {
      visitStatement(body[i], rootChain);
    }

    // تطبيق القصّات بترتيب تصاعدي حسب الموقع ثم الأولوية ثم التسلسل
    edits.sort((a, b) => (a.pos - b.pos) || (a.priority - b.priority) || (a.seq - b.seq));
    let out = '';
    let cursor = 0;
    for (let i = 0; i < edits.length; i++) {
      const e = edits[i];
      if (e.pos > cursor) {
        out += source.slice(cursor, e.pos);
        cursor = e.pos;
      }
      out += e.text;
    }
    if (cursor < source.length) {
      out += source.slice(cursor);
    }
    return { instrumentedBody: out, rtName };
  }

  /* ---------- بناء كود الإقلاع الآمن داخل QuickJS (بدون استدعاء getters أو دوال المستخدم) ---------- */
  function buildQuickJSProgram(instrumentedBody, rtName, budgets) {
    const cfg = JSON.stringify({
      maxArrayItems: budgets.maxArrayItems,
      maxObjectKeys: budgets.maxObjectKeys,
      maxSnapshotDepth: budgets.maxSnapshotDepth,
      maxStringLength: budgets.maxStringLength
    });

    // يُزال __khatwaHostEmit من globalThis فور التقاطه قبل تنفيذ أي كود للمستخدم
    return `(function(${rtName}_hostEmit){
  'use strict';
  const _cfg = ${cfg};
  const _Object = Object;
  const _getOwnPropertyNames = Object.getOwnPropertyNames;
  const _getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
  const _create = Object.create;
  const _isArray = Array.isArray;
  const _objToString = Object.prototype.toString;
  const _mapEntries = Map.prototype.entries;
  const _mapSizeDesc = Object.getOwnPropertyDescriptor(Map.prototype, 'size');
  const _mapSizeGet = _mapSizeDesc && _mapSizeDesc.get;
  const _jsonStringify = JSON.stringify;
  const _UNINIT = { __ktUninit: true };
  const _ABORT = { __ktAbort: true };

  const _UNINIT_VAL = { __type: 'uninitialized' };
  const _UNDEF_VAL = { __type: 'undefined' };

  function _emit(obj) {
    const ok = ${rtName}_hostEmit(_jsonStringify(obj));
    if (!ok) throw _ABORT;
  }

  function _snapshot(val, depth, seen) {
    if (val === _UNINIT) return _UNINIT_VAL;
    if (val === undefined) return _UNDEF_VAL;
    if (val === null) return null;
    const t = typeof val;
    if (t === 'boolean') return val;
    if (t === 'number') {
      if (val !== val) return '[NaN]';
      if (val === Infinity) return '[Infinity]';
      if (val === -Infinity) return '[-Infinity]';
      return val;
    }
    if (t === 'string') {
      return val.length > _cfg.maxStringLength
        ? val.slice(0, _cfg.maxStringLength) + '…'
        : val;
    }
    if (t === 'function') {
      const nd = _getOwnPropertyDescriptor(val, 'name');
      const fn = nd && typeof nd.value === 'string' && nd.value ? nd.value : '';
      return fn ? '[Function: ' + fn + ']' : '[Function]';
    }
    if (t === 'symbol') return '[Symbol]';
    if (t === 'bigint') return '[BigInt]';

    if (depth >= _cfg.maxSnapshotDepth) return '[MaxDepth]';
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] === val) return '[Circular]';
    }
    seen.push(val);
    try {
      const tag = _objToString.call(val);
      if (tag === '[object Map]' && _mapSizeGet) {
        const size = _mapSizeGet.call(val);
        const entries = [];
        let truncated = false;
        const it = _mapEntries.call(val);
        let count = 0;
        for (let step = it.next(); !step.done; step = it.next()) {
          if (count >= _cfg.maxArrayItems) {
            truncated = true;
            break;
          }
          const pair = step.value;
          entries.push([_snapshot(pair[0], depth + 1, seen), _snapshot(pair[1], depth + 1, seen)]);
          count++;
        }
        return { __type: 'Map', size, entries, truncated };
      }
      if (_isArray(val)) {
        const lenDesc = _getOwnPropertyDescriptor(val, 'length');
        const len = (lenDesc && typeof lenDesc.value === 'number') ? lenDesc.value : 0;
        const limit = len > _cfg.maxArrayItems ? _cfg.maxArrayItems : len;
        const items = [];
        for (let i = 0; i < limit; i++) {
          const d = _getOwnPropertyDescriptor(val, String(i));
          if (!d) {
            items.push({ __type: 'empty' });
          } else if ('get' in d && !('value' in d)) {
            items.push('[Getter]');
          } else {
            items.push(_snapshot(d.value, depth + 1, seen));
          }
        }
        if (len > _cfg.maxArrayItems) {
          return { __type: 'Array', length: len, items, truncated: true };
        }
        return items;
      }
      const keys = _getOwnPropertyNames(val);
      const out = _create(null);
      const maxK = keys.length > _cfg.maxObjectKeys ? _cfg.maxObjectKeys : keys.length;
      for (let i = 0; i < maxK; i++) {
        const k = keys[i];
        const d = _getOwnPropertyDescriptor(val, k);
        if (!d) continue;
        if ('get' in d && !('value' in d)) {
          out[k] = '[Getter]';
        } else {
          out[k] = _snapshot(d.value, depth + 1, seen);
        }
      }
      if (keys.length > _cfg.maxObjectKeys) {
        out.__truncatedKeys = keys.length - _cfg.maxObjectKeys;
      }
      return out;
    } finally {
      seen.pop();
    }
  }

  function _formatVal(v) {
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    const snap = _snapshot(v, 0, []);
    try { return _jsonStringify(snap); } catch (_e) { return '[Object]'; }
  }

  function _captureVars(entries) {
    const out = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      let raw;
      try { raw = e[2](); } catch (_err) { raw = _UNINIT; }
      out.push({ scope: e[0], name: e[1], value: _snapshot(raw, 0, []) });
    }
    return out;
  }

  let _depth = 0;
  let _lastLine = 1;
  let _lastCol = 1;
  let _lastSnap = [];
  const _returnedStack = [];

  const ${rtName} = {
    pre(line, col, entries) {
      _lastLine = line;
      _lastCol = col;
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'pre', line, col, depth: _depth, snap });
    },
    post(entries) {
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'post', snap });
    },
    step(line, col, entries) {
      _lastLine = line;
      _lastCol = col;
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'step', line, col, depth: _depth, snap });
    },
    enter(fnName, line, col, entries) {
      _depth += 1;
      _returnedStack.push(false);
      _lastLine = line;
      _lastCol = col;
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'call', fn: fnName, line, col, depth: _depth, snap });
    },
    ret(line, col, value, entries) {
      if (_returnedStack.length > 0) {
        _returnedStack[_returnedStack.length - 1] = true;
      }
      _lastLine = line;
      _lastCol = col;
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'return', line, col, depth: _depth, value: _snapshot(value, 0, []), snap });
      return value;
    },
    exit(fnName, line, col, entries) {
      if (_returnedStack.length > 0 && _returnedStack[_returnedStack.length - 1]) {
        return;
      }
      _lastLine = line;
      _lastCol = col;
      const snap = _captureVars(entries);
      _lastSnap = snap;
      _emit({ kind: 'return', fn: fnName, line, col, depth: _depth, value: _UNDEF_VAL, snap });
    },
    pop() {
      if (_returnedStack.length > 0) _returnedStack.pop();
      if (_depth > 0) _depth -= 1;
    },
    log(args) {
      const parts = [];
      for (let i = 0; i < args.length; i++) {
        parts.push(_formatVal(args[i]));
      }
      _emit({ kind: 'output', line: _lastLine, col: _lastCol, depth: _depth, output: parts.join(' '), snap: _lastSnap });
    },
    err(e) {
      if (e === _ABORT) return;
      let name = 'Error';
      let message = '';
      if (e && (typeof e === 'object' || typeof e === 'function')) {
        const nd = _getOwnPropertyDescriptor(e, 'name');
        if (nd && typeof nd.value === 'string') name = nd.value;
        else if (typeof e.name === 'string') name = e.name;
        const md = _getOwnPropertyDescriptor(e, 'message');
        if (md && typeof md.value === 'string') message = md.value;
        else if (typeof e.message === 'string') message = e.message;
      } else {
        message = String(e);
      }
      _emit({ kind: 'error', line: _lastLine, col: _lastCol, depth: _depth, name, message, snap: _lastSnap });
    }
  };

  const console = _Object.freeze({
    log: function log() {
      const a = [];
      for (let i = 0; i < arguments.length; i++) a.push(arguments[i]);
      ${rtName}.log(a);
    }
  });

  try {
${instrumentedBody}
  } catch (${rtName}_err) {
    ${rtName}.err(${rtName}_err);
  }
})(globalThis.__khatwaHostEmit);`;
  }

  /* ---------- تجميع لقطات المتغيرات (قبل/بعد وهل تغيّرت) في المضيف ---------- */
  function valuesEqual(a, b) {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function snapToMap(snap) {
    const map = Object.create(null);
    for (let i = 0; i < snap.length; i++) {
      const item = snap[i];
      map[item.scope + '\0' + item.name] = item.value;
    }
    return map;
  }

  function buildVarsDiff(prevMap, nextSnap) {
    const vars = [];
    for (let i = 0; i < nextSnap.length; i++) {
      const item = nextSnap[i];
      const key = item.scope + '\0' + item.name;
      const before = Object.prototype.hasOwnProperty.call(prevMap, key)
        ? prevMap[key]
        : { __type: 'uninitialized' };
      const after = item.value;
      // لا نعرض متغيرات لم تُهيّأ بعد في كلتا الحالتين (تجنب ضجيج TDZ قبل سطر تعريفها)
      if (
        before && before.__type === 'uninitialized' &&
        after && after.__type === 'uninitialized'
      ) {
        continue;
      }
      vars.push({
        name: item.name,
        scope: item.scope,
        before,
        after,
        changed: !valuesEqual(before, after)
      });
    }
    return vars;
  }

  /* ---------- التنفيذ المعزول داخل QuickJS ---------- */
  async function traceJavaScript(source, customBudgets) {
    const budgets = sanitizeBudgets(customBudgets);
    const codeText = typeof source === 'string' ? source : '';

    // 1. إعادة استخدام القائمة البيضاء ورسائل الرفض من javascriptAdapter في exec-worker.js بدون تكرار
    const { execEngine: engine, acornParser: acorn } = loadExecDependencies();
    const jsAdapter = engine.LanguageRegistry.get('javascript');
    const validation = jsAdapter.parse(codeText, null, null);
    if (validation.status === 'error') {
      return {
        status: 'error',
        steps: [],
        truncated: false,
        reason: validation.diagnostic,
        diagnostic: validation.diagnostic
      };
    }
    if (validation.status === 'empty') {
      return {
        status: 'ok',
        steps: [],
        truncated: false
      };
    }

    // 2. تحليل AST عبر vendor/acorn.js وحقن التتبّع بقصّ النص
    const normalized = codeText.replace(/\r\n?/g, '\n');
    const ast = acorn.parse(normalized, {
      ecmaVersion: 2022,
      sourceType: 'script',
      locations: true
    });
    const prefix = pickInternalPrefix(normalized);
    const { instrumentedBody, rtName } = instrumentSource(normalized, ast, prefix);
    const program = buildQuickJSProgram(instrumentedBody, rtName, budgets);

    // 3. تشغيل QuickJS WASM في سياق معزول بميزانيات صارمة
    const { wasmModule, ffi } = await loadQuickJS();
    const steps = [];
    const openStepStack = [];
    let prevVarsMap = Object.create(null);
    let outputBytes = 0;
    let lastLine = 1;
    let lastCol = 1;
    let lastDepth = 0;
    let budgetAbort = null;
    let runtimeErrorDiag = null;
    const startMs = Date.now();

    function pushStep(stepObj) {
      if (steps.length >= budgets.maxSteps) {
        budgetAbort = makeDiagnostic(
          'budget',
          'MAX_TRACE_STEPS',
          stepObj.line || lastLine,
          stepObj.col || lastCol,
          `تجاوز التتبّع الحد الأقصى للخطوات (${budgets.maxSteps} خطوة). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
          `Trace exceeded the maximum step budget (${budgets.maxSteps} steps). Execution stopped cleanly with partial trace.`,
          'تحقق من الحلقات أو قلّل عدد التكرارات.',
          'Check for long or infinite loops and reduce iterations.',
          { measured: steps.length + 1, limit: budgets.maxSteps }
        );
        return false;
      }
      stepObj.n = steps.length + 1;
      steps.push(stepObj);
      return true;
    }

    const callbacks = {
      shouldInterrupt: () => {
        if (budgetAbort) return 1;
        if ((Date.now() - startMs) > budgets.timeoutMs) {
          budgetAbort = makeDiagnostic(
            'budget',
            'MAX_TRACE_TIME',
            lastLine,
            lastCol,
            `تجاوز التتبّع المهلة الزمنية (${budgets.timeoutMs} مللي ثانية). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
            `Trace exceeded the time budget (${budgets.timeoutMs} ms). Execution stopped cleanly with partial trace.`,
            'تحقق من وجود حلقة لا نهائية أو عملية ثقيلة.',
            'Check for an infinite loop or heavy computation.',
            { measured: Date.now() - startMs, limit: budgets.timeoutMs }
          );
          return 1;
        }
        return 0;
      },
      callFunction: (_asyncify, c, _thisPtr, argc, argv, _fnId) => {
        if (budgetAbort) return ffi.QTS_GetFalse();
        if (argc < 1) return ffi.QTS_GetTrue();
        const arg0 = ffi.QTS_ArgvGetJSValueConstPointer(argv, 0);
        const sPtr = ffi.QTS_GetString(c, arg0);
        const rawJson = wasmModule.UTF8ToString(sPtr);
        ffi.QTS_FreeCString(c, sPtr);

        let evt;
        try {
          evt = JSON.parse(rawJson);
        } catch (_e) {
          return ffi.QTS_GetTrue();
        }

        if (evt.line) lastLine = evt.line;
        if (evt.col) lastCol = evt.col;
        if (typeof evt.depth === 'number') lastDepth = evt.depth;

        // إيقاف نظيف قبل أن يقترب مكدّس QuickJS الأصلي من الانهيار (يظهر بـ Chrome مع بعض أشكال التكرار الذاتي)
        if (typeof evt.depth === 'number' && evt.depth > budgets.maxCallDepth) {
          budgetAbort = makeDiagnostic(
            'budget',
            'MAX_CALL_DEPTH',
            evt.line || lastLine,
            evt.col || lastCol,
            `تجاوز البرنامج أقصى عمق للاستدعاءات (${budgets.maxCallDepth}). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
            `Program exceeded the maximum call depth (${budgets.maxCallDepth}). Execution stopped cleanly with partial trace.`,
            'تأكد من وجود شرط إيقاف صحيح في الدالة المتكررة ذاتياً.',
            'Ensure your recursive function has a reachable base case.',
            { measured: evt.depth, limit: budgets.maxCallDepth }
          );
          return ffi.QTS_GetFalse();
        }

        if (evt.kind === 'pre') {
          const beforeMap = snapToMap(evt.snap || []);
          const vars = buildVarsDiff(beforeMap, evt.snap || []);
          const stepObj = {
            n: 0,
            line: evt.line,
            col: evt.col,
            event: 'line',
            depth: evt.depth,
            vars
          };
          if (!pushStep(stepObj)) return ffi.QTS_GetFalse();
          openStepStack.push({ index: steps.length - 1, beforeMap });
          prevVarsMap = beforeMap;
          return ffi.QTS_GetTrue();
        }

        if (evt.kind === 'post') {
          const afterSnap = evt.snap || [];
          const afterMap = snapToMap(afterSnap);
          if (openStepStack.length > 0) {
            const open = openStepStack.pop();
            const target = steps[open.index];
            if (target) {
              target.vars = buildVarsDiff(open.beforeMap, afterSnap);
            }
          }
          prevVarsMap = afterMap;
          return ffi.QTS_GetTrue();
        }

        if (evt.kind === 'step') {
          const snap = evt.snap || [];
          const vars = buildVarsDiff(prevVarsMap, snap);
          prevVarsMap = snapToMap(snap);
          const ok = pushStep({
            n: 0,
            line: evt.line,
            col: evt.col,
            event: 'line',
            depth: evt.depth,
            vars
          });
          return ok ? ffi.QTS_GetTrue() : ffi.QTS_GetFalse();
        }

        if (evt.kind === 'call') {
          const snap = evt.snap || [];
          const vars = buildVarsDiff(prevVarsMap, snap);
          prevVarsMap = snapToMap(snap);
          const stepObj = {
            n: 0,
            line: evt.line,
            col: evt.col,
            event: 'call',
            depth: evt.depth,
            vars
          };
          if (evt.fn) stepObj.fn = evt.fn;
          const ok = pushStep(stepObj);
          return ok ? ffi.QTS_GetTrue() : ffi.QTS_GetFalse();
        }

        if (evt.kind === 'return') {
          const snap = evt.snap || [];
          const vars = buildVarsDiff(prevVarsMap, snap);
          prevVarsMap = snapToMap(snap);
          const stepObj = {
            n: 0,
            line: evt.line,
            col: evt.col,
            event: 'return',
            depth: evt.depth,
            vars,
            value: evt.value
          };
          if (evt.fn) stepObj.fn = evt.fn;
          const ok = pushStep(stepObj);
          return ok ? ffi.QTS_GetTrue() : ffi.QTS_GetFalse();
        }

        if (evt.kind === 'output') {
          const text = typeof evt.output === 'string' ? evt.output : String(evt.output || '');
          const chunkBytes = utf8ByteLength(text);
          if (outputBytes + chunkBytes > budgets.maxOutputBytes) {
            budgetAbort = makeDiagnostic(
              'budget',
              'MAX_OUTPUT_BYTES',
              evt.line || lastLine,
              evt.col || lastCol,
              `تجاوز ناتج الطباعة الحد الأقصى (${budgets.maxOutputBytes} بايت). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
              `Console output exceeded the maximum budget (${budgets.maxOutputBytes} bytes). Execution stopped cleanly with partial trace.`,
              'قلّل كمية النص المطبوع داخل console.log.',
              'Reduce the amount of text printed via console.log.',
              { measured: outputBytes + chunkBytes, limit: budgets.maxOutputBytes }
            );
            return ffi.QTS_GetFalse();
          }
          outputBytes += chunkBytes;
          const snap = evt.snap || [];
          const vars = buildVarsDiff(prevVarsMap, snap);
          const ok = pushStep({
            n: 0,
            line: evt.line,
            col: evt.col,
            event: 'output',
            depth: evt.depth,
            vars,
            output: text
          });
          return ok ? ffi.QTS_GetTrue() : ffi.QTS_GetFalse();
        }

        if (evt.kind === 'error') {
          const errName = evt.name || 'Error';
          const errMsg = evt.message || '';
          const lowerErr = (errName + ' ' + errMsg).toLowerCase();
          if (lowerErr.includes('stack overflow') || lowerErr.includes('maximum call stack')) {
            budgetAbort = makeDiagnostic(
              'budget',
              'MAX_STACK_SIZE',
              evt.line || lastLine,
              evt.col || lastCol,
              'تجاوز البرنامج حد مكدّس الاستدعاء (تكرار ذاتي عميق). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.',
              'Program exceeded the call stack size limit (deep recursion). Execution stopped cleanly with partial trace.',
              'تأكد من وجود شرط إيقاف صحيح في الدالة المتكررة ذاتياً.',
              'Ensure your recursive function has a reachable base case.',
              { limit: budgets.maxStackSizeBytes }
            );
            return ffi.QTS_GetFalse();
          }
          if (lowerErr.includes('out of memory')) {
            budgetAbort = makeDiagnostic(
              'budget',
              'MAX_MEMORY_BYTES',
              evt.line || lastLine,
              evt.col || lastCol,
              `تجاوز البرنامج حد الذاكرة (${Math.round(budgets.memoryLimitBytes / (1024 * 1024))} MB). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
              `Program exceeded the memory limit (${Math.round(budgets.memoryLimitBytes / (1024 * 1024))} MB). Execution stopped cleanly with partial trace.`,
              'قلّل حجم المصفوفات أو البيانات المنشأة.',
              'Reduce the size of allocated arrays or objects.',
              { limit: budgets.memoryLimitBytes }
            );
            return ffi.QTS_GetFalse();
          }
          const snap = evt.snap || [];
          const vars = buildVarsDiff(prevVarsMap, snap);
          const fullText = errMsg ? (errName + ': ' + errMsg) : errName;
          pushStep({
            n: 0,
            line: evt.line || lastLine,
            col: evt.col || lastCol,
            event: 'error',
            depth: typeof evt.depth === 'number' ? evt.depth : lastDepth,
            vars,
            output: fullText
          });
          runtimeErrorDiag = makeDiagnostic(
            'runtime',
            'JS_RUNTIME_ERROR',
            evt.line || lastLine,
            evt.col || lastCol,
            `خطأ وقت التشغيل في السطر ${evt.line || lastLine}: ${fullText}`,
            `Runtime error on line ${evt.line || lastLine}: ${fullText}`,
            'راجع المتغيرات والعمليات في هذا السطر.',
            'Check the variables and operations on this line.'
          );
          return ffi.QTS_GetTrue();
        }

        return ffi.QTS_GetTrue();
      },
      freeHostRef: () => {},
      loadModuleSource: () => 0,
      normalizeModule: () => 0
    };

    const prevCallbacks = wasmModule.callbacks;
    wasmModule.callbacks = callbacks;

    const rt = ffi.QTS_NewRuntime();
    ffi.QTS_RuntimeSetMemoryLimit(rt, budgets.memoryLimitBytes);
    ffi.QTS_RuntimeSetMaxStackSize(rt, budgets.maxStackSizeBytes);
    ffi.QTS_RuntimeEnableInterruptHandler(rt);

    const ctx = ffi.QTS_NewContext(rt, 0);

    function newQjsStr(str) {
      const len = wasmModule.lengthBytesUTF8(str);
      const ptr = wasmModule._malloc(len + 1);
      wasmModule.stringToUTF8(str, ptr, len + 1);
      const valPtr = ffi.QTS_NewString(ctx, ptr);
      wasmModule._free(ptr);
      return valPtr;
    }

    function evalQjs(code, filename) {
      const len = wasmModule.lengthBytesUTF8(code);
      const ptr = wasmModule._malloc(len + 1);
      wasmModule.stringToUTF8(code, ptr, len + 1);
      const resPtr = ffi.QTS_Eval(ctx, ptr, len, filename, 0, 0);
      wasmModule._free(ptr);
      const errPtr = ffi.QTS_ResolveException(ctx, resPtr);
      if (errPtr) {
        ffi.QTS_FreeValuePointer(ctx, resPtr);
        const sPtr = ffi.QTS_Dump(ctx, errPtr);
        const dump = wasmModule.UTF8ToString(sPtr);
        ffi.QTS_FreeCString(ctx, sPtr);
        ffi.QTS_FreeValuePointer(ctx, errPtr);
        return { ok: false, dump };
      }
      ffi.QTS_FreeValuePointer(ctx, resPtr);
      return { ok: true };
    }

    let evalResult = { ok: true };
    try {
      // ربط دالة الإرسال ثم إزالتها من globalThis فور بدء السكربت
      const globalPtr = ffi.QTS_GetGlobalObject(ctx);
      const keyPtr = newQjsStr('__khatwaHostEmit');
      const fnPtr = ffi.QTS_NewFunction(ctx, '__emit', 1, false, 1);
      ffi.QTS_SetProp(ctx, globalPtr, keyPtr, fnPtr);
      ffi.QTS_FreeValuePointer(ctx, fnPtr);
      ffi.QTS_FreeValuePointer(ctx, keyPtr);
      ffi.QTS_FreeValuePointer(ctx, globalPtr);

      // إزالة __khatwaHostEmit من globalThis فور تمريرها للدالة المغلّفة قبل تشغيل أي سطر من الكود
      const cleanProgram = program.replace(
        /\)\(globalThis\.__khatwaHostEmit\);$/,
        ')((function(){const __e=globalThis.__khatwaHostEmit;delete globalThis.__khatwaHostEmit;return __e;})());'
      );
      evalResult = evalQjs(cleanProgram, 'khatwa-trace.js');
    } finally {
      ffi.QTS_FreeContext(ctx);
      ffi.QTS_FreeRuntime(rt);
      wasmModule.callbacks = prevCallbacks;
    }

    // معالجة تجاوزات الميزانية أو أخطاء QuickJS الداخلية (ذاكرة / مكدّس / مقاطعة)
    if (budgetAbort) {
      return {
        status: 'truncated',
        steps,
        truncated: true,
        reason: budgetAbort
      };
    }

    if (!evalResult.ok) {
      let parsedErr = null;
      try { parsedErr = JSON.parse(evalResult.dump); } catch (_e) { parsedErr = { name: 'Error', message: String(evalResult.dump || '') }; }
      const errName = (parsedErr && parsedErr.name) || 'Error';
      const errMsg = (parsedErr && parsedErr.message) || String(evalResult.dump || '');
      const lower = (errName + ' ' + errMsg).toLowerCase();

      if (lower.includes('interrupted')) {
        return {
          status: 'truncated',
          steps,
          truncated: true,
          reason: makeDiagnostic(
            'budget',
            'MAX_TRACE_TIME',
            lastLine,
            lastCol,
            `تجاوز التتبّع المهلة الزمنية (${budgets.timeoutMs} مللي ثانية). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
            `Trace exceeded the time budget (${budgets.timeoutMs} ms). Execution stopped cleanly with partial trace.`,
            'تحقق من وجود حلقة لا نهائية.',
            'Check for an infinite loop.',
            { measured: Date.now() - startMs, limit: budgets.timeoutMs }
          )
        };
      }

      if (lower.includes('out of memory')) {
        return {
          status: 'truncated',
          steps,
          truncated: true,
          reason: makeDiagnostic(
            'budget',
            'MAX_MEMORY_BYTES',
            lastLine,
            lastCol,
            `تجاوز البرنامج حد الذاكرة (${Math.round(budgets.memoryLimitBytes / (1024 * 1024))} MB). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.`,
            `Program exceeded the memory limit (${Math.round(budgets.memoryLimitBytes / (1024 * 1024))} MB). Execution stopped cleanly with partial trace.`,
            'قلّل حجم المصفوفات أو البيانات المنشأة.',
            'Reduce the size of allocated arrays or objects.',
            { limit: budgets.memoryLimitBytes }
          )
        };
      }

      if (lower.includes('stack overflow') || lower.includes('maximum call stack')) {
        return {
          status: 'truncated',
          steps,
          truncated: true,
          reason: makeDiagnostic(
            'budget',
            'MAX_STACK_SIZE',
            lastLine,
            lastCol,
            'تجاوز البرنامج حد مكدّس الاستدعاء (تكرار ذاتي عميق). تم إيقاف التنفيذ مع حفظ التتبّع الجزئي.',
            'Program exceeded the call stack size limit (deep recursion). Execution stopped cleanly with partial trace.',
            'تأكد من وجود شرط إيقاف صحيح في الدالة المتكررة ذاتياً.',
            'Ensure your recursive function has a reachable base case.',
            { limit: budgets.maxStackSizeBytes }
          )
        };
      }

      const fullText = errMsg ? (errName + ': ' + errMsg) : errName;
      steps.push({
        n: steps.length + 1,
        line: lastLine,
        col: lastCol,
        event: 'error',
        depth: lastDepth,
        vars: [],
        output: fullText
      });
      return {
        status: 'error',
        steps,
        truncated: false,
        reason: makeDiagnostic(
          'runtime',
          'JS_RUNTIME_ERROR',
          lastLine,
          lastCol,
          `خطأ وقت التشغيل في السطر ${lastLine}: ${fullText}`,
          `Runtime error on line ${lastLine}: ${fullText}`,
          'راجع السطر الذي حدث فيه الخطأ.',
          'Review the line where the error occurred.'
        )
      };
    }

    if (runtimeErrorDiag) {
      return {
        status: 'error',
        steps,
        truncated: false,
        reason: runtimeErrorDiag
      };
    }

    return {
      status: 'ok',
      steps,
      truncated: false
    };
  }

  /* ---------- واجهة Web Worker ---------- */
  if (isDedicatedWorker) {
    // تحميل exec-worker.js أولاً ثم استبدال self.onmessage بمعالج التتبّع
    loadExecDependencies();
    self.onmessage = async function onTraceMessage(event) {
      const msg = event && event.data ? event.data : {};
      const id = msg.id;
      if (msg.type === 'warmup') {
        const t0 = performance.now();
        try {
          await loadQuickJS();
          self.postMessage({ id, type: 'warmup', ok: true, bootMs: performance.now() - t0 });
        } catch (err) {
          self.postMessage({ id, type: 'warmup', ok: false, error: String(err && err.message || err) });
        }
        return;
      }
      try {
        const t0 = performance.now();
        const result = await traceJavaScript(msg.source || '', msg.budgets || null);
        self.postMessage({ id, type: 'trace', result, durationMs: performance.now() - t0 });
      } catch (err) {
        self.postMessage({
          id,
          type: 'trace',
          result: {
            status: 'error',
            steps: [],
            truncated: false,
            reason: makeDiagnostic(
              'runtime',
              'TRACE_WORKER_ERROR',
              1,
              1,
              'حدث خطأ داخلي في محرّك التتبّع: ' + String(err && err.message || err),
              'Internal trace engine error: ' + String(err && err.message || err)
            )
          }
        });
      }
    };
  }

  const api = {
    DEFAULT_BUDGETS,
    BUDGET_LIMITS,
    sanitizeBudgets,
    traceJavaScript,
    loadQuickJS,
    instrumentSource
  };

  if (isNode) {
    module.exports = api;
  } else {
    globalScope.KhatwaTraceEngine = api;
  }
})(typeof self !== 'undefined' ? self : globalThis);
