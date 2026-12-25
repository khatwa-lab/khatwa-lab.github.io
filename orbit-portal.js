/* A local-only planetary portal for the five dashboard sections. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const home = $('homeDashboardView'), grid = $('dashGrid'), stage = $('kpOrbitStage');
  if(!home || !grid || !stage) return;
  const tools = $('kpModeTools'), mode = $('kpModeToggle'), motion = $('kpMotionToggle'), speed = $('kpSpeedToggle');
  const open = $('kpOrbitOpen'), status = $('kpOrbitStatus'), planets = $('kpPlanets'); const brand = $('kpBrandSun'), brandReset = $('kpBrandReset');
  const capable = matchMedia('(min-width:880px) and (hover:hover) and (pointer:fine)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const en = () => document.documentElement.lang === 'en';
  const tr = (ar,english) => en() ? english : ar;
  const choices = [
    ['Path','dashOpenPathBtn'],['Lesson','dashCardLesson'],['Trace','dashCardTrace'],
    ['Exec','dashCardExec'],['Flow','dashCardFlow']
  ];
  const items = choices.map(([name,action]) => {
    const source=$('dashCard'+name), title=$('dash'+name+'Title');
    const button=document.createElement('button');
    const label=document.createElement('span');
    const logo=source.querySelector('.dash-icon-glass').cloneNode(true);
    // SVG ID references remain unique, even while the original cards are hidden.
    const replacements=new Map();
    logo.querySelectorAll('[id]').forEach(el=>{const before=el.id;el.id='kp-'+before;replacements.set(before,el.id);});
    logo.querySelectorAll('*').forEach(el=>{
      for(const attr of [...el.attributes]){
        const changed=attr.value.replace(/url\(#([^)]+)\)/g,(value,id)=>replacements.has(id)?'url(#'+replacements.get(id)+')':value);
        if(changed!==attr.value) el.setAttribute(attr.name,changed);
      }
    });
    button.id='kpPlanet'+name;
    button.type='button';
    button.className='kp-planet dash-accent-'+name.toLowerCase();
    button.setAttribute('aria-pressed','false');
    label.className='kp-planet-label';
    button.append(logo,label);
    planets.append(button);
    return {name,action,button,label,title,x:0,y:0,placed:false};
  });
  let preferred='orbit';
  try{preferred=localStorage.getItem('khatwa-dashboard-presentation')==='cards'?'cards':'orbit';}catch{}
  let selected=null, paused=false, speedIndex=0, hovered=false, focused=false, frame=0, last=0, phase=Math.PI/4;
  const speeds=[1,2,3];
  const active=()=>capable.matches&&!reduced.matches&&preferred==='orbit';
  function labelControl(el,label){el.setAttribute('aria-label',label);el.title=label;}
  function syncLabels(){
    stage.setAttribute('aria-label',tr('أقسام مختبر خُطوة','Khatwa learning sections'));
    labelControl(mode,active()?tr('عرض البطاقات','Card view'):tr('العرض المداري','Orbit view'));
    labelControl(motion,paused?tr('استئناف الحركة','Resume motion'):tr('إيقاف الحركة','Pause motion'));
    labelControl(speed,tr('سرعة الحركة ','Motion speed ')+speeds[speedIndex]+'×');
    $('kpSpeedNumber').textContent=speeds[speedIndex]+'×';
    for(const item of items){
      item.label.textContent=item.title.textContent;
      item.button.title=item.title.textContent;
      item.button.setAttribute('aria-label',item.title.textContent);
      item.button.setAttribute('aria-pressed',String(item===selected));
      item.button.classList.toggle('kp-center',item===selected);
    }
    brand.hidden=!!selected; open.hidden=!selected; brandReset.hidden=!selected||!active(); labelControl(brand,'M7 AI.G · Instagram'); labelControl(brandReset,tr('العودة إلى الشعار','Return to M7 AI.G')); open.textContent=tr('افتح القسم','Open section');
    open.setAttribute('aria-label',tr('افتح ','Open ')+(selected ? selected.title.textContent : 'M7 AI.G'));
  }
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
  function schedule(){if(!frame&&active()&&!home.hidden&&!document.hidden)frame=requestAnimationFrame(draw);}
  function sync(){
    const allowed=capable.matches&&!reduced.matches;
    const orbit=active();
    tools.hidden=!allowed;
    grid.hidden=orbit;
    stage.hidden=!orbit;
    mode.setAttribute('aria-pressed',String(orbit));
    $('kpGridGlyph').hidden=!orbit;
    $('kpOrbitGlyph').hidden=orbit;
    motion.hidden=!orbit;
    speed.hidden=!orbit;
    motion.setAttribute('aria-pressed',String(paused));
    $('kpPauseGlyph').hidden=paused;$('kpPlayGlyph').hidden=!paused;
    syncLabels();
    if(orbit)schedule();else stop();
  }
  function draw(now){
    frame=0;
    if(!active()){sync();return;} if(home.hidden||document.hidden)return;
    const dt=last?Math.min(now-last,50):16;last=now;
    if(!paused&&!focused)phase+=dt*.000052*speeds[speedIndex]*(hovered ? .12 : 1);
    const rx=Math.min(275,stage.clientWidth*.32),ry=Math.min(176,stage.clientHeight*.37);
    stage.style.setProperty('--kp-rx',rx+'px');
    stage.style.setProperty('--kp-ry',ry+'px');
    const outer=items.filter(i=>i!==selected);
    function position(item,x,y){
      const blend=1-Math.exp(-dt/145);
      if(!item.placed){item.x=x;item.y=y;item.placed=true;}
      else {item.x+=(x-item.x)*blend;item.y+=(y-item.y)*blend;}
      item.button.style.setProperty('--kp-x',item.x.toFixed(2)+'px');
      item.button.style.setProperty('--kp-y',item.y.toFixed(2)+'px');
    }
    if(selected)position(selected,0,0);
    outer.forEach((item,index)=>{
      const angle=phase+index*2*Math.PI/outer.length;
      position(item,Math.cos(angle)*rx,Math.sin(angle)*ry);
    });
    schedule();
  }
  function enter(){if(active()&&selected)$(selected.action).click();}
  for(const item of items){
    item.button.addEventListener('click',()=>{
      if(item===selected){enter();return;}
      selected=item;syncLabels();status.textContent=tr('تم اختيار ','Selected ')+item.title.textContent;
    });
  }
  stage.addEventListener('focusin',e=>{focused=e.target.matches(':focus-visible');});
  stage.addEventListener('focusout',e=>{if(!stage.contains(e.relatedTarget))focused=false;});
  stage.addEventListener('pointerenter',()=>{hovered=true;});
  stage.addEventListener('pointerleave',()=>{hovered=false;});
  open.addEventListener('click',enter); brandReset.addEventListener('click',()=>{selected=null;syncLabels();status.textContent='M7 AI.G';brand.focus({preventScroll:true});});
  mode.addEventListener('click',()=>{
    preferred=active()?'cards':'orbit';
    try{localStorage.setItem('khatwa-dashboard-presentation',preferred);}catch{}
    items.forEach(item=>{item.placed=false;});
    sync();
  });
  motion.addEventListener('click',()=>{paused=!paused;sync();});
  speed.addEventListener('click',()=>{speedIndex=(speedIndex+1)%speeds.length;syncLabels();});
  capable.addEventListener('change',sync);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else schedule();});
  document.addEventListener('khatwa:ui-change',syncLabels);
  new MutationObserver(()=>{if(home.hidden){stop();hovered=focused=false;}else {syncLabels();schedule();}})
    .observe(home,{attributes:true,attributeFilter:['hidden']});
  // Compact internal switcher: the normal navigation remains available everywhere.
  const inner=$('kpInnerOrbit'), innerToggle=$('kpInnerToggle'), innerStage=$('kpInnerStage'), innerNodes=$('kpInnerPlanets');
  const bar=$('modeBar');
  if(inner&&innerToggle&&innerStage&&bar&&innerNodes){
    const positions=[[50,12],[83,35],[73,82],[27,82],[17,35]];
    const shortcuts=items.map((item,index)=>{
      const button=document.createElement('button'), label=document.createElement('span');
      const icon=item.button.querySelector('.dash-icon-glass').cloneNode(true);
      const ids=new Map();
      icon.querySelectorAll('[id]').forEach(el=>{const original=el.id;el.id='ki-'+original;ids.set(original,el.id);});
      icon.querySelectorAll('*').forEach(el=>{for(const attr of [...el.attributes]){
        const changed=attr.value.replace(/url\(#([^)]+)\)/g,(value,id)=>ids.has(id)?'url(#'+ids.get(id)+')':value);
        if(changed!==attr.value)el.setAttribute(attr.name,changed);
      }});
      button.id='kpInner'+item.name; button.type='button';
      button.className='kp-inner-planet dash-accent-'+item.name.toLowerCase();
      button.style.setProperty('--ki-x',positions[index][0]+'%');
      button.style.setProperty('--ki-y',positions[index][1]+'%');
      button.append(icon,label);innerNodes.append(button);
      const tab=$('nav'+item.name+'Btn');
      button.addEventListener('click',()=>{closeInner();tab.click();});
      return {button,label,tab,item};
    });
    function closeInner(){innerStage.hidden=true;innerToggle.setAttribute('aria-expanded','false');}
    function updateInner(){
      const hide=home.hidden===false||bar.hidden||!capable.matches||reduced.matches;
      inner.hidden=hide;
      if(hide)closeInner();
      labelControl(innerToggle,tr('اختصارات الأقسام المدارية','Orbital section shortcuts'));
      innerStage.setAttribute('aria-label',tr('اختصارات الأقسام','Section shortcuts'));
      shortcuts.forEach(({button,label,tab,item})=>{
        label.textContent=item.title.textContent;labelControl(button,label.textContent);
        if(tab.classList.contains('is-active'))button.setAttribute('aria-current','page');
        else button.removeAttribute('aria-current');
      });
    }
    innerToggle.addEventListener('click',()=>{if(innerStage.hidden){innerStage.hidden=false;innerToggle.setAttribute('aria-expanded','true');}else closeInner();});
    inner.addEventListener('keydown',event=>{if(event.key==='Escape'&&!innerStage.hidden){closeInner();innerToggle.focus();}});
    bar.addEventListener('click',event=>{if(event.target.closest('.mode-tab'))closeInner();});
    const observeInner=new MutationObserver(updateInner);
    observeInner.observe(home,{attributes:true,attributeFilter:['hidden']});
    observeInner.observe(bar,{attributes:true,attributeFilter:['hidden','class'],subtree:true});
    capable.addEventListener('change',updateInner);reduced.addEventListener('change',updateInner);
    document.addEventListener('khatwa:ui-change',updateInner);
    updateInner();
  }
  sync();
})();
