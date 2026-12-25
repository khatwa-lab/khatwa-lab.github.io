(function () {
  'use strict';
  var root = document.documentElement;
  var ui = 'ar';
  try {
    var t = localStorage.getItem('khatwa-theme');
    if (t === 'paper') root.removeAttribute('data-theme'); else if (['ocean', 'forest', 'plum', 'night'].indexOf(t) !== -1) root.dataset.theme = t;
    if (localStorage.getItem('khatwa-ui') === 'en') ui = 'en';
  } catch (e) {}
  function apply() {
    root.lang = ui;
    root.dir = ui === 'en' ? 'ltr' : 'rtl';
    document.title = ui === 'en' ? 'What protects Khatwa | Khatwa' : 'ما الذي يحمي الموقع | خُطوة';
  }
  apply();
  var btn = document.getElementById('secLang');
  if (btn) btn.addEventListener('click', function () {
    ui = ui === 'en' ? 'ar' : 'en';
    try { localStorage.setItem('khatwa-ui', ui); } catch (e) {}
    apply();
  });
})();
