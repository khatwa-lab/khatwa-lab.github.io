const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { analyzeJob } = require('../exec-worker.js');
const { traceJavaScript } = require('../trace-worker.js');
const { STARTER_EXAMPLES, normalizeWorkerResponse, buildStepViewModel, buildFlowOverlay } = require('../trace-player.js');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('five new lessons have valid line mappings, bilingual exercises and correct JavaScript output', () => {
  const app = read('app.js');
  const extras = read('extras.js');
  const ctx = vm.createContext({document:{documentElement:{lang:'en'}}});
  vm.runInContext(app.slice(0,app.indexOf("$('playBtn').addEventListener('click',play)")),ctx);
  vm.runInContext(extras.slice(extras.indexOf('  const EX = {'),extras.indexOf('  const EXTXT')),ctx);
  const entries = JSON.parse(vm.runInContext('JSON.stringify(lessons.filter(l => l.sampleOutput).map(l => [l,EX[l.id]]))',ctx));
  assert.equal(entries.length,5);
  for (const [lesson,items] of entries) {
    assert.ok(items[0].ar && items[0].en && items[0].ea && items[0].ee);
    assert.match(read('learning-path.js'),new RegExp(lesson.id));
    for (const step of lesson.steps) {
      assert.ok(step.msg && step.msgEn);
      for (const lang of ['python','js','java','cpp']) {
        assert.ok(Number.isInteger(step.lines[lang]) && step.lines[lang] >= 0 && step.lines[lang] < lesson[lang].length);
      }
    }
    const output = [];
    const input = lesson.js.join('\n').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
    vm.runInNewContext(input,{console:{log:(...args)=>output.push(args.join(' '))}},{timeout:500});
    assert.equal(output.join('\n'),lesson.sampleOutput,lesson.id);
  }
});

test('condition + loop shows only observed branch and loop edges; rewind removes future edges and output', async () => {
  const ex=STARTER_EXAMPLES.find(x=>x.id==='loop-branch');
  for (const [n,out,roles] of [[2,'11',['loop','true','false','back']],[1,'1',['loop','false']],[0,'0',['exit']]]) {
    const source=ex.code.replace('const n = 2;', 'const n = '+n+';');
    const raw=await traceJavaScript(source);
    const trace=normalizeWorkerResponse({id:1,type:'trace',result:raw});
    const graph=analyzeJob({language:'javascript',source}).graph;
    assert.equal(trace.status,'ok');
    const final=buildFlowOverlay(graph,trace.steps,trace.steps.length-1);
    const observed=graph.edges.filter(e=>final.traversed.has(e.id)).map(e=>e.role);
    const relevant=observed.filter(role=>['loop','true','false','back','exit'].includes(role));
    assert.deepEqual([...new Set(relevant)].sort(),roles.sort(),'n='+n+' got '+observed.join(','));
    assert.equal(buildStepViewModel(trace,trace.steps.length-1,source).outputs.at(-1).text,out);
    const first=buildFlowOverlay(graph,trace.steps,0);
    assert.equal(first.visited.size,1);
    assert.equal(first.traversed.size,0);
    assert.equal(buildStepViewModel(trace,0,source).outputs.length,0);
  }
});

test('ambiguous source locations do not light a node or infer a route', () => {
  const graph = analyzeJob({language:'javascript',source:'let n=2; n=3;\nconsole.log(n);'}).graph;
  const steps = [{line:1},{line:2}];
  assert.equal(buildFlowOverlay(graph,steps,0).active,null);
  assert.equal(buildFlowOverlay(graph,steps,1).traversed.size,0);
});

test('editor previews distinct languages without advertising an unverified runtime', () => {
  const { EDITOR_LANGUAGES: languages, getWritingHint } = require('../trace-player.js');
  assert.deepEqual(Object.keys(languages), ['javascript', 'python', 'cpp']);
  assert.deepEqual(Object.values(languages).map(x => x.runtime), [true, false, false]);
  assert.match(languages.cpp.initial, /std::cout.*'\\n'/);
  assert.match(getWritingHint('python', '').en, /print/);
  assert.match(getWritingHint('cpp', '').en, /iostream/);
  assert.match(getWritingHint('javascript', 'const a =', {line: 2}).en, /^Line 2:/);
  assert.match(getWritingHint('missing', '').en, /Choose/);
});
