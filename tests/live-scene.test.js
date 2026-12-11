const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { traceJavaScript } = require('../trace-worker.js');
const { normalizeWorkerResponse, buildStepViewModel, buildSceneModel } = require('../trace-player.js');

async function scene(source, i) {
  const trace = normalizeWorkerResponse({ result: await traceJavaScript(source) });
  return buildSceneModel(buildStepViewModel(trace, i, source));
}

test('scalar change shows the old value as a ghost and marks the box active', async () => {
  const s = await scene('let x = 2;\nx = 3;', 1);
  const box = s.boxes.find(b => b.name === 'x');
  assert.equal(box.text, '3');
  assert.equal(box.from, '2');
  assert.equal(box.changed, true);
});

test('first assignment is a new box without a ghost value', async () => {
  const s = await scene('let x = 2;', 0);
  const box = s.boxes.find(b => b.name === 'x');
  assert.equal(box.isNew, true);
  assert.equal(box.from, null);
});

test('array scene marks only the changed cell', async () => {
  const src = 'let a = [1, 2, 3];\na[1] = 9;';
  const trace = normalizeWorkerResponse({ result: await traceJavaScript(src) });
  let found = null;
  for (let i = 0; i < trace.steps.length; i++) {
    const b = buildSceneModel(buildStepViewModel(trace, i, src)).boxes.find(x => x.name === 'a' && x.changedCells.length);
    if (b) found = b;
  }
  assert.ok(found, 'no step marked a changed cell');
  assert.deepEqual(found.changedCells, [1]);
  assert.equal(found.items[1].text, '9');
});

test('terminal lines appear only after the print step', async () => {
  const src = 'let x = 1;\nconsole.log(x);';
  const trace = normalizeWorkerResponse({ result: await traceJavaScript(src) });
  const first = buildSceneModel(buildStepViewModel(trace, 0, src));
  assert.deepEqual(first.terminal, []);
  let sawPrint = false;
  for (let i = 0; i < trace.steps.length; i++) {
    const s = buildSceneModel(buildStepViewModel(trace, i, src));
    if (s.printed === '1') sawPrint = true;
  }
  assert.ok(sawPrint);
});

test('empty or missing trace gives an empty scene', () => {
  assert.deepEqual(buildSceneModel(null).boxes, []);
  assert.deepEqual(buildSceneModel({ hasSteps: false }).boxes, []);
});

test('scene markup escapes every value and is hidden from assistive tech', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="tpScene" aria-hidden="true"/);
  const src = fs.readFileSync(path.join(__dirname, '..', 'trace-player.js'), 'utf8');
  const fn = src.slice(src.indexOf('function renderScene'), src.indexOf('function renderAll'));
  for (const needle of ['esc(b.name)', 'esc(b.text)', 'esc(b.from)', 'esc(it.text)', 'esc(e.key)', 'esc(e.value)', 'esc(t.text)'])
    assert.ok(fn.includes(needle), needle);
});
