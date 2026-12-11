const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const dir = path.join(root, 'vendor', 'lucide', 'icons');
const inner = s => s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\r?\n\s*/g, '').trim();

const pages = ['index.html', 'security.html'].map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')]);

test('every inline sprite symbol is identical to its vendored Lucide file, and every vendored icon is used', () => {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.svg'));
  const seen = new Set();
  for (const [name, page] of pages) {
    const symbols = [...page.matchAll(/<symbol id="lc-([a-z-]+)" viewBox="0 0 24 24">(.*?)<\/symbol>/g)];
    assert.ok(symbols.length >= 4, name);
    for (const [, id, body] of symbols) {
      assert.equal(body, inner(fs.readFileSync(path.join(dir, id + '.svg'), 'utf8')), name + ' ' + id);
      seen.add(id);
    }
    for (const [, ref] of page.matchAll(/href="#lc-([a-z-]+)"/g)) assert.ok(page.includes('id="lc-' + ref + '"'), name + ' missing ' + ref);
  }
  for (const f of files) assert.ok(seen.has(f.replace('.svg', '')), 'unused vendored icon ' + f);
});

test('vendored icons keep their license and source notice', () => {
  assert.match(fs.readFileSync(path.join(root, 'vendor/lucide/LICENSE'), 'utf8'), /ISC License/);
  assert.match(fs.readFileSync(path.join(root, 'vendor/lucide/README.md'), 'utf8'), /lucide-static@1\.90\.0/);
  for (const f of fs.readdirSync(dir)) assert.match(fs.readFileSync(path.join(dir, f), 'utf8'), /lucide-static v1\.90\.0 - ISC/);
});

test('every icon the player references exists in the sprite and sprite has no scripts', () => {
  const src = fs.readFileSync(path.join(root, 'trace-player.js'), 'utf8');
  const used = new Set([...src.matchAll(/ico\('([a-z-]+)'/g)].map(m => m[1]).concat([...src.matchAll(/icon: '([a-z-]+)'/g)].map(m => m[1]), ['check', 'loader-circle', 'circle-alert', 'circle']));
  for (const n of used) assert.ok(html.includes('id="lc-' + n + '"'), n);
  const sprite = html.slice(html.indexOf('<svg id="lucideSprite"'), html.indexOf('</svg>', html.indexOf('<svg id="lucideSprite"')) + 6);
  assert.doesNotMatch(sprite, /<script|on\w+=|href=/i);
});

test('ico() output is a fixed-shape string and event labels are escaped', () => {
  const { ico } = require('../trace-player.js');
  assert.equal(ico('play'), '<svg class="ui-ico" aria-hidden="true"><use href="#lc-play"/></svg>');
  assert.match(ico('step-back', true), /rtl-flip/);
  const src = fs.readFileSync(path.join(root, 'trace-player.js'), 'utf8');
  assert.match(src, /chip\.innerHTML = .*esc\(eventMeta\.label\)/);
});
