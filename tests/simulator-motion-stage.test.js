const test = require('node:test');
const assert = require('node:assert/strict');
const { traceJavaScript } = require('../trace-worker.js');
const { normalizeWorkerResponse, buildStepViewModel, shouldAnimateStep, isScalarChange } = require('../trace-player.js');

test('the selected line, value and print follow separate trace events', async () => {
  const source = 'let x = 2;\nx = 3;\nconsole.log(x);';
  const result = await traceJavaScript(source);
  const trace = normalizeWorkerResponse({ result });
  const view = i => buildStepViewModel(trace, i, source);
  const first = view(0), update = view(1), line = view(2), print = view(3);
  assert.equal(first.vars[0].before.kind, 'uninitialized');
  assert.equal(first.vars[0].after.text, '2');
  assert.deepEqual([update.line, update.lineCode, update.vars[0].before.text, update.vars[0].after.text],
    [2, 'x = 3;', '2', '3']);
  assert.ok(isScalarChange(update.vars[0]));
  assert.equal(isScalarChange(line.vars[0]), false);
  assert.deepEqual([line.line, print.line, line.printedNow, print.printedNow], [3,3,false,true]);
  assert.deepEqual(print.outputs.map(o => o.text), ['3']);
  for (const i of [2,1,0]) assert.deepEqual(view(i).outputs, []);
});

test('only an adjacent forward button or playback transition permits motion', () => {
  assert.equal(shouldAnimateStep('advance', 1, 2, false), true);
  for (const [intent, from, to, reduced] of [
    ['advance',1,2,true], ['advance',1,3,false], ['advance',2,2,false],
    ['slider',1,2,false], ['back',2,1,false], ['restart',3,0,false], [undefined,2,2,false]
  ]) assert.equal(shouldAnimateStep(intent, from, to, reduced), false);
});

test('missing snapshots or output never synthesize a transition', () => {
  const trace = normalizeWorkerResponse({ result: { status:'ok', steps:[
    { line:1, event:'line', vars:[{ name:'x', after:3, changed:true }] },
    { line:1, event:'output' }
  ] } });
  const first = buildStepViewModel(trace, 0, 'x = 3;');
  assert.equal(first.vars[0].before.kind, 'unavailable');
  assert.equal(isScalarChange(first.vars[0]), false);
  const last = buildStepViewModel(trace, 1, 'x = 3;');
  assert.equal(last.printedNow, false);
  assert.deepEqual(last.outputs, []);
  assert.equal(buildStepViewModel(null, 0, '').hasSteps, false);
});

test('esc neutralizes injection payloads used by the new render paths', () => {
  const { esc } = require('../trace-player.js');
  for (const p of ['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', "'\"&<>"]) {
    const out = esc(p);
    assert.equal(/[<>"']/.test(out), false, out);
  }
});

test('current-print rows and event code are rendered through escaping sinks only', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'trace-player.js'), 'utf8');
  assert.match(src, /\$\{esc\(o\.text\)\}/);
  assert.match(src, /\$\('tpEventCode'\)\.textContent\s*=/);
  assert.doesNotMatch(src, /tpEventCode'\)\.innerHTML/);
});

test('console log box does not re-announce the whole log on every step', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="tpConsoleBox"[^>]*aria-live="off"/);
});
