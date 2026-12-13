'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  STARTER_EXAMPLES,
  UI_TIMEOUT_MS,
  highlightJavaScriptLine,
  describeValue,
  normalizeWorkerResponse,
  buildStepViewModel
} = require('../trace-player.js');
const { traceJavaScript } = require('../trace-worker.js');

test('normal step: converts trace step to UI view model with before/after and hides future output', () => {
  const source = 'let x = 2;\nx = x + 3;\nconsole.log(x);';
  const msg = {
    id: 1,
    type: 'trace',
    result: {
      status: 'ok',
      truncated: false,
      steps: [
        {
          n: 1, line: 1, col: 1, event: 'line', depth: 0,
          vars: [{ name: 'x', scope: 'global', before: { __type: 'uninitialized' }, after: 2, changed: true }]
        },
        {
          n: 2, line: 2, col: 1, event: 'line', depth: 0,
          vars: [{ name: 'x', scope: 'global', before: 2, after: 5, changed: true }]
        },
        {
          n: 3, line: 3, col: 1, event: 'line', depth: 0,
          vars: [{ name: 'x', scope: 'global', before: 5, after: 5, changed: false }]
        },
        {
          n: 4, line: 3, col: 1, event: 'output', depth: 0,
          vars: [{ name: 'x', scope: 'global', before: 5, after: 5, changed: false }],
          output: '5'
        }
      ]
    }
  };

  const norm = normalizeWorkerResponse(msg);
  assert.equal(norm.status, 'ok');
  assert.equal(norm.steps.length, 4);

  // الخطوة 1: x تغيّر من غير مهيأ إلى 2، ولا يوجد ناتج بعد
  const vm0 = buildStepViewModel(norm, 0, source);
  assert.equal(vm0.stepNumber, 1);
  assert.equal(vm0.totalSteps, 4);
  assert.equal(vm0.line, 1);
  assert.equal(vm0.vars[0].changed, true);
  assert.equal(vm0.vars[0].before.kind, 'uninitialized');
  assert.equal(vm0.vars[0].before.text, '—');
  assert.equal(vm0.vars[0].after.text, '2');
  assert.deepEqual(vm0.outputs, []);

  // الخطوة 3: قبل طباعة console.log مباشرة -> لا يوجد ناتج بعد
  const vm2 = buildStepViewModel(norm, 2, source);
  assert.equal(vm2.vars[0].changed, false);
  assert.deepEqual(vm2.outputs, []);

  // الخطوة 4: حدث output -> يظهر الناتج الآن فقط
  const vm3 = buildStepViewModel(norm, 3, source);
  assert.equal(vm3.event, 'output');
  assert.deepEqual(vm3.outputs, [{ n: 4, line: 3, text: '5' }]);
});

test('array descriptor: handles normal arrays and truncated >200 arrays safely', () => {
  const normal = describeValue([10, 20, 30]);
  assert.equal(normal.kind, 'array');
  assert.equal(normal.length, 3);
  assert.equal(normal.truncated, false);
  assert.deepEqual(normal.items, [
    { index: 0, text: '10' },
    { index: 1, text: '20' },
    { index: 2, text: '30' }
  ]);

  const capped = describeValue({
    __type: 'Array',
    length: 250,
    items: [0, 1, 2],
    truncated: true
  });
  assert.equal(capped.kind, 'array');
  assert.equal(capped.length, 250);
  assert.equal(capped.truncated, true);
  assert.equal(capped.remaining, 247);
  assert.equal(capped.items.length, 3);
});

test('map and object descriptors: extracts key-value entries and truncation metadata', () => {
  const mapDesc = describeValue({
    __type: 'Map',
    size: 2,
    entries: [['sara', 95], ['ali', 82]],
    truncated: false
  });
  assert.equal(mapDesc.kind, 'map');
  assert.equal(mapDesc.size, 2);
  assert.equal(mapDesc.truncated, false);
  assert.deepEqual(mapDesc.entries, [
    { key: '"sara"', value: '95' },
    { key: '"ali"', value: '82' }
  ]);

  const objDesc = describeValue({ ok: true, count: 3, __truncatedKeys: 4 });
  assert.equal(objDesc.kind, 'object');
  assert.equal(objDesc.truncated, true);
  assert.equal(objDesc.remaining, 4);
  assert.equal(objDesc.entries.length, 2);
});

