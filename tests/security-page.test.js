const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'security.html'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('security page has its own strict CSP with no inline script or remote origin', () => {
  const csp = (page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
  assert.ok(csp);
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /connect-src 'none'/);
  assert.doesNotMatch(csp, /unsafe-|https?:|\*/);
  assert.doesNotMatch(page, /<script>|\son\w+=|style="/i);
  assert.doesNotMatch(page, /(src|href)="https?:/i);
});

test('security page is bilingual and states the open issues honestly', () => {
  const ar = (page.match(/data-l="ar"/g) || []).length, en = (page.match(/data-l="en"/g) || []).length;
  assert.equal(ar, en);
  for (const word of ['unsafe-inline', 'frame-ancestors', 'Firefox', 'Safari', 'file://', 'QuickJS']) assert.ok(page.includes(word), word);
});

test('limits stated on the page match the real trace-worker defaults', () => {
  const w = fs.readFileSync(path.join(root, 'trace-worker.js'), 'utf8');
  const get = k => Number((w.match(new RegExp(k + ':\\s*([0-9* ]+)')) || [])[1].split('*').reduce((a, b) => a * Number(b), 1));
  assert.equal(get('maxSteps'), 2000);
  assert.equal(get('timeoutMs'), 1500);
  assert.equal(get('memoryLimitBytes'), 32 * 1024 * 1024);
  assert.equal(get('maxStackSizeBytes'), 256 * 1024);
  assert.equal(get('maxOutputBytes'), 10 * 1024);
  assert.equal(get('maxCallDepth'), 100);
  for (const t of ['2000', '1.5', '32 MB', '256 KB', '10 KB', '100']) assert.ok(page.includes(t), t);
});

test('the main page links to the security page and no code does network requests', () => {
  assert.match(index, /href="security\.html"/);
  for (const f of ['app.js', 'extras.js', 'execution-view.js', 'trace-player.js', 'learning-path.js', 'custom-color.js', 'ai-track.js', 'security.js', 'reading-guide.js', 'orbit-portal.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/, f);
  }
});
