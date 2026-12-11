const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const app = source('app.js');
const context = vm.createContext({ document: { documentElement: { lang: 'en' } } });
const run = expression => vm.runInContext(expression, context);
run(app.slice(0, app.indexOf("$('playBtn').addEventListener('click',play)")));
const extras = source('extras.js');
run(extras.slice(extras.indexOf('  const EX = {'), extras.indexOf('  const EXTXT')));
const read = expression => JSON.parse(run('JSON.stringify(' + expression + ')'));

for (const id of ['strings', 'maps']) {
  const text = id === 'strings';
  for (const lang of ['python', 'js', 'java', 'cpp']) {
    test(id + ' trace in ' + lang, () => {
      Object.assign(context, { id, lang });
      run('current = lessons.find(l => l.id === id); language = lang');
      const lines = read('current[language]');
      assert.equal(lines.length, 4);
      lines.forEach(line => assert.doesNotMatch(line, /[\r\n]/));
      assert.deepEqual(read('getSteps().map(resolveActiveLine)'), [0, 1, 2, 3]);
      const steps = read('getSteps()');
      assert.deepEqual(steps.map(s => s.scene), text ? ['fill','select','count','join'] : ['fill','select','add','print']);
      assert.deepEqual(steps.map(s => s.output), [null, null, null, text ? 'CodeLab' : 2]);
      if (text) {
        assert.deepEqual(steps.map(s => [s.word, s.first, s.size]), [
          ['Code',null,null], ['Code','C',null], ['Code','C',4], ['Code','C',4]
        ]);
      } else {
        assert.deepEqual(steps.map(s => s.ali), [null,2,2,2]);
        assert.deepEqual(steps.map(s => s.points), [{Ali:2},{Ali:2},{Ali:2,Noor:3},{Ali:2,Noor:3}]);
      }
      assert.match(run('flowDescription()'), text ? /CodeLab/ : /Noor/);
    });
  }
  test(id + ' bilingual questions', () => {
    context.id = id;
    const questions = read('EX[id]');
    assert.deepEqual(questions.map(q => q.a), text ? [0,2] : [1,0]);
    for (const q of questions) {
      for (const lang of ['ar', 'en']) {
        assert.ok(q[lang].trim());
        assert.equal(q.o[lang].length, 3);
        assert.ok(q.o[lang].every(option => option.trim()));
        assert.ok(q[lang === 'ar' ? 'ea' : 'ee'].trim());
      }
    }
  });
}
test('Flow uses the lesson subtitle for an unknown template', () => {
  run("current = { id: 'unknown', title: 'Example', subtitle: 'Fallback sequence' }");
  assert.match(run('flowDescription()'), /Sequence: Fallback sequence/);
});
