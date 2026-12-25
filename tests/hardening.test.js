const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';

test('CSP meta is first-party only and has no eval or remote origins', () => {
  assert.ok(csp, 'CSP meta missing');
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'CSP must precede scripts');
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.doesNotMatch(csp, /'unsafe-eval'|https?:|\*/);
  const script = csp.split(';').find(d => d.trim().startsWith('script-src'));
  assert.doesNotMatch(script, /unsafe-inline|blob:|data:/);
});

test('every inline script is allowed by an exact sha256 in the CSP', () => {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1].replace(/\r\n/g, '\n'));
  assert.ok(inline.length >= 1);
  for (const body of inline) {
    const h = "'sha256-" + crypto.createHash('sha256').update(body).digest('base64') + "'";
    assert.ok(csp.includes(h), 'missing hash ' + h);
  }
  assert.equal([...csp.matchAll(/'sha256-/g)].length, inline.length, 'stale hash in CSP');
});

test('no runtime requests to third-party hosts for fonts or code', () => {
  for (const f of ['index.html', 'styles.css', 'app.js', 'extras.js', 'execution-view.js', 'trace-player.js', 'learning-path.js', 'custom-color.js', 'ai-track.js', 'reading-guide.js', 'orbit-portal.js']) {
    const s = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(s, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs/i, f);
  }
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)="https?:\/\/(?!khatwa-lab)/i);
});

test('self-hosted font files referenced by fonts.css exist with licenses', () => {
  const dir = path.join(root, 'vendor', 'fonts');
  const css = fs.readFileSync(path.join(dir, 'fonts.css'), 'utf8');
  const files = [...css.matchAll(/url\(\.\/([^)]+\.woff2)\)/g)].map(m => m[1]);
  assert.ok(files.length >= 10);
  for (const f of files) assert.ok(fs.statSync(path.join(dir, f)).size > 1000, f);
  assert.ok(html.includes('href="vendor/fonts/fonts.css"'));
  for (const n of ['cairo', 'ibm-plex-mono', 'ibm-plex-sans-arabic']) assert.match(fs.readFileSync(path.join(dir, 'LICENSE-' + n + '.txt'), 'utf8'), /SIL Open Font License/);
});

test('.nojekyll exists so Pages serves files as-is', () => {
  assert.ok(fs.existsSync(path.join(root, '.nojekyll')));
});
