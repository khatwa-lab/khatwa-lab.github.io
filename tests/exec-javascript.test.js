const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../exec-worker.js');
const adapter = engine.LanguageRegistry.get('javascript');
const analyze = source => engine.analyzeJob({ language: 'javascript', source });
const expected = [['process', 'io'], ['process', 'decision', 'io'], ['loop','io'], ['func_start','return','process']];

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
  taggedTemplate: 'const s = tag`hello`;', generator: 'function* f() {}',
  await: 'await f();', forIn: 'for (const k in obj) {}', doWhile: 'do {} while (x);',
  regex: 'const r = /abc/i;', thisValue: 'const me = this;', arrayPattern: 'const [x] = xs;',
  bitwise: 'let x = a & b;', optional: 'foo?.bar;', foreignMethod: 'items.sort();',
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

const supported = [
  ["declarations and arithmetic","let n = 8; const k = (n + 4 - 2) * 3 / 2 % 4 ** 2;",4,3],
  ["comparisons and logic","const yes = !(a === b) && a !== c || a <= b && b >= c || a < c || b > c;",3,2],
  ["compound assignment and updates","let i = 1; i += 2; i *= 3; i--; ++i;",7,6],
  ["else if","if (a) { f(); } else if (b) { g(); } else { h(); }",7,8],
  ["classic for","for (let i = 0; i < 3; i++) { console.log(i); }",4,4],
  ["for of","for (const v of [1, 2]) { console.log(v); }",4,4],
  ["while, break and continue","while (x) { if (y) { break; } continue; }",6,7],
  ["function, return and call","function f(n) { return n + 1; }\nconst y = f(2);",5,3],
  ["arrays, indexing and objects","const a = [4, 5]; const p = {value: a[0]}; console.log(p.value);",5,4],
  ["Map operations","const m = new Map(); m.set('Ali',2); const n = m.get('Ali'); const ok = m.has('Ali'); m.delete('Ali'); console.log(m.size);",8,7],
  ["strings and templates","const s = 'Hi'; console.log(`${s} ${1+2}`);",4,3],
  ["ASI and division","const n = 12\nconst result = n / 3\nconsole.log(result)",5,4]
];
for (const [name, source, nodes, edges] of supported) {
  test(name + ' graph topology', () => {
    const result = analyze(source);
    assert.equal(result.status, 'ok');
    assert.deepEqual([result.graph.nodes.length, result.graph.edges.length], [nodes, edges]);
  });
}

test('function headers follow the source language', () => {
  const js = analyze('function double(n) { return n * 2; }');
  const py = engine.analyzeJob({ source: 'def double(n):\n    return n * 2' });
  assert.equal(js.graph.containers[0].signature, 'function double(n)');
  assert.equal(py.graph.containers[0].signature, 'def double(n)');
});

test('syntax diagnostics use the original line and a one-based column', () => {
  const result = adapter.parse('let x = 1;\nconst y = ;', null, null, { startLine: 20, totalLines: 50 });
  assert.equal(result.diagnostic.code, 'JS_SYNTAX');
  assert.deepEqual([result.diagnostic.line, result.diagnostic.col], [21, 11]);
  assert.match(result.diagnostic.messageEn, /line 21, column 11/);
  assert.match(result.diagnostic.messageAr, /21.*11/);
});

test('outline can locate supported functions beside an unsupported statement', () => {
  const source = 'class X {}\nfunction sum(a,b) {\n  return a+b;\n}\nlet n = sum(1,2);';
  const outline = adapter.scanOutline(source);
  assert.deepEqual(outline.units.map(u => [u.kind, u.startLine, u.endLine]), [
    ['region',1,1], ['function',2,4], ['region',5,5]
  ]);
  const range = adapter.snapCustomRange(outline, 3, 3);
  assert.equal(adapter.parse(source, range).ir.functions[0].loc.startLine, 2);
  const selection = adapter.parse('returnValue();', null, null, { startLine: 33, totalLines: 40 });
  assert.equal(selection.ir.body[0].loc.startLine, 33);
});

test('oversize input rejected in analysis and outline modes', () => {
  const source = 'x'.repeat(engine.BUDGETS.MAX_INPUT_BYTES + 1);
  for (const mode of ['analyze', 'outline']) {
    const result = engine.analyzeJob({ language: 'javascript', source, mode });
    assert.equal(result.diagnostic.code, 'MAX_INPUT_BYTES');
    assert.equal(result.diagnostic.measured, source.length);
  }
});

for (const [code, limit] of Object.entries({
  MAX_LINE_CHARS: 3, MAX_TOKENS: 2, MAX_AST_NODES: 2, MAX_NESTING_DEPTH: 1,
  WATCHDOG_MS: 0, MAX_CHART_NODES: 1, MAX_CHART_EDGES: 1
})) {
  test('JavaScript respects ' + code, () => {
    const result = engine.analyzeJob({ language: 'javascript', source: 'let x = 1;', budgets: { [code]: limit } });
    assert.equal(result.diagnostic.code, code);
    assert.ok(result.diagnostic.messageEn && result.diagnostic.messageAr);
  });
}

test('serialized Python worker never imports Acorn; URL worker loads it on first JS job', () => {
  const imports = [];
  const sandbox = vm.createContext({ location: { protocol: 'http:' } });
  sandbox.importScripts = name => {
    imports.push(name);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), sandbox);
  };
  vm.runInContext('(' + engine._factory.toString() + ')(globalThis)', sandbox);
  const local = sandbox.KhatwaExecEngine;
  assert.equal(local.analyzeJob({ source: 'x = 2' }).status, 'ok');
  assert.deepEqual(imports, []);
  assert.equal(sandbox.acorn, undefined);
  for (const example of adapter.examples) {
    assert.equal(local.analyzeJob({ language: 'javascript', source: example.code }).status, 'ok');
  }
  assert.deepEqual(imports, ['vendor/acorn.js']);
  assert.equal(sandbox.acorn.version, '8.19.2');
});
