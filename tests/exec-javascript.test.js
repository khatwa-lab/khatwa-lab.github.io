const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../exec-worker.js');
const adapter = engine.LanguageRegistry.get('javascript');
const analyze = source => engine.analyzeJob({ language: 'javascript', source });
const expected = [['process', 'decision', 'io'], ['loop','io'], ['func_start','return','process']];

adapter.examples.forEach(({ id, code }, i) => {
  test('JavaScript graph: ' + id, () => {
    const result = analyze(code);
    assert.equal(result.status, 'ok');
    assert.equal(result.ir.language, 'javascript');
    for (const kind of expected[i]) assert.ok(result.graph.nodes.some(n => (n.kind || n.role) === kind));
    assert.ok(result.graph.edges.length);
  });
});

for (const [name, code] of Object.entries({
  arrow: 'const f = x => x;', class: 'class X {}', try: 'try {} finally {}',
  switch: 'switch (x) {}', async: 'async function f() {}',
  destructuring: 'const {x} = obj;', module: 'export const x = 1;',
  import: 'import x from "x";', spread: 'const xs = [...ys];',
  template: 'const s = `hello`;', generator: 'function* f() {}',
  constructor: 'new Date();', nested: 'if (x) { function f() {} }'
})) {
  test('reject ' + name + ' with a bilingual source location', () => {
    const result = analyze('let grade = 50;\n' + code);
    assert.equal(result.status, 'error');
    const d = result.diagnostic;
    assert.equal(d.code, 'UNSUPPORTED_CONSTRUCT');
    assert.equal(d.line, 2);
    assert.match(d.messageAr, /غير مدعوم/);
    assert.match(d.messageEn, /Unsupported JavaScript.*line 2/);
  });
}

test('while, for-of, jumps, strings, objects, arrays and Map', () => {
  const result = analyze([
    'let n = 1;', 'const entries = [["Ali", n]];', 'const points = new Map(entries);',
    'const row = {name: "Ali"};', 'for (const entry of entries) {',
    '  if (entry[0] === row.name) { continue; }', '  break;', '}',
    'while (n > 0) { n -= 1; }'
  ].join('\n'));
  assert.equal(result.status, 'ok');
  const loop = result.ir.body.find(n => n.kind === 'Loop');
  assert.equal(loop.body[0].arms[0].body[0].jumpKind, 'continue');
  assert.equal(loop.body[1].jumpKind, 'break');
});

test('outline, snapped range and selected source locations', () => {
  const source = 'let x = 1;\nfunction f(n) {\n  return n;\n}';
  const outline = adapter.scanOutline(source);
  assert.equal(outline.functionsCount, 1);
  const range = adapter.snapCustomRange(outline, 3, 3);
  assert.deepEqual([range.startLine, range.endLine], [2, 4]);
  const result = adapter.parse(source, range);
  assert.equal(result.ir.functions[0].body[0].loc.startLine, 3);
});

test('serialized Blob factory includes the vendored Acorn distribution', () => {
  const normalize = s => s.replace(/\r\n/g, '\n');
  const vendor = fs.readFileSync(path.join(__dirname, '../vendor/acorn.js'), 'utf8');
  const factory = engine._factory.toString();
  assert.ok(normalize(factory).includes(normalize(vendor)));
  const sandbox = vm.createContext({ location: { protocol: 'blob:' } });
  vm.runInContext('(' + factory + ')(globalThis)', sandbox);
  const parsed = sandbox.KhatwaExecEngine.analyzeJob({ language: 'javascript', source: adapter.examples[0].code });
  assert.equal(parsed.status, 'ok');
  assert.equal(sandbox.acorn.version, '8.15.0');
});