test('budget truncation: preserves partial steps alongside bilingual diagnostic', () => {
  const msg = {
    id: 2,
    type: 'trace',
    result: {
      status: 'truncated',
      truncated: true,
      steps: [
        { n: 1, line: 1, col: 1, event: 'line', depth: 0, vars: [{ name: 'i', scope: 'global', before: { __type: 'uninitialized' }, after: 0, changed: true }] },
        { n: 2, line: 2, col: 8, event: 'line', depth: 0, vars: [{ name: 'i', scope: 'global', before: 0, after: 1, changed: true }] }
      ],
      reason: {
        category: 'budget',
        code: 'MAX_TRACE_STEPS',
        line: 2,
        col: 8,
        messageAr: 'تجاوز التتبّع الحد الأقصى للخطوات.',
        messageEn: 'Trace exceeded the maximum step budget.'
      }
    }
  };

  const norm = normalizeWorkerResponse(msg);
  assert.equal(norm.status, 'truncated');
  assert.equal(norm.truncated, true);
  assert.equal(norm.steps.length, 2);
  assert.equal(norm.diagnostic.code, 'MAX_TRACE_STEPS');

  const vm = buildStepViewModel(norm, 1, 'let i = 0;\nwhile (true) { i++; }');
  assert.equal(vm.hasSteps, true);
  assert.equal(vm.stepNumber, 2);
  assert.equal(vm.truncated, true);
  assert.equal(vm.diagnostic.category, 'budget');
});

test('unexpected worker messages: handled cleanly as internal errors without crashing', () => {
  const badInputs = [
    null,
    undefined,
    'raw-string',
    {},
    { id: 1, type: 'trace', result: null },
    { id: 1, type: 'trace', result: { status: 'weird', steps: [] } },
    { id: 1, type: 'trace', result: { status: 'ok', steps: 'not-an-array' } },
    { id: 1, type: 'trace', result: { status: 'ok', steps: [{ event: 'unknown_event' }] } }
  ];

  for (const bad of badInputs) {
    const norm = normalizeWorkerResponse(bad);
    assert.equal(norm.status, 'error');
    assert.deepEqual(norm.steps, []);
    assert.equal(norm.truncated, false);
    assert.ok(norm.diagnostic);
    assert.ok(norm.diagnostic.messageAr.length > 0);
    assert.ok(norm.diagnostic.messageEn.length > 0);
  }
});

test('highlightJavaScriptLine escapes HTML/XSS payloads safely and highlights tokens', () => {
  const html = highlightJavaScriptLine('const tag = "<img src=x onerror=alert(1)>"; // note');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('<span class="kw">const</span>'));
  assert.ok(html.includes('<span class="exec-tok-comment">// note</span>'));
});

test('all 5 starter examples run cleanly through trace-worker and produce expected outputs', async () => {
  assert.equal(STARTER_EXAMPLES.length, 5);
  assert.equal(UI_TIMEOUT_MS, 5000);
  const expectedOutputs = ['24', 'Pass', '95', '6', '11'];

  for (let i = 0; i < STARTER_EXAMPLES.length; i++) {
    const ex = STARTER_EXAMPLES[i];
    const raw = await traceJavaScript(ex.code);
    const norm = normalizeWorkerResponse({ id: i + 1, type: 'trace', result: raw });
    assert.equal(norm.status, 'ok', `starter ${ex.id} should succeed`);
    assert.ok(norm.steps.length >= 4, `starter ${ex.id} should have steps`);
    const lastVm = buildStepViewModel(norm, norm.steps.length - 1, ex.code);
    assert.equal(lastVm.outputs.length, 1);
    assert.equal(lastVm.outputs[0].text, expectedOutputs[i]);
  }
});
