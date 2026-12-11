'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { traceJavaScript, DEFAULT_BUDGETS } = require('../trace-worker.js');
const { LanguageRegistry } = require('../exec-worker.js');

function findVar(step, name, scope) {
  return (step.vars || []).find(v => v.name === name && (!scope || v.scope === scope));
}

/* ============================================================================
 * 1. ثمانية برامج أساسية مع التحقق من القيم خطوة بخطوة
 * ============================================================================ */

test('Program 1: variables (let/const, reassignment, console.log) step-by-step', async () => {
  const code = [
    'let score = 8;',
    'score = score + 4;',
    'const total = score * 2;',
    'console.log(total);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);
  assert.equal(res.steps.length, 5);

  // السطر 1: score: uninitialized -> 8
  assert.equal(res.steps[0].event, 'line');
  assert.equal(res.steps[0].line, 1);
  assert.equal(res.steps[0].depth, 0);
  const s0Score = findVar(res.steps[0], 'score', 'global');
  assert.deepEqual(s0Score.before, { __type: 'uninitialized' });
  assert.equal(s0Score.after, 8);
  assert.equal(s0Score.changed, true);

  // السطر 2: score: 8 -> 12
  assert.equal(res.steps[1].event, 'line');
  assert.equal(res.steps[1].line, 2);
  const s1Score = findVar(res.steps[1], 'score', 'global');
  assert.equal(s1Score.before, 8);
  assert.equal(s1Score.after, 12);
  assert.equal(s1Score.changed, true);

  // السطر 3: total: uninitialized -> 24, score unchanged (12)
  assert.equal(res.steps[2].event, 'line');
  assert.equal(res.steps[2].line, 3);
  assert.equal(findVar(res.steps[2], 'score', 'global').changed, false);
  const s2Total = findVar(res.steps[2], 'total', 'global');
  assert.equal(s2Total.after, 24);
  assert.equal(s2Total.changed, true);

  // السطر 4: line ثم output = "24"
  assert.equal(res.steps[3].event, 'line');
  assert.equal(res.steps[3].line, 4);
  assert.equal(res.steps[4].event, 'output');
  assert.equal(res.steps[4].line, 4);
  assert.equal(res.steps[4].output, '24');
});

test('Program 2: if / else branching selects matching branch with exact line numbers', async () => {
  const code = [
    'const grade = 45;',
    'let status = "";',
    'if (grade >= 50) {',
    '  status = "pass";',
    '} else {',
    '  status = "retry";',
    '}',
    'console.log(status);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const lines = res.steps.filter(s => s.event === 'line').map(s => s.line);
  assert.deepEqual(lines, [1, 2, 3, 6, 8]);

  const elseStep = res.steps.find(s => s.event === 'line' && s.line === 6);
  const stVar = findVar(elseStep, 'status', 'global');
  assert.equal(stVar.before, '');
  assert.equal(stVar.after, 'retry');
  assert.equal(stVar.changed, true);

  const outStep = res.steps.find(s => s.event === 'output');
  assert.equal(outStep.output, 'retry');
  assert.equal(outStep.line, 8);
});

test('Program 3: for loop tracks counter and accumulator across every iteration', async () => {
  const code = [
    'let sum = 0;',
    'for (let i = 1; i <= 3; i++) {',
    '  sum = sum + i;',
    '}',
    'console.log(sum);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const bodySteps = res.steps.filter(s => s.event === 'line' && s.line === 3);
  assert.equal(bodySteps.length, 3);
  assert.deepEqual(bodySteps.map(s => findVar(s, 'i').after), [1, 2, 3]);
  assert.deepEqual(bodySteps.map(s => findVar(s, 'sum').before), [0, 1, 3]);
  assert.deepEqual(bodySteps.map(s => findVar(s, 'sum').after), [1, 3, 6]);
  assert.ok(bodySteps.every(s => findVar(s, 'sum').changed === true));

  const out = res.steps.find(s => s.event === 'output');
  assert.equal(out.output, '6');
});

test('Program 4: while loop traces condition checks and body mutations', async () => {
  const code = [
    'let n = 3;',
    'let prod = 1;',
    'while (n > 0) {',
    '  prod = prod * n;',
    '  n = n - 1;',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const whileChecks = res.steps.filter(s => s.event === 'line' && s.line === 3);
  assert.equal(whileChecks.length, 4); // n=3, 2, 1, 0 (exit check)
  assert.deepEqual(whileChecks.map(s => findVar(s, 'n').after), [3, 2, 1, 0]);

  const prodSteps = res.steps.filter(s => s.event === 'line' && s.line === 4);
  assert.deepEqual(prodSteps.map(s => findVar(s, 'prod').after), [3, 6, 6]);
});

test('Program 5: for-of loop traces each item and accumulated count', async () => {
  const code = [
    'const nums = [10, 20, 30];',
    'let total = 0;',
    'for (const x of nums) {',
    '  total = total + x;',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const bodySteps = res.steps.filter(s => s.event === 'line' && s.line === 4);
  assert.equal(bodySteps.length, 3);
  assert.deepEqual(bodySteps.map(s => findVar(s, 'x').after), [10, 20, 30]);
  assert.deepEqual(bodySteps.map(s => findVar(s, 'total').after), [10, 30, 60]);
});

test('Program 6: function with parameters and return tracks call depth and return value', async () => {
  const code = [
    'function double(n) {',
    '  const out = n * 2;',
    '  return out;',
    '}',
    'const result = double(5);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const events = res.steps.map(s => ({ event: s.event, line: s.line, depth: s.depth }));
  assert.deepEqual(events, [
    { event: 'line', line: 5, depth: 0 },
    { event: 'call', line: 1, depth: 1 },
    { event: 'line', line: 2, depth: 1 },
    { event: 'line', line: 3, depth: 1 },
    { event: 'return', line: 3, depth: 1 }
  ]);

  // التحقق من المعامل n داخل نطاق الدالة
  const callStep = res.steps[1];
  assert.equal(callStep.fn, 'double');
  const paramN = findVar(callStep, 'n', 'double');
  assert.equal(paramN.after, 5);
  assert.equal(paramN.changed, true);

  // التحقق من قيمة return
  const retStep = res.steps[4];
  assert.equal(retStep.value, 10);

  // التحقق من تحديث result في النطاق العام على السطر 5
  const callerStep = res.steps[0];
  const resVar = findVar(callerStep, 'result', 'global');
  assert.equal(resVar.after, 10);
  assert.equal(resVar.changed, true);
});

test('Program 7: Array, plain Object, and Map snapshots capture deep copies safely', async () => {
  const code = [
    'const items = [1, 2];',
    'items[2] = 3;',
    'const scores = new Map();',
    'scores.set("ali", 90);',
    'const meta = { ok: true, count: 1 };'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  // السطر 1: items = [1, 2]
  assert.deepEqual(findVar(res.steps[0], 'items').after, [1, 2]);
  // السطر 2: items تغيّرت إلى [1, 2, 3] مع بقاء before = [1, 2] (نسخة مستقلة غير متأثرة بالطفرة)
  const pushVar = findVar(res.steps[1], 'items');
  assert.deepEqual(pushVar.before, [1, 2]);
  assert.deepEqual(pushVar.after, [1, 2, 3]);
  assert.equal(pushVar.changed, true);

  // السطر 4: Map تحتوي ["ali", 90]
  const mapVar = findVar(res.steps[3], 'scores');
  assert.equal(mapVar.after.__type, 'Map');
  assert.equal(mapVar.after.size, 1);
  assert.deepEqual(mapVar.after.entries, [['ali', 90]]);
  assert.equal(mapVar.changed, true);

  // السطر 5: كائن عادي
  const metaVar = findVar(res.steps[4], 'meta');
  assert.deepEqual(metaVar.after, { ok: true, count: 1 });
});

test('Program 8: strings and template literals produce expected values and output', async () => {
  const code = [
    'const student = "سارة";',
    'const points = 95;',
    'const msg = `الطالبة ${student} حصلت على ${points}`;',
    'console.log(msg);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const msgStep = res.steps.find(s => s.event === 'line' && s.line === 3);
  assert.equal(findVar(msgStep, 'msg').after, 'الطالبة سارة حصلت على 95');
  const outStep = res.steps.find(s => s.event === 'output');
  assert.equal(outStep.output, 'الطالبة سارة حصلت على 95');
});

/* ============================================================================
 * 2. الحالات الحدّية والأمان والميزانيات
 * ============================================================================ */

test('Edge case: infinite loop stops cleanly at step budget with partial trace and bilingual diagnostic', async () => {
  const code = [
    'let i = 0;',
    'while (true) {',
    '  i = i + 1;',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code, { maxSteps: 50 });
  assert.equal(res.status, 'truncated');
  assert.equal(res.truncated, true);
  assert.equal(res.steps.length, 50);
  assert.equal(res.reason.category, 'budget');
  assert.equal(res.reason.code, 'MAX_TRACE_STEPS');
  assert.ok(res.reason.messageAr.length > 0);
  assert.ok(res.reason.messageEn.length > 0);
});

test('Edge case: infinite loop stops cleanly via shouldInterrupt timeout budget', async () => {
  const code = [
    'let i = 0;',
    'while (true) {',
    '  i = i + 1;',
    '}'
  ].join('\n');

  // نرفع حد الخطوات جداً ونضع مهلة قصيرة للتحقق من عمل shouldInterrupt
  const res = await traceJavaScript(code, { maxSteps: 500000, timeoutMs: 80 });
  assert.equal(res.status, 'truncated');
  assert.equal(res.truncated, true);
  assert.ok(res.steps.length > 0);
  assert.equal(res.reason.category, 'budget');
  assert.equal(res.reason.code, 'MAX_TRACE_TIME');
  assert.ok(res.reason.messageAr.includes('المهلة'));
  assert.ok(res.reason.messageEn.includes('time budget'));
});

test('Edge case: deep recursion stops cleanly at stack or step limit with partial trace', async () => {
  const code = [
    'function dive(n) {',
    '  return dive(n + 1);',
    '}',
    'dive(1);'
  ].join('\n');

  // اختبار حد المكدّس مباشرة برفع حد الخطوات
  const res = await traceJavaScript(code, { maxSteps: 20000, maxStackSizeBytes: 64 * 1024 });
  assert.equal(res.status, 'truncated');
  assert.equal(res.truncated, true);
  assert.ok(res.steps.length > 0);
  assert.equal(res.reason.category, 'budget');
  assert.ok(['MAX_STACK_SIZE', 'MAX_TRACE_STEPS', 'MAX_CALL_DEPTH'].includes(res.reason.code));
  assert.ok(res.reason.messageAr.length > 0);
  assert.ok(res.reason.messageEn.length > 0);
});

test('Edge case: huge console.log output stops cleanly at 10KB output budget', async () => {
  const code = [
    'let chunk = "0123456789";',
    'for (let i = 0; i < 6; i++) {',
    '  chunk = chunk + chunk;',
    '}',
    'for (let j = 0; j < 30; j++) {',
    '  console.log(chunk);',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'truncated');
  assert.equal(res.truncated, true);
  assert.equal(res.reason.code, 'MAX_OUTPUT_BYTES');
  assert.equal(res.reason.limit, DEFAULT_BUDGETS.maxOutputBytes);
  assert.ok(res.steps.some(s => s.event === 'output'));
});

test('Edge case: huge array (>200 items) is safely capped at 200 displayed elements', async () => {
  const code = [
    'const big = [];',
    'for (let i = 0; i < 250; i++) {',
    '  big[i] = i;',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const lastStep = res.steps[res.steps.length - 1];
  const bigVar = findVar(lastStep, 'big');
  assert.equal(bigVar.after.__type, 'Array');
  assert.equal(bigVar.after.length, 250);
  assert.equal(bigVar.after.truncated, true);
  assert.equal(bigVar.after.items.length, DEFAULT_BUDGETS.maxArrayItems);
  assert.equal(bigVar.after.items[0], 0);
  assert.equal(bigVar.after.items[199], 199);
});

test('Edge case: variables named with sensitive JS property names are tracked safely', async () => {
  const code = [
    'let constructor = 10;',
    'let toString = "safe";',
    'let hasOwnProperty = true;',
    'let __proto__ = 42;',
    'constructor = constructor + __proto__;'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);

  const last = res.steps[res.steps.length - 1];
  assert.equal(findVar(last, 'constructor').before, 10);
  assert.equal(findVar(last, 'constructor').after, 52);
  assert.equal(findVar(last, 'constructor').changed, true);
  assert.equal(findVar(last, 'toString').after, 'safe');
  assert.equal(findVar(last, 'hasOwnProperty').after, true);
  assert.equal(findVar(last, '__proto__').after, 42);
});

test('Edge case: sandbox exposes no fetch, setTimeout, DOM, or internal host bridge on globalThis', async () => {
  const code = [
    'const hasFetch = typeof fetch;',
    'const hasSetTimeout = typeof setTimeout;',
    'const hasDoc = typeof document;',
    'const hasWin = typeof window;',
    'const globalFetch = typeof globalThis.fetch;',
    'const globalBridge = typeof globalThis.__khatwaHostEmit;',
    'console.log(hasFetch, hasSetTimeout, hasDoc, hasWin, globalFetch, globalBridge);'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  const out = res.steps.find(s => s.event === 'output');
  assert.equal(out.output, 'undefined undefined undefined undefined undefined undefined');
});

test('Edge case: unsupported JS constructs are rejected with exact javascriptAdapter diagnostics', async () => {
  const jsAdapter = LanguageRegistry.get('javascript');
  const cases = [
    'const f = (x) => x + 1;',
    'class Box {}',
    'try { let a = 1; } catch (e) {}',
    'switch (1) { case 1: break; }',
    'var legacy = 5;'
  ];

  for (const snippet of cases) {
    const expected = jsAdapter.parse(snippet, null, null);
    assert.equal(expected.status, 'error');
    const actual = await traceJavaScript(snippet);
    assert.equal(actual.status, 'error');
    assert.equal(actual.truncated, false);
    assert.deepEqual(actual.steps, []);
    assert.deepEqual(actual.reason, expected.diagnostic);
  }
});

test('Edge case: runtime errors (ReferenceError & TypeError) produce error event with exact line without crashing', async () => {
  const refRes = await traceJavaScript('let a = 1;\nlet b = missingVar + 1;');
  assert.equal(refRes.status, 'error');
  assert.equal(refRes.truncated, false);
  const refErr = refRes.steps.find(s => s.event === 'error');
  assert.ok(refErr);
  assert.equal(refErr.line, 2);
  assert.match(refErr.output, /ReferenceError/);
  assert.equal(refRes.reason.line, 2);

  const typeRes = await traceJavaScript('const x = null;\nconst y = x.prop;');
  assert.equal(typeRes.status, 'error');
  const typeErr = typeRes.steps.find(s => s.event === 'error');
  assert.ok(typeErr);
  assert.equal(typeErr.line, 2);
  assert.match(typeErr.output, /TypeError/);
  assert.equal(typeRes.reason.line, 2);
});

test('Edge case: ASI (statements without semicolons) traces cleanly', async () => {
  const code = [
    'let a = 4',
    'let b = 6',
    'let c = a + b',
    'console.log(c)'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  assert.equal(res.truncated, false);
  assert.equal(res.steps.length, 5);
  assert.equal(findVar(res.steps[2], 'c').after, 10);
  assert.equal(res.steps[4].event, 'output');
  assert.equal(res.steps[4].output, '10');
});

test('Edge case: memory limit stops cleanly with MAX_MEMORY_BYTES and partial trace', async () => {
  const code = [
    'let s = "abcdefghij";',
    'for (let i = 0; i < 30; i++) {',
    '  s = s + s;',
    '}'
  ].join('\n');

  const res = await traceJavaScript(code, { memoryLimitBytes: 4 * 1024 * 1024 });
  assert.equal(res.status, 'truncated');
  assert.equal(res.truncated, true);
  assert.ok(res.steps.length > 0);
  assert.equal(res.reason.code, 'MAX_MEMORY_BYTES');
  assert.ok(res.reason.messageAr.includes('الذاكرة'));
  assert.ok(res.reason.messageEn.includes('memory limit'));
});

test('Edge case: calling fetch() or setTimeout() directly yields clean ReferenceError event', async () => {
  const fetchRes = await traceJavaScript('fetch("https://example.com");');
  assert.equal(fetchRes.status, 'error');
  const fetchErr = fetchRes.steps.find(s => s.event === 'error');
  assert.ok(fetchErr);
  assert.equal(fetchErr.line, 1);
  assert.match(fetchErr.output, /ReferenceError/);

  const timerRes = await traceJavaScript('setTimeout(1, 0);');
  assert.equal(timerRes.status, 'error');
  const timerErr = timerRes.steps.find(s => s.event === 'error');
  assert.ok(timerErr);
  assert.equal(timerErr.line, 1);
  assert.match(timerErr.output, /ReferenceError/);
});

test('Edge case: circular and deeply nested objects snapshot safely with [Circular] and [MaxDepth]', async () => {
  const code = [
    'const node = { name: "root" };',
    'node.self = node;',
    'const deep = { a: { b: { c: { d: { e: 1 } } } } };'
  ].join('\n');

  const res = await traceJavaScript(code);
  assert.equal(res.status, 'ok');
  const step2 = res.steps.find(s => s.event === 'line' && s.line === 2);
  assert.deepEqual(findVar(step2, 'node').after, { name: 'root', self: '[Circular]' });

  const step3 = res.steps.find(s => s.event === 'line' && s.line === 3);
  const deepVal = findVar(step3, 'deep').after;
  assert.equal(deepVal.a.b.c.d, '[MaxDepth]');
});

