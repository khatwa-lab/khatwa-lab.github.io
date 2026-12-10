'use strict';

const assert = require('assert');
const Engine = require('../exec-worker.js');

function findEdgeNodeCollisions(graph) {
  const collisions = [];
  for (const e of graph.edges) {
    const pts = e.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
      for (const n of graph.nodes) {
        if (n.id === e.from || n.id === e.to) continue;
        const nx1 = n.x + 1, nx2 = n.x + n.w - 1;
        const ny1 = n.y + 1, ny2 = n.y + n.h - 1;
        if (maxX > nx1 && minX < nx2 && maxY > ny1 && minY < ny2) {
          collisions.push({ edge: e.id, role: e.role, from: e.from, to: e.to, hitsNode: n.id, nodeCode: n.codeText });
        }
      }
    }
  }
  return collisions;
}

// 1. Nested if & if/else inside a loop with break and continue: exact edges, line ranges, and zero node collisions
{
  const snippets = [
    [
      'for n in nums:',
      '    if n < 0:',
      '        continue',
      '    if n == 99:',
      '        break',
      '    print(n)',
      'print("done")'
    ].join('\n'),
    [
      'for n in nums:',
      '    if n < 0:',
      '        break',
      '    else:',
      '        continue',
      'print("done")'
    ].join('\n')
  ];

  for (const src of snippets) {
    const res = Engine.analyzeJob({ source: src });
    assert.strictEqual(res.status, 'ok');
    const g = res.graph;
    const loopNode = g.nodes.find(n => n.kind === 'loop');
    const contNode = g.nodes.find(n => n.kind === 'jump' && n.codeText === 'continue');
    const brkNode = g.nodes.find(n => n.kind === 'jump' && n.codeText === 'break');
    const doneNode = g.nodes.find(n => n.kind === 'io' && n.codeText.includes('"done"'));

    assert(loopNode && contNode && brkNode && doneNode, 'Expected loop, continue, break, and post-loop nodes');

    // continue routes back to loop header
    const contEdges = g.edges.filter(e => e.from === contNode.id);
    assert.strictEqual(contEdges.length, 1);
    assert.strictEqual(contEdges[0].to, loopNode.id);
    assert.strictEqual(contEdges[0].role, 'back');

    // break routes out to post-loop statement
    const brkEdges = g.edges.filter(e => e.from === brkNode.id);
    assert.strictEqual(brkEdges.length, 1);
    assert.strictEqual(brkEdges[0].to, doneNode.id);

    // Zero edge segments pass through sibling branch nodes
    assert.deepStrictEqual(findEdgeNodeCollisions(g), []);
  }
}

// 2. Top-level function with early return: early return has zero outgoing fallthrough edges
{
  const src = [
    'def clamp_positive(x):',
    '    if x <= 0:',
    '        return 0',
    '    y = x * 2',
    '    return y'
  ].join('\n');

  const res = Engine.analyzeJob({ source: src });
  assert.strictEqual(res.status, 'ok');
  const g = res.graph;
  const dec = g.nodes.find(n => n.kind === 'decision');
  const earlyRet = g.nodes.find(n => n.kind === 'return' && n.codeText === 'return 0');
  const assignY = g.nodes.find(n => n.kind === 'process' && n.codeText === 'y = x * 2');
  const finalRet = g.nodes.find(n => n.kind === 'return' && n.codeText === 'return y');

  assert.strictEqual(earlyRet.loc.startLine, 3);
  assert.strictEqual(assignY.loc.startLine, 4);
  assert.strictEqual(finalRet.loc.startLine, 5);
  assert.strictEqual(g.edges.filter(e => e.from === earlyRet.id).length, 0, 'Early return must not fall through');
  assert(g.edges.some(e => e.from === dec.id && e.to === earlyRet.id && e.role === 'true' && e.labelAr === 'نعم' && e.labelEn === 'True'));
  assert(g.edges.some(e => e.from === dec.id && e.to === assignY.id && e.role === 'false' && e.labelAr === 'لا' && e.labelEn === 'False'));
  assert(g.edges.some(e => e.from === assignY.id && e.to === finalRet.id));
  assert.deepStrictEqual(findEdgeNodeCollisions(g), []);
}

// 3. Malformed assignment `x =` produces clear line-specific syntax diagnostic in AR and EN
{
  const res = Engine.analyzeJob({ source: 'total = 5\nx =\nprint(total)' });
  assert.strictEqual(res.status, 'error');
  assert.strictEqual(res.diagnostic.category, 'syntax');
  assert.strictEqual(res.diagnostic.line, 2);
  assert(res.diagnostic.messageAr.includes('2'));
  assert(res.diagnostic.messageEn.includes('line 2'));
}

{
  const selection = { startLine: 25001, totalLines: 80000 };
  const result = Engine.analyzeJob({ source: 'value = 7\nprint(value)', selection });
  assert.strictEqual(result.status, 'ok');
  assert.deepStrictEqual(result.coverage.analyzedRanges, [{ startLine: 25001, endLine: 25002 }]);
  assert.strictEqual(result.coverage.excludedLines, 79998);
  assert(result.graph.nodes.some(node => node.loc.startLine === 25002));
  const invalid = Engine.analyzeJob({ source: 'if value\n    print(value)', selection });
  assert.strictEqual(invalid.diagnostic.code, 'MISSING_COLON_IF');
  assert.strictEqual(invalid.diagnostic.line, 25001);
}

console.log('✓ Python diagram regressions and selected-source offsets passed');
