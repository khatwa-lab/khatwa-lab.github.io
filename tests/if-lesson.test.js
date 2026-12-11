const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
// Load the lesson model and functions up to DOM event registration.
const entry = source.indexOf("$('playBtn').addEventListener('click',play)");
assert.ok(entry > 0);
const model = vm.createContext({ document: { documentElement: { lang: 'en' } } });
vm.runInContext(source.slice(0, entry), model);

for (const score of [49, 50]) {
  for (const lang of ['python', 'js', 'java', 'cpp']) {
    test(`if lesson at ${score} in ${lang}`, () => {
      Object.assign(model, { score, lang });
      const { steps, code } = JSON.parse(vm.runInContext(`
        current = lessons.find(lesson => lesson.id === 'if');
        grade = score;
        language = lang;
        JSON.stringify({ steps: getSteps(), code: current[language] });
      `, model));
      const pass = score === 50;
      const output = pass ? 'Pass' : 'Try again';
      const value = String(score);
      const condition = lang === 'python' ? (pass ? 'True' : 'False') : String(pass);
      assert.deepEqual(steps.map(s => s.branch), ['pending', 'pending', pass ? 'if' : 'else']);
      assert.deepEqual(steps.map(s => s.output), [null, null, output]);
      assert.deepEqual(steps.map(s => s.lines[lang] + 1), [1, 2, pass ? 3 : 5]);
      assert.ok(code[steps[2].lines[lang]].includes('"' + output + '"'));
      assert.deepEqual(steps.map(s => s.vars.map(v => [v.id, v.before, v.after, v.changed])), [
        [['grade', '\u2014', value, true], ['cond', '\u2014', '\u2014', false]],
        [['grade', value, value, false], ['cond', '\u2014', condition, true]],
        [['grade', value, value, false], ['cond', condition, condition, false]],
      ]);
      for (const line of code) assert.doesNotMatch(line, /[\r\n]/);
      if (lang === 'cpp') assert.ok(code[steps[2].lines.cpp].includes('"\\n"'));
    });
  }
}
