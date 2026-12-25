/* M7 reading guide: local, non-interfering prose line highlight on fine pointers. */
(() => {
  'use strict';
  const precise = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const prose = [
    '#dashSubheading', '.dash-card-desc', '#pathHeroSub',
    '#lessonSub', '#aiSub', '#conceptNote', '#stepExplanation',
    '#flowStudioSub', '.guide-task p', '.sec-hero p', '.sec-card li'
  ].join(',');
  let active = null, frame = 0, pointerY = 0;
  function clear() {
    if(frame) cancelAnimationFrame(frame);
    frame = 0;
    if(active) {
      active.classList.remove('reading-guide-active');
      for(const key of ['--rg-x','--rg-y','--rg-w']) active.style.removeProperty(key);
    }
    active = null;
  }
  function draw() {
    frame = 0;
    const el = active;
    if(!el || !el.isConnected || !precise.matches || reduce.matches || el.closest('[hidden]')) return clear();
    const box = el.getBoundingClientRect();
    const scale = box.width / el.offsetWidth;
    if(!Number.isFinite(scale) || !scale || !box.height) return clear();
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const rects = [];
    while(walker.nextNode()) {
      if(!walker.currentNode.textContent.trim()) continue;
      range.selectNodeContents(walker.currentNode);
      for(const r of range.getClientRects()) if(r.width > 0 && r.height > 0) rects.push(r);
    }
    if(!rects.length) return clear();
    const lineCenter = r => (r.top+r.bottom)/2;
    const closest = rects.reduce((best,r) => Math.abs(lineCenter(r)-pointerY) < Math.abs(lineCenter(best)-pointerY) ? r : best);
    const center = lineCenter(closest);
    const row = rects.filter(r => Math.abs(lineCenter(r)-center) <= Math.max(3, closest.height*.35));
    const left = Math.max(box.left,Math.min(...row.map(r=>r.left)));
    const right = Math.min(box.right,Math.max(...row.map(r=>r.right)));
    const bottom = Math.min(box.bottom,Math.max(...row.map(r=>r.bottom))+1.5);
    el.style.setProperty('--rg-x',((left-box.left)/scale)+'px');
    el.style.setProperty('--rg-y',((bottom-box.top)/scale)+'px');
    el.style.setProperty('--rg-w',(Math.max(0,right-left)/scale)+'px');
    el.classList.add('reading-guide-active');
  }
  document.addEventListener('pointermove',event=>{
    if(!precise.matches || reduce.matches || event.pointerType !== 'mouse') return clear();
    const target = event.target instanceof Element ? event.target.closest(prose) : null;
    if(!target || event.target.closest('input,textarea,select,code,pre,[contenteditable="true"]')) return clear();
    if(active !== target) {
      clear();
      active = target;
      active.classList.add('reading-guide-prose');
    }
    pointerY = event.clientY;
    if(!frame) frame = requestAnimationFrame(draw);
  },{passive:true});
  document.addEventListener('pointerleave',clear);
  document.addEventListener('pointercancel',clear);
  document.addEventListener('scroll',clear,{passive:true,capture:true});
  window.addEventListener('resize',clear);
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  precise.addEventListener('change',clear);
  reduce.addEventListener('change',clear);
})();
