/* خُطوة — لون مخصّص: لون واحد يُستخدم كلون تمييز فقط (أزرار، روابط، تركيز)، ويُخزَّن محلياً. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), root = document.documentElement, KEY = 'khatwa-accent';
  const LS = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } },
    del() { try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }
  };
  const VARS = ['--clay', '--clay-hover', '--clay-soft', '--on-accent', '--grid-line'];

  /* ---------- ألوان ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const normHex = s => { let h = String(s).trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, c => c + c); return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toUpperCase() : null; };
  const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const toHex = rgb => '#' + rgb.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  function rgb2hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  }
  function hsl2rgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  const hsl2hex = (h, s, l) => toHex(hsl2rgb(h, s, l));
  const lum = rgb => { const a = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);

  /* أسطح الوضع الحالي، بما فيها أسوأ حالة لطبقة الخلفية المخصّصة (الطبقة نفسها 92% معتمة) */
  function surfaces(dark) {
    /* المعاينة تحسب كل وضع على أسطحه هو، لا على أسطح الوضع المعروض حالياً */
    const names = ['--card', '--paper', '--sunk', '--stage', '--editor'], cs = getComputedStyle(root);
    const canon = dark ? ['#1C1A26', '#13121A', '#262334', '#171520', '#15131E'] : ['#FFFFFF', '#FAF9F6', '#F2F0F7', '#F8F7FC', '#FCFCFE'];
    const live = dark === isDark();
    const base = names.map((n, i) => toRgb((live && normHex(cs.getPropertyValue(n))) || canon[i]));
    const paper = base[1];
    return base.concat([mix(paper, [0, 0, 0], .08), mix(paper, [255, 255, 255], .08)]);
  }

  /* يحافظ على درجة اللون ويغيّر الإضاءة فقط حتى يبلغ التباين 4.5:1 على كل الأسطح وعلى نص الزر */
  function derive(hex, dark) {
    const [h, s0, l0] = rgb2hsl(toRgb(hex)), s = clamp(s0, 0, 1);
    const onAccent = dark ? [19, 17, 28] : [255, 255, 255];
    const soft = hsl2rgb(h, dark ? Math.min(s, .45) : Math.min(s, .9), dark ? .17 : .95);
    const surf = surfaces(dark).concat([soft]);
    const ok = rgb => ratio(rgb, onAccent) >= 4.5 && surf.every(x => ratio(rgb, x) >= 4.5);
    let l = dark ? Math.max(l0, .5) : Math.min(l0, .5), found = null;
    for (let i = 0; i < 60 && !found; i++) { const c = hsl2rgb(h, s, l); if (ok(c)) found = c; l = clamp(l + (dark ? .01 : -.01), 0, 1); }
    const accent = found || (dark ? [255, 255, 255] : [0, 0, 0]);
    const [ah, as, al] = rgb2hsl(accent);
    const hover = hsl2rgb(ah, as, clamp(al + (dark ? .07 : -.08), 0, 1));
    return {
      clay: toHex(accent), hover: toHex(hover), soft: toHex(soft), on: toHex(onAccent),
      grid: `rgba(${accent.map(Math.round).join(',')},.09)`,
      text: Math.min(...surf.map(x => ratio(accent, x))), btn: ratio(accent, onAccent)
    };
  }

  /* ---------- تطبيق على الموقع ---------- */
  const isDark = () => root.getAttribute('data-theme') === 'night';
  function paint(hex) {
    const d = derive(hex, isDark());
    root.style.setProperty('--clay', d.clay); root.style.setProperty('--clay-hover', d.hover);
    root.style.setProperty('--clay-soft', d.soft); root.style.setProperty('--on-accent', d.on);
    root.style.setProperty('--grid-line', d.grid);
  }
  const unpaint = () => VARS.forEach(v => root.style.removeProperty(v));
  const syncSwatches = on => document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', String(!on && b.dataset.pick === (root.getAttribute('data-theme') || 'paper'))));

  /* ---------- نصوص ثنائية اللغة ---------- */
  const TXT = {
    toggle: ['لون مخصّص', 'Custom color'], hue: ['درجة اللون', 'Hue'], sat: ['التشبّع', 'Saturation'], light: ['السطوع', 'Lightness'],
    hexLabel: ['رمز HEX', 'HEX code'], apply: ['تطبيق', 'Apply'], cancel: ['إلغاء', 'Cancel'], back: ['الرجوع للوحة الألوان', 'Back to presets'],
    bad: ['رمز غير صالح. اكتب 3 أو 6 خانات مثل #5B3FD9.', 'Invalid code. Use 3 or 6 digits, e.g. #5B3FD9.'],
    applied: ['تم تطبيق اللون المخصّص.', 'Custom color applied.'], reset: ['عدنا إلى لوحة الألوان الجاهزة.', 'Back to the preset palette.'],
    prevLight: ['معاينة فاتحة', 'Light preview'], prevDark: ['معاينة داكنة', 'Dark preview'], btn: ['زر', 'Button'], link: ['رابط', 'Link'], contrast: ['تباين', 'Contrast'],
    group: ['لون مخصّص للتمييز', 'Custom accent color']
  };
  const en = () => root.lang === 'en';
  const t = k => TXT[k][en() ? 1 : 0];

  let applied = normHex(LS.get() || ''), draft = null;

  function setRangeBg() {
    const [h, s] = draft;
    const l = draft[2];
    $('ccHue').style.setProperty('--track', 'linear-gradient(to right,' + [0, 60, 120, 180, 240, 300, 360].map(x => `hsl(${x},100%,50%)`).join(',') + ')');
    $('ccSat').style.setProperty('--track', `linear-gradient(to right,hsl(${h},0%,${l * 100}%),hsl(${h},100%,${l * 100}%))`);
    $('ccLight').style.setProperty('--track', `linear-gradient(to right,#000,hsl(${h},${s * 100}%,50%),#fff)`);
  }
  function renderPreview(hex) {
    [['ccPrevLight', false], ['ccPrevDark', true]].forEach(([id, dark]) => {
      const d = derive(hex, dark), el = $(id);
      el.style.setProperty('--p-clay', d.clay); el.style.setProperty('--p-hover', d.hover); el.style.setProperty('--p-soft', d.soft); el.style.setProperty('--p-on', d.on);
      el.querySelector('.cc-ratio').textContent = `${t('contrast')} ${Math.min(d.text, d.btn).toFixed(1)}:1`;
    });
    $('ccDot').style.background = hex;
  }
  function writeFields(skipHex) {
    $('ccHue').value = Math.round(draft[0]); $('ccSat').value = Math.round(draft[1] * 100); $('ccLight').value = Math.round(draft[2] * 100);
    if (!skipHex) $('ccHex').value = hsl2hex(...draft);
    setRangeBg(); renderPreview(hsl2hex(...draft));
  }
  function setError(on) {
    $('ccHex').setAttribute('aria-invalid', String(on)); $('ccApply').disabled = on;
    $('ccErr').textContent = on ? t('bad') : '';
  }
  function loadDraft(hex) { draft = rgb2hsl(toRgb(hex)); setError(false); writeFields(); $('ccHex').value = hex; }
  const startHex = () => applied || normHex(getComputedStyle(root).getPropertyValue('--clay')) || '#5B3FD9';

  function open(on) {
    $('ccBody').hidden = !on; $('ccToggle').setAttribute('aria-expanded', String(on));
    if (on) { loadDraft(startHex()); $('ccHue').focus(); }
  }
  const say = k => { $('ccStatus').textContent = ''; setTimeout(() => { $('ccStatus').textContent = t(k); }, 30); };

  function labels() {
    $('ccToggleLabel').textContent = t('toggle'); $('ccHueLabel').textContent = t('hue'); $('ccSatLabel').textContent = t('sat'); $('ccLightLabel').textContent = t('light');
    $('ccHexLabel').textContent = t('hexLabel'); $('ccApply').textContent = t('apply'); $('ccCancel').textContent = t('cancel'); $('ccBack').textContent = t('back');
    $('ccGroup').setAttribute('aria-label', t('group'));
    [['ccPrevLight', 'prevLight'], ['ccPrevDark', 'prevDark']].forEach(([id, k]) => { const e = $(id); e.querySelector('.cc-cap').textContent = t(k); e.querySelector('.cc-btn').textContent = t('btn'); e.querySelector('.cc-link').textContent = t('link'); });
    if ($('ccHex').getAttribute('aria-invalid') === 'true') $('ccErr').textContent = t('bad');
    if (draft) renderPreview(hsl2hex(...draft));
  }

  /* ---------- أحداث ---------- */
  $('ccToggle').addEventListener('click', () => open($('ccBody').hidden));
  [['ccHue', 0, 1], ['ccSat', 1, 100], ['ccLight', 2, 100]].forEach(([id, i, div]) => $(id).addEventListener('input', e => {
    draft[i] = i === 0 ? +e.target.value : +e.target.value / 100; setError(false); writeFields();
  }));
  $('ccHex').addEventListener('input', e => {
    const v = normHex(e.target.value);
    if (!v) { setError(true); return; }
    setError(false); draft = rgb2hsl(toRgb(v)); writeFields(true);
  });
  $('ccApply').addEventListener('click', () => {
    const v = normHex($('ccHex').value); if (!v) { setError(true); return; }
    applied = v; LS.set(v); paint(v); syncSwatches(true); open(false); say('applied'); $('ccToggle').focus();
  });
  $('ccCancel').addEventListener('click', () => { open(false); $('ccToggle').focus(); });
  $('ccBack').addEventListener('click', () => { applied = null; LS.del(); unpaint(); syncSwatches(false); open(false); say('reset'); $('ccToggle').focus(); });
  $('ccBody').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); open(false); $('ccToggle').focus(); } if (e.key === 'Enter' && e.target === $('ccHex') && !$('ccApply').disabled) $('ccApply').click(); });
  /* اختيار لوحة جاهزة يلغي اللون المخصّص */
  document.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => { if (applied) { applied = null; LS.del(); unpaint(); } }));
  document.addEventListener('khatwa:ui-change', labels);

  labels();
  if (applied) { paint(applied); syncSwatches(true); } else LS.del();
})();
