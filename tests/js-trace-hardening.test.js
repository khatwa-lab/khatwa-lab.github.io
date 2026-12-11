'use strict';
/*
 * Hardening and contract tests for trace-worker.js (QuickJS JavaScript trace engine).
 * Complements tests/js-trace.test.js: documents the trace value schema the UI will consume,
 * checks the sandbox, every budget on its own, determinism, concurrency, caller-supplied budgets
 * (sanitized and capped) and the call-depth limit.
 *
 * Note: the QuickJS abort seen in Chrome on deep recursion (JS_FreeRuntime assertion) does not
 * reproduce in Node. The call-depth cap keeps execution far from the native stack limit; verify
 * in a real browser too (see docs/handoffs or the PR notes) because node tests cannot catch it.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TRACE_WORKER_PATH = path.join(__dirname, '..', 'trace-worker.js');
const { traceJavaScript, DEFAULT_BUDGETS, BUDGET_LIMITS, sanitizeBudgets } = require(TRACE_WORKER_PATH);

const outputs = result => result.steps.filter(s => s.event === 'output').map(s => s.output);
const lastVar = (result, name) => {
  const withVar = result.steps.filter(s => (s.vars || []).some(v => v.name === name));
  assert.ok(withVar.length > 0, 'variable ' + name + ' never appeared in the trace');
  return withVar[withVar.length - 1].vars.find(v => v.name === name).after;
};

test.describe('contract: budgets and result schema', () => {
  test('default budgets are the documented values and frozen', () => {
    assert.equal(Object.isFrozen(DEFAULT_BUDGETS), true);
    assert.deepEqual(
      {
        maxSteps: DEFAULT_BUDGETS.maxSteps,
        timeoutMs: DEFAULT_BUDGETS.timeoutMs,
        memoryLimitBytes: DEFAULT_BUDGETS.memoryLimitBytes,
        maxStackSizeBytes: DEFAULT_BUDGETS.maxStackSizeBytes,
        maxOutputBytes: DEFAULT_BUDGETS.maxOutputBytes,
        maxArrayItems: DEFAULT_BUDGETS.maxArrayItems,
        maxObjectKeys: DEFAULT_BUDGETS.maxObjectKeys,
        maxSnapshotDepth: DEFAULT_BUDGETS.maxSnapshotDepth,
        maxStringLength: DEFAULT_BUDGETS.maxStringLength,
        maxCallDepth: DEFAULT_BUDGETS.maxCallDepth
      },
      {
        maxSteps: 2000,
        timeoutMs: 1500,
        memoryLimitBytes: 32 * 1024 * 1024,
        maxStackSizeBytes: 256 * 1024,
        maxOutputBytes: 10240,
        maxArrayItems: 200,
        maxObjectKeys: 50,
        maxSnapshotDepth: 4,
        maxStringLength: 2000,
        maxCallDepth: 100
      }
    );
  });

  test('result and step objects have the shape the UI relies on', async () => {
    const r = await traceJavaScript('let score = 8;\nconst total = score + 2;\nconsole.log(total);');
    assert.deepEqual(Object.keys(r).sort(), ['status', 'steps', 'truncated']);
    assert.equal(r.status, 'ok');
    assert.equal(r.truncated, false);
    assert.deepEqual(Object.keys(r.steps[0]).sort(), ['col', 'depth', 'event', 'line', 'n', 'vars']);
    r.steps.forEach((s, i) => {
      assert.equal(s.n, i + 1, 'steps are numbered 1..N in order');
      assert.ok(Number.isInteger(s.line) && s.line >= 1, 'line is a 1-based integer');
      assert.ok(['line', 'call', 'return', 'output', 'error'].includes(s.event));
      assert.ok(Number.isInteger(s.depth) && s.depth >= 0);
      assert.ok(Array.isArray(s.vars));
      s.vars.forEach(v => {
        assert.deepEqual(Object.keys(v).sort(), ['after', 'before', 'changed', 'name', 'scope']);
        assert.equal(typeof v.changed, 'boolean');
      });
    });
    assert.deepEqual(outputs(r), ['10']);
  });

  test('before/after: uninitialized marker, then plain values, changed flag only on change', async () => {
    const r = await traceJavaScript('let score = 8;\nscore = score + 1;\nconsole.log(score);');
    const first = r.steps[0].vars.find(v => v.name === 'score');
    assert.deepEqual(first.before, { __type: 'uninitialized' });
    assert.equal(first.after, 8);
    assert.equal(first.changed, true);
    const second = r.steps[1].vars.find(v => v.name === 'score');
    assert.equal(second.before, 8);
    assert.equal(second.after, 9);
    assert.equal(second.changed, true);
    const third = r.steps[2].vars.find(v => v.name === 'score');
    assert.equal(third.changed, false);
  });

  test('function calls produce call/return events with depth and a function-named scope', async () => {
    const r = await traceJavaScript('function f(n) {\n  const local = n * 2;\n  return local;\n}\nconst x = f(5);\nconsole.log(x);');
    const events = r.steps.map(s => s.event);
    assert.ok(events.includes('call') && events.includes('return'));
    assert.ok(r.steps.some(s => s.depth === 1), 'inside the function depth is 1');
    assert.ok(r.steps.some(s => s.vars.some(v => v.scope === 'f')), 'locals use the function name as scope');
    assert.deepEqual(outputs(r), ['10']);
  });
});

test.describe('contract: value encodings', () => {
  test('undefined, NaN and Infinity use explicit markers (JSON-safe)', async () => {
    const r = await traceJavaScript('let u;\nconst inf = 1 / 0;\nconst nan = 0 / 0;\nconst nul = null;\nconsole.log(u, nul, inf, nan);');
    assert.deepEqual(lastVar(r, 'u'), { __type: 'undefined' });
    assert.equal(lastVar(r, 'inf'), '[Infinity]');
    assert.equal(lastVar(r, 'nan'), '[NaN]');
    assert.equal(lastVar(r, 'nul'), null);
    JSON.stringify(r);
  });

  test('Map snapshots expose size and entries', async () => {
    const r = await traceJavaScript('const m = new Map();\nm.set("a", 1);\nconsole.log(m.get("a"));');
    assert.deepEqual(lastVar(r, 'm'), { __type: 'Map', size: 1, entries: [['a', 1]], truncated: false });
  });

  test('arrays over the cap are cut to maxArrayItems with the real length and a truncated flag', async () => {
    const r = await traceJavaScript('const a = [0];\nlet i = 1;\nwhile (i < 300) {\n  a[i] = i;\n  i = i + 1;\n}\nconsole.log(a.length);', { maxSteps: 5000 });
    const a = lastVar(r, 'a');
    assert.equal(a.__type, 'Array');
    assert.equal(a.length, 300);
    assert.equal(a.items.length, DEFAULT_BUDGETS.maxArrayItems);
    assert.equal(a.truncated, true);
  });

  test('objects over the key cap keep maxObjectKeys keys plus a __truncatedKeys count', async () => {
    let src = 'const o = {};\n';
    for (let i = 0; i < 80; i++) src += 'o.k' + i + ' = ' + i + ';\n';
    src += 'console.log(1);';
    const r = await traceJavaScript(src, { maxSteps: 5000 });
    const o = lastVar(r, 'o');
    const keys = Object.keys(o);
    assert.equal(keys.length, DEFAULT_BUDGETS.maxObjectKeys + 1);
    assert.equal(o.__truncatedKeys, 30);
  });

  test('nested objects deeper than maxSnapshotDepth show [MaxDepth]; cycles show [Circular]', async () => {
    const deep = await traceJavaScript('const o = { a: { b: { c: { d: { e: 1 } } } } };\nconsole.log(1);');
    assert.deepEqual(lastVar(deep, 'o'), { a: { b: { c: { d: '[MaxDepth]' } } } });
    const circ = await traceJavaScript('const a = {};\na.self = a;\nconsole.log(1);');
    assert.deepEqual(lastVar(circ, 'a'), { self: '[Circular]' });
  });

  test('long strings are cut to maxStringLength plus an ellipsis', async () => {
    const r = await traceJavaScript('let s = "x";\nfor (let i = 0; i < 14; i++) {\n  s = s + s;\n}\nconsole.log(s.length);', { maxSteps: 5000 });
    const s = lastVar(r, 's');
    assert.equal(typeof s, 'string');
    assert.equal(s.length, DEFAULT_BUDGETS.maxStringLength + 1);
    assert.ok(s.endsWith('\u2026'));
    assert.deepEqual(outputs(r), ['16384']);
  });
});

test.describe('sandbox', () => {
  const HOST_GLOBALS = ['fetch', 'setTimeout', 'setInterval', 'document', 'window', 'process', 'require',
    'XMLHttpRequest', 'WebSocket', 'importScripts', 'self', 'postMessage', 'Worker', 'navigator', 'localStorage'];
  for (const name of HOST_GLOBALS) {
    test('host global ' + name + ' is not reachable from user code', async () => {
      const r = await traceJavaScript('console.log(typeof ' + name + ');');
      assert.equal(r.status, 'ok');
      assert.deepEqual(outputs(r), ['undefined']);
    });
  }

  test('the host emit bridge is not reachable by name or through globalThis', async () => {
    const r = await traceJavaScript('console.log(typeof __khatwaHostEmit, typeof globalThis.__khatwaHostEmit);');
    assert.deepEqual(outputs(r), ['undefined undefined']);
  });

  test('guard: the generated program still ends with the call the bridge-deleting regex rewrites', () => {
    // trace-worker.js removes globalThis.__khatwaHostEmit by rewriting the program tail with a regex.
    // If either side changes, the removal can silently stop applying. This pins both.
    const src = fs.readFileSync(TRACE_WORKER_PATH, 'utf8');
    assert.ok(src.includes('})(globalThis.__khatwaHostEmit);`'), 'program template must end with the emit call');
    assert.ok(src.includes('delete globalThis.__khatwaHostEmit'), 'the bridge must be deleted before user code runs');
    assert.ok(src.includes('\\)\\(globalThis\\.__khatwaHostEmit\\);$'), 'the rewrite regex must match the template tail');
  });

  const SENSITIVE_NAMES = ['__khatwa', '__khatwaTrace', '__khatwa_rt', '__k_rt', 'rt', 'emit', '__emit', '__khatwaHostEmit'];
  for (const name of SENSITIVE_NAMES) {
    test('user variable named ' + name + ' does not collide with the runtime', async () => {
      const r = await traceJavaScript('let ' + name + ' = 5;\nconsole.log(' + name + ' + 1);');
      assert.equal(r.status, 'ok');
      assert.deepEqual(outputs(r), ['6']);
    });
  }

  test('prototype pollution stays inside the throwaway context', async () => {
    const polluted = await traceJavaScript('Object.prototype.polluted = 1;\nconsole.log(({}).polluted);');
    assert.deepEqual(outputs(polluted), ['1']);
    const clean = await traceJavaScript('console.log(({}).polluted);');
    assert.deepEqual(outputs(clean), ['undefined']);
    assert.equal(({}).polluted, undefined, 'the host realm must not be affected');
  });

  test('runtime errors do not leak host paths or internal file names', async () => {
    const r = await traceJavaScript('let a = 1;\nconsole.log(b);');
    assert.equal(r.status, 'error');
    const text = JSON.stringify(r);
    for (const needle of ['trace-worker', 'node_modules', 'C:\\\\', '/home/', 'khatwa-trace.js']) {
      assert.ok(!text.includes(needle), 'must not contain ' + needle);
    }
  });
});

test.describe('budgets: each limit stops execution on its own', () => {
  const cases = [
    { name: 'steps', src: 'while (true) {}', budgets: { maxSteps: 50 }, code: 'MAX_TRACE_STEPS' },
    // كل خطوة هنا تلتقط مصفوفة كبيرة فتبطؤ، فتبلغ المهلة القصيرة قبل سقف الخطوات
    { name: 'time', src: 'const a = [0];\nlet i = 1;\nwhile (i < 100000) {\n  a[i] = i;\n  i = i + 1;\n}', budgets: { maxSteps: 20000, timeoutMs: 100 }, code: 'MAX_TRACE_TIME' },
    { name: 'memory', src: 'let s = "x";\nwhile (true) {\n  s = s + s;\n}', budgets: { maxSteps: 20000, memoryLimitBytes: 8 * 1024 * 1024 }, code: 'MAX_MEMORY_BYTES' },
    { name: 'call depth', src: 'function f(n) {\n  return f(n + 1);\n}\nf(1);', budgets: { maxSteps: 20000 }, code: 'MAX_CALL_DEPTH' },
    { name: 'stack', src: 'function f(n) {\n  return f(n + 1);\n}\nf(1);', budgets: { maxSteps: 20000, maxCallDepth: 300, maxStackSizeBytes: 32 * 1024 }, code: 'MAX_STACK_SIZE' },
    { name: 'output', src: 'while (true) {\n  console.log("0123456789");\n}', budgets: { maxOutputBytes: 200 }, code: 'MAX_OUTPUT_BYTES' }
  ];
  for (const c of cases) {
    test(c.name + ' budget truncates with a partial trace and a diagnostic, then the engine still works', async () => {
      const t0 = Date.now();
      const r = await traceJavaScript(c.src, c.budgets);
      assert.equal(r.status, 'truncated');
      assert.equal(r.truncated, true);
      assert.equal(r.reason.code, c.code);
      assert.ok(typeof r.reason.messageAr === 'string' && r.reason.messageAr.length > 0, 'Arabic message');
      assert.ok(typeof r.reason.messageEn === 'string' && r.reason.messageEn.length > 0, 'English message');
      assert.ok(r.steps.length > 0, 'partial trace is kept');
      r.steps.forEach((s, i) => assert.equal(s.n, i + 1, 'partial trace stays sequentially numbered'));
      assert.ok(Date.now() - t0 < 5000, 'stops promptly');
      const again = await traceJavaScript('console.log(1);');
      assert.equal(again.status, 'ok');
    });
  }
});

test.describe('robustness', () => {
  test('tracing is deterministic', async () => {
    const src = 'function f(n) {\n  return n * 2;\n}\nlet t = 0;\nfor (let i = 0; i < 5; i++) {\n  t = t + f(i);\n}\nconsole.log(t);';
    const a = await traceJavaScript(src);
    const b = await traceJavaScript(src);
    assert.deepEqual(a, b);
    assert.deepEqual(outputs(a), ['20']);
  });

  test('concurrent traces do not mix events', async () => {
    const programs = [
      'console.log("one");',
      'let a = 1;\nlet b = a + 1;\nconsole.log(b);',
      'function g(x) {\n  return x + 100;\n}\nconsole.log(g(1));',
      'for (let i = 0; i < 3; i++) {\n  console.log(i);\n}',
      'const m = new Map();\nm.set("k", 9);\nconsole.log(m.get("k"));',
      'let q = 3;\nwhile (q > 0) {\n  q = q - 1;\n}\nconsole.log(q);'
    ];
    const sequential = [];
    for (const p of programs) sequential.push(await traceJavaScript(p));
    const parallel = await Promise.all(programs.map(p => traceJavaScript(p)));
    assert.deepEqual(parallel, sequential);
  });

  test('Arabic identifiers and strings round-trip exactly', async () => {
    const r = await traceJavaScript('let \u0627\u0633\u0645 = "\u0633\u0627\u0631\u0629";\nconsole.log(\u0627\u0633\u0645);');
    assert.equal(r.status, 'ok');
    assert.deepEqual(outputs(r), ['\u0633\u0627\u0631\u0629']);
    assert.equal(lastVar(r, '\u0627\u0633\u0645'), '\u0633\u0627\u0631\u0629');
  });

  test('CRLF and LF sources report the same line numbers', async () => {
    const lf = 'let a = 1;\nlet b = 2;\nconsole.log(a + b);';
    const crlf = lf.replace(/\n/g, '\r\n');
    const a = await traceJavaScript(lf);
    const b = await traceJavaScript(crlf);
    assert.deepEqual(a.steps.map(s => s.line), b.steps.map(s => s.line));
    assert.deepEqual(outputs(a), outputs(b));
  });

  test('empty and whitespace-only sources return an empty ok trace', async () => {
    for (const src of ['', '   \n\n  ']) {
      const r = await traceJavaScript(src);
      assert.equal(r.status, 'ok');
      assert.deepEqual(r.steps, []);
    }
  });

  test('non-string sources never throw', async () => {
    for (const src of [null, undefined, 123, {}, []]) {
      const r = await traceJavaScript(src);
      assert.ok(['ok', 'error'].includes(r.status));
      assert.ok(Array.isArray(r.steps));
    }
  });

  test('input over the byte budget is rejected with a diagnostic, not a crash', async () => {
    const big = 'let a = 1;\n'.repeat(60000);
    const r = await traceJavaScript(big);
    assert.equal(r.status, 'error');
    assert.ok(r.reason && typeof r.reason === 'object');
  });

  test('unsupported syntax is rejected before anything runs', async () => {
    for (const src of ['const f = x => x;', 'class A {}', 'try { let a = 1; } catch (e) {}', 'switch (1) { case 1: break; }', 'var a = 1;']) {
      const r = await traceJavaScript(src);
      assert.equal(r.status, 'error', src);
      assert.deepEqual(r.steps, [], src);
      assert.equal(r.reason.code, 'UNSUPPORTED_CONSTRUCT', src);
    }
  });
});

test.describe('caller-supplied budgets are sanitized and capped', () => {
  test('non-finite or non-numeric values fall back to the defaults', () => {
    for (const bad of [NaN, Infinity, -Infinity, undefined, 'abc', {}, [], () => 1]) {
      const b = sanitizeBudgets({ maxSteps: bad, timeoutMs: bad, memoryLimitBytes: bad });
      assert.equal(b.maxSteps, DEFAULT_BUDGETS.maxSteps);
      assert.equal(b.timeoutMs, DEFAULT_BUDGETS.timeoutMs);
      assert.equal(b.memoryLimitBytes, DEFAULT_BUDGETS.memoryLimitBytes);
    }
  });

  test('values are clamped to the hard limits and floored to integers', () => {
    for (const [key, [lo, hi]] of Object.entries(BUDGET_LIMITS)) {
      assert.equal(sanitizeBudgets({ [key]: -1e12 })[key], lo, key + ' lower bound');
      assert.equal(sanitizeBudgets({ [key]: 1e12 })[key], hi, key + ' upper bound');
    }
    assert.equal(sanitizeBudgets({ maxSteps: 1234.9 }).maxSteps, 1234);
    assert.equal(sanitizeBudgets({ maxSteps: '500' }).maxSteps, 500, 'numeric strings are accepted as numbers');
  });

  test('unknown keys and non-object input are ignored', () => {
    assert.deepEqual(sanitizeBudgets(null), { ...DEFAULT_BUDGETS });
    assert.deepEqual(sanitizeBudgets('x'), { ...DEFAULT_BUDGETS });
    const b = sanitizeBudgets({ evil: 1, __proto__: { maxSteps: 5 } });
    assert.equal(b.evil, undefined);
    assert.equal(b.maxSteps, DEFAULT_BUDGETS.maxSteps);
  });

  test('the defaults themselves lie inside the limits', () => {
    for (const [key, [lo, hi]] of Object.entries(BUDGET_LIMITS)) {
      assert.ok(DEFAULT_BUDGETS[key] >= lo && DEFAULT_BUDGETS[key] <= hi, key);
    }
  });

  test('NaN budgets no longer disable the limits (used to hang on an infinite loop)', async () => {
    const t0 = Date.now();
    const r = await traceJavaScript('let i = 0;\nwhile (true) {\n  i = i + 1;\n}', { maxSteps: NaN, timeoutMs: NaN });
    assert.equal(r.status, 'truncated');
    assert.equal(r.reason.code, 'MAX_TRACE_STEPS');
    assert.equal(r.steps.length, DEFAULT_BUDGETS.maxSteps);
    assert.ok(Date.now() - t0 < 5000);
  });

  test('maxSteps is capped at the hard upper bound', async () => {
    const r = await traceJavaScript('while (true) {}', { maxSteps: 1e9, timeoutMs: 4000 });
    assert.equal(r.status, 'truncated');
    assert.ok(r.steps.length <= BUDGET_LIMITS.maxSteps[1], 'got ' + r.steps.length + ' steps');
  });

  test('string payloads in budgets cannot alter the generated program', async () => {
    const r = await traceJavaScript('let a = [1, 2, 3];\nconsole.log(a.length);', {
      maxArrayItems: '1);globalThis.__pwned = 1;(',
      maxObjectKeys: '2;throw new Error("x")',
      maxStringLength: '1+1'
    });
    assert.equal(r.status, 'ok');
    assert.deepEqual(outputs(r), ['3']);
    assert.deepEqual(lastVar(r, 'a'), [1, 2, 3], 'array caps fell back to the defaults');
  });
});

test.describe('call depth limit (keeps execution away from the native stack limit)', () => {
  test('infinite recursion stops with MAX_CALL_DEPTH, a partial trace and bilingual messages', async () => {
    const r = await traceJavaScript('function f(n) {\n  return f(n + 1);\n}\nf(1);');
    assert.equal(r.status, 'truncated');
    assert.equal(r.reason.code, 'MAX_CALL_DEPTH');
    assert.equal(r.reason.limit, DEFAULT_BUDGETS.maxCallDepth);
    assert.ok(r.steps.length > 0);
    assert.ok(Math.max(...r.steps.map(s => s.depth)) <= DEFAULT_BUDGETS.maxCallDepth + 1);
    assert.ok(r.reason.messageAr.length > 0 && r.reason.messageEn.length > 0);
  });

  test('the recursion shapes that aborted QuickJS in Chrome now stop cleanly', async () => {
    const cases = {
      'array arguments': 'function g(n, arr) {\n  return g(n + 1, [arr, n]);\n}\ng(1, []);',
      'finite but deep': 'function d(n) {\n  if (n === 0) {\n    return 0;\n  }\n  return d(n - 1) + 1;\n}\nconsole.log(d(5000));',
      'mutual': 'function a(n) {\n  return b(n + 1);\n}\nfunction b(n) {\n  return a(n + 1);\n}\na(1);'
    };
    for (const [name, src] of Object.entries(cases)) {
      const r = await traceJavaScript(src);
      assert.equal(r.status, 'truncated', name);
      assert.equal(r.reason.code, 'MAX_CALL_DEPTH', name);
    }
  });

  test('ordinary teaching recursion well under the limit completes', async () => {
    const r = await traceJavaScript('function fact(n) {\n  if (n <= 1) {\n    return 1;\n  }\n  return n * fact(n - 1);\n}\nconsole.log(fact(10));', { maxSteps: 5000 });
    assert.equal(r.status, 'ok');
    assert.deepEqual(outputs(r), ['3628800']);
    assert.equal(Math.max(...r.steps.map(s => s.depth)), 10);
  });

  test('the depth limit can be lowered and is capped', async () => {
    const low = await traceJavaScript('function f(n) {\n  return f(n + 1);\n}\nf(1);', { maxCallDepth: 5 });
    assert.equal(low.reason.code, 'MAX_CALL_DEPTH');
    assert.equal(low.reason.limit, 5);
    const high = await traceJavaScript('function f(n) {\n  return f(n + 1);\n}\nf(1);', { maxCallDepth: 1e9, maxSteps: 20000 });
    assert.equal(high.reason.limit, BUDGET_LIMITS.maxCallDepth[1]);
  });

  test('the engine stays usable after repeated depth aborts', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await traceJavaScript('function f(n) {\n  return f(n + 1);\n}\nf(1);');
      assert.equal(r.reason.code, 'MAX_CALL_DEPTH');
    }
    assert.equal((await traceJavaScript('console.log(1);')).status, 'ok');
  });
});
