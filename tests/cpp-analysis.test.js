'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeJob, LanguageRegistry } = require('../exec-worker.js');

test('C++ syntax produces real source locations, loop and I/O nodes without execution', () => {
  const code='#include <iostream>\nint main() {\n  int n = 0;\n  std::cin >> n;\n  while (n > 0) {\n    if (n == 2) {\n      std::cout << n;\n    } else {\n      n -= 1;\n    }\n    n--;\n  }\n  return 0;\n}';
  const result=analyzeJob({language:'cpp',source:code});
  assert.equal(result.status,'ok');
  const at=(kind,line)=>result.graph.nodes.some(n=>n.kind===kind && n.loc.startLine===line);
  assert.ok(at('loop',5) && at('decision',6) && at('io',4) && at('io',7) && at('return',13));
  assert.ok(result.graph.edges.some(e=>e.role==='true'));
  assert.ok(result.graph.edges.some(e=>e.role==='false'));
});

test('C++ scope offsets are preserved and unsupported structures create no graph', () => {
  const cpp=LanguageRegistry.get('cpp');
  assert.equal(cpp.id,'cpp');
  const examples=cpp.examples.map(x=>x.code);
  for (const source of examples) assert.equal(analyzeJob({language:'cpp',source}).status,'ok');
  const scoped=analyzeJob({language:'cpp',source:examples[1],selection:{startLine:20,totalLines:50}});
  assert.equal(scoped.status,'ok');
  assert.ok(scoped.graph.nodes.some(n=>n.kind==='loop' && n.loc.startLine===22));
  for (const source of ['int main( {','struct Color { int r; };','int main(){ switch(1){ default: break; }}','#define N 5\nint main(){return N;}','int main(){int x = [](){return 4;}(); return x;}']) {
    const r=analyzeJob({language:'cpp',source});
    assert.equal(r.status,'error',source);
    assert.equal(r.graph,undefined);
  }
});
