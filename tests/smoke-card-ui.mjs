import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,realpath,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename,extname,sep} from 'node:path';
const root=resolve('.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 try {
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(path.split('/').some(p=>p.startsWith('.'))) {res.writeHead(404);res.end();return;}
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep)||!(await stat(file)).isFile()) throw Error('Invalid path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
 } catch {res.writeHead(404);res.end();}
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'khatwa-card-test-'));
const chrome=process.env.CHROME_EXE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps','--window-size=1440,1000','about:blank'],{stdio:'ignore',windowsHide:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let socket, seq=0,passed=0,loadEvents=0;
const pending=new Map(),errors=[],failedRequests=[];
async function rpc(method,params={}){
 const id=++seq;return new Promise((ok,fail)=>{const timer=setTimeout(()=>{pending.delete(id);fail(Error('CDP timeout '+method));},15000);pending.set(id,{ok,fail,timer});socket.send(JSON.stringify({id,method,params}));});
}
async function js(expression){const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
function check(name,actual,expected=true){assert.deepEqual(actual,expected,name);console.log('PASS',name);passed++;}
async function until(expression,ms=12000){for(let spent=0;spent<ms;spent+=100){if(await js(expression))return;await wait(100);}throw Error('Timed out: '+expression);}
async function reloadPage(){
 const before=loadEvents;await rpc('Page.reload');
 for(let n=0;n<120&&loadEvents===before;n++)await wait(100);
 assert(loadEvents>before,'New document load event');
 await until("document.readyState==='complete'&&!!window.khatwaCodeProgress");
}const visible=id=>'!document.getElementById('+JSON.stringify(id)+').hidden';
async function click(id) {
 const xy=await js("(()=>{const e=document.getElementById("+JSON.stringify(id)+");e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...xy});await rpc('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...xy});
 await rpc('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...xy});
}
async function layout(name,width,height,mobile){
 await rpc('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 await rpc('Emulation.setTouchEmulationEnabled',{enabled:mobile});
 await wait(200);
 const result=await js("({lang:document.documentElement.lang,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})");
 console.log(name,result);check(name+' no overflow',result.scroll<=result.width+1);
}
try{
 let port;
 for(let n=0;n<80;n++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await wait(150);}
 assert(port,'Chrome debug port ready');
 const targets=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
 socket=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{socket.addEventListener('open',ok,{once:true});socket.addEventListener('error',fail,{once:true});});
 socket.addEventListener('message',e=>{const msg=JSON.parse(e.data);if(msg.id){const p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.fail(Error(JSON.stringify(msg.error))):p.ok(msg.result);}else if(msg.method==='Page.loadEventFired')loadEvents++;else if(msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);else if(msg.method==='Log.entryAdded'&&msg.params.entry.level==='error'&&!/favicon.ico/.test(msg.params.entry.url||''))errors.push(msg.params.entry.text);else if(msg.method==='Network.responseReceived'&&msg.params.response.status>=400&&!/favicon.ico/.test(msg.params.response.url))failedRequests.push(msg.params.response.url+':'+msg.params.response.status);});
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Log.enable');await rpc('Network.enable');
 await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await rpc('Page.navigate',{url:origin+'/'});
 await until("document.readyState==='complete'&&document.getElementById('dashContinueLabel')?.textContent.includes('01')");
 check('Arabic first',await js("[document.documentElement.lang,document.documentElement.dir]"),['ar','rtl']);
 check('night default',await js("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()"),'#13121A');
 check('five cards',await js("document.querySelectorAll('#dashGrid .dash-card').length"),5);
 check('signature loaded',await js("document.querySelector('#m7LogoSlot img').naturalWidth>0"));
 check('original project mark rendered in header',await js("document.querySelector('.brand-icon img').naturalWidth===64&&document.querySelector('.brand-icon img').getAttribute('src')==='khatwa-mark.svg'"));
 check('project mark is actual favicon',await js("document.querySelector('link[rel=icon]').getAttribute('href')==='khatwa-mark.svg'"));
 check('header brand remains named and M7 remains separate',await js("!!document.getElementById('brandLink').getAttribute('aria-label')&&document.querySelector('#m7LogoSlot img').getAttribute('src')==='m7-liquid-glass.png'"));
 check('fresh progress',await js("document.getElementById('dashPathCount').textContent.trim()"),'0 / 20');
 await layout('Arabic desktop',1440,1000,false);
 if(process.env.KHATWA_ORBIT_SCREENSHOT) await writeFile(process.env.KHATWA_ORBIT_SCREENSHOT,Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));
 check('desktop orbit default',await js("!document.getElementById('kpOrbitStage').hidden&&document.getElementById('dashGrid').hidden"));
 check('5 orbital sections',await js("document.querySelectorAll('.kp-planet').length"),5);
 check('brand sun initially centered',await js("!document.getElementById('kpBrandSun').hidden&&document.getElementById('kpBrandSun').querySelector('img').naturalWidth>0&&document.querySelectorAll('.kp-planet.kp-center').length===0&&document.getElementById('kpOrbitOpen').hidden"));
 check('brand sun links safely to Instagram',await js("(()=>{const a=document.getElementById('kpBrandSun');return a.href==='https://www.instagram.com/m7.ai.g/'&&a.target==='_blank'&&a.relList.contains('noopener')&&a.relList.contains('noreferrer')})()"));
 check('mode icon only and accessible',await js("document.getElementById('kpModeToggle').innerText.trim()===''&&!!document.getElementById('kpModeToggle').getAttribute('aria-label')"));
 const orbitBefore=await js("document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')");
 await wait(450);
 check('orbit actually moves',await js("document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')")!==orbitBefore);
 const xy=()=>js("['--kp-x','--kp-y'].map(k=>parseFloat(document.getElementById('kpPlanetFlow').style.getPropertyValue(k)))");
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});await wait(200);
 const normalStart=await xy();await wait(450);const normalDistance=distance(normalStart,await xy());
 const orbitalPoint=await js("(()=>{const r=document.getElementById('kpOrbitStage').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+15};})()");
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...orbitalPoint});await wait(350);
 const slowStart=await xy();await wait(450);const slowDistance=distance(slowStart,await xy());
 console.log('orbit displacement normal vs hover',normalDistance,slowDistance);
 check('hover significantly slows rather than stops',slowDistance>.05&&slowDistance<normalDistance*.65);
 await click('kpMotionToggle');await wait(350);
 const pausedBefore=await js("document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')");
 await wait(350);
 const pausedAfter=await js("document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')");
 check('motion pauses',Math.abs(parseFloat(pausedBefore)-parseFloat(pausedAfter))<1);
 await click('kpSpeedToggle');check('speed two',await js("document.getElementById('kpSpeedNumber').textContent"),'2×');
 await click('kpSpeedToggle');check('speed three',await js("document.getElementById('kpSpeedNumber').textContent"),'3×');
 await click('kpPlanetFlow');await until("document.getElementById('kpPlanetFlow').classList.contains('kp-center')&&Math.abs(parseFloat(document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')))<4");
 check('new section becomes center',await js("document.getElementById('kpPlanetFlow').classList.contains('kp-center')&&Math.abs(parseFloat(document.getElementById('kpPlanetFlow').style.getPropertyValue('--kp-x')))<4"));
 await click('kpOrbitOpen');await until(visible('flowStudioView'));check('orbital open routes',await js("location.hash.includes('flow')"));
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('kpBrandReset');check('return to brand',await js("!document.getElementById('kpBrandSun').hidden&&document.getElementById('kpOrbitOpen').hidden&&document.querySelectorAll('.kp-planet.kp-center').length===0"));
 const coords=await js("(()=>{const r=document.getElementById('dashSubheading').getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.5};})()");
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...coords});await wait(220);
 check('actual mouse reading line',await js("document.getElementById('dashSubheading').classList.contains('reading-guide-active')&&parseFloat(document.getElementById('dashSubheading').style.getPropertyValue('--rg-w'))>30"));
 await layout('Arabic mobile after mouse',320,850,true);
 check('fresh mobile remains night',await js("document.documentElement.dataset.theme"),'night'); check('mobile has fixed cards',await js("document.getElementById('kpOrbitStage').hidden&&!document.getElementById('dashGrid').hidden&&document.getElementById('kpModeTools').hidden"));
 check('reading guide clears at mobile',await js("!document.getElementById('dashSubheading').classList.contains('reading-guide-active')"));
 await layout('Arabic mobile 360',360,850,true);
 await layout('Arabic tablet 768',768,850,true);
 await layout('Arabic desktop restored',1440,1000,false);
 check('responsive orbit restores',await js("!document.getElementById('kpOrbitStage').hidden"));
 await click('kpModeToggle');check('fixed card toggle',await js("document.getElementById('kpOrbitStage').hidden&&!document.getElementById('dashGrid').hidden"));
 await click('dashOpenPathBtn');await until(visible('learningPathView'));check('20 lesson nodes',await js("document.querySelectorAll('#pathUnits [data-open-key]').length"),20);
 check('5 learning units',await js("document.querySelectorAll('#pathUnits [data-unit]').length"),5);
 await until("document.getElementById('kuStage').classList.contains('ku-orbit')&&document.querySelectorAll('#pathUnitJump .ku-name').length===5");
 check('five real unit buttons orbit, no duplicates',await js("document.querySelectorAll('#pathUnitJump [data-jump-unit]').length"),5);
 check('unit orbit brand center links safely',await js("(()=>{const a=document.getElementById('kuBrand');return !a.hidden&&a.href==='https://www.instagram.com/m7.ai.g/'&&a.relList.contains('noopener')&&a.querySelector('img').naturalWidth>0})()"));
 check('unit orbit labels reflect real module names',await js("[...document.querySelectorAll('#pathUnitJump [data-jump-unit]')].every(b=>b.querySelector('.ku-name').textContent===document.getElementById('unitHead'+b.dataset.jumpUnit).textContent)"));
 const unitBefore=await js("document.getElementById('kuUnit2').style.getPropertyValue('--ku-x')");await wait(450);check('unit orbit actually moves',await js("document.getElementById('kuUnit2').style.getPropertyValue('--ku-x')")!==unitBefore);
 await click('kuPause');await until("document.getElementById('kuPause').getAttribute('aria-pressed')==='true'");
 await click('kuSpeed');check('unit speed 2',await js("document.getElementById('kuSpeedNumber').textContent"),'2×');
 await click('kuSpeed');check('unit speed 3',await js("document.getElementById('kuSpeedNumber').textContent"),'3×');
 for(const [num,count] of [[2,3],[3,4],[4,4],[5,5],[1,4]]){
   await click('kuUnit'+num);await until("!document.getElementById('pathUnit"+num+"').hidden");
   check('unit '+num+' opens real existing lesson panel',await js("document.querySelectorAll('#pathUnit"+num+" [data-open-key]').length==="+count+"&&document.querySelectorAll('#pathUnits [data-unit]:not([hidden])').length===1&&document.getElementById('kuUnit"+num+"').getAttribute('aria-expanded')==='true'"));
   await wait(450);
 }
 await click('kuMode');check('unit native list toggle',await js("!document.getElementById('kuStage').classList.contains('ku-orbit')&&!document.getElementById('pathUnitJump').hidden"));
 await click('kuMode');check('unit orbit returns',await js("document.getElementById('kuStage').classList.contains('ku-orbit')"));
 await until("!document.getElementById('kpInnerOrbit').hidden");
 check('compact orbit starts collapsed',await js("document.getElementById('kpInnerStage').hidden&&document.getElementById('kpInnerToggle').getAttribute('aria-expanded')==='false'"));
 await click('kpInnerToggle');
 check('compact orbit opens with all five actual shortcuts',await js("!document.getElementById('kpInnerStage').hidden&&document.querySelectorAll('.kp-inner-planet').length===5&&document.getElementById('kpInnerPath').getAttribute('aria-current')==='page'"));
 check('compact center Instagram safely linked',await js("(()=>{const a=document.getElementById('kpInnerBrand');return a.href==='https://www.instagram.com/m7.ai.g/'&&a.target==='_blank'&&a.relList.contains('noopener')&&a.relList.contains('noreferrer')&&a.querySelector('img').naturalWidth>0})()"));
 check('unique SVG IDs in both orbit views',await js("(()=>{const ids=[...document.querySelectorAll('.kp-planets [id],.kp-inner-planets [id]')].map(e=>e.id);return new Set(ids).size===ids.length})()"));
 await click('kpInnerFlow'); await until(visible('flowStudioView'));
 check('internal Flow direct route closes orbit',await js("location.hash.includes('flow')&&document.getElementById('kpInnerStage').hidden"));
 await click('kpInnerToggle'); await click('kpInnerExec'); await until(visible('executionView'));
 check('internal execution direct route closes orbit',await js("location.hash.includes('exec')&&document.getElementById('kpInnerStage').hidden"));
 await click('kpInnerToggle'); await click('kpInnerTrace'); await until(visible('tracePlayerView'));
 check('internal trace direct route',await js("location.hash==='#trace'"));
 await click('kpInnerToggle'); await click('kpInnerLesson'); await until(visible('lessonLayout'));
 check('internal lesson direct route',await js("location.hash.includes('lesson')"));
 await click('kpInnerToggle'); await click('kpInnerPath'); await until(visible('learningPathView'));
 check('internal path direct route',await js("location.hash.includes('path')"));
 await layout('Internal mobile 320',320,850,true);
 await until("document.getElementById('kpInnerOrbit').hidden");
 check('mobile uses native internal navigation',await js("!document.getElementById('modeBar').hidden&&document.getElementById('kpInnerOrbit').hidden"));
 await until("!document.getElementById('kuStage').classList.contains('ku-orbit')");
 check('mobile keeps actual unit list',await js("document.getElementById('kuTools').hidden&&!document.getElementById('pathUnitJump').hidden&&document.querySelectorAll('#pathUnitJump [data-jump-unit]').length===5"));
 await layout('Internal desktop restored',1440,1000,false);
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('dashContinueBtn');await until(visible('lessonLayout'));check('first lesson routed',await js("location.hash.includes('io')"));
 await js("document.querySelector('.ex[data-q=\"0\"] [data-i=\"0\"]').click();document.querySelector('.ex[data-q=\"1\"] [data-i=\"1\"]').click()");
 check('actual exercises completed',await js("window.khatwaCodeProgress.isDone('io')"));
 await click('navHomeBtn');await until(visible('homeDashboardView'));check('dashboard progress updated',await js("document.getElementById('dashPathCount').textContent.trim()"),'1 / 20');
 await reloadPage();await until("document.readyState==='complete'&&document.getElementById('dashPathCount')?.textContent.trim()==='1 / 20'");check('progress persists after reload',await js("window.khatwaCodeProgress.isDone('io')"));
 await click('dashCardLesson');await until(visible('lessonLayout'));await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('dashCardFlow');await until(visible('flowStudioView'));check('Flow route',await js("location.hash.includes('flow')"));await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('dashCardExec');await until(visible('executionView'));check('execution route',await js("location.hash.includes('exec')"));await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('dashCardTrace');await until(visible('tracePlayerView'));check('trace route',await js("location.hash==='#trace'"));
 await js("(()=>{const e=document.getElementById('tpCodeInput');e.value='let n=2; console.log(n+3);';e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 await click('tpRunBtn');await until("Number(document.getElementById('tpStepSlider').max)>1",35000);
 await js("(()=>{const e=document.getElementById('tpStepSlider');e.value=e.max;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 check('actual JS simulator result',await js("document.getElementById('tpConsoleBox').textContent.includes('5')"));
 await js("(()=>{const select=document.getElementById('tpLanguage');select.value='python';select.dispatchEvent(new Event('change',{bubbles:true}));const e=document.getElementById('tpCodeInput');e.value='n = 2\\nprint(n + 3)';e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 await click('tpRunBtn');await until("Number(document.getElementById('tpStepSlider').max)>1",40000);
 await js("(()=>{const e=document.getElementById('tpStepSlider');e.value=e.max;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 check('actual Python simulator result',await js("document.getElementById('tpConsoleBox').textContent.includes('5')"));
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('uiToggle');await until("document.documentElement.lang==='en'");check('English LTR',await js("document.documentElement.dir"),'ltr');
 check('project mark survives English translation',await js("document.querySelector('.brand-icon img').naturalWidth===64"));
 check('English home title',await js("document.getElementById('dashHeading').textContent.includes('Learn programming')"));
 await layout('English desktop',1440,1000,false);
 await layout('English mobile 320',320,850,true);
 await layout('English mobile 360',360,850,true);
 await layout('English tablet 768',768,850,true);
 await click('dashCardFlow');await until(visible('flowStudioView'));check('mobile Flow route',await js("location.hash.includes('flow')"));
 await layout('English desktop restored',1440,1000,false);
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('settingsToggle');await until("document.getElementById('settingsPanel').open");
 await js("document.querySelector('[data-pick=paper]').click()");
 check('explicit paper theme selected',await js("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()"),'#FAF9F6');
 await click('settingsCloseBtn');
 await reloadPage();await until("document.readyState==='complete'&&getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()==='#FAF9F6'");
 check('card preference persisted',await js("document.getElementById('kpOrbitStage').hidden&&!document.getElementById('dashGrid').hidden"));
 check('theme and language persisted',await js("[document.documentElement.getAttribute('data-theme'),document.documentElement.lang]"),[null,'en']);
 await click('kpModeToggle');check('orbit mode returns',await js("!document.getElementById('kpOrbitStage').hidden"));
 await rpc('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await until("matchMedia('(prefers-reduced-motion:reduce)').matches");
 await wait(200);
 await until("document.getElementById('kpOrbitStage').hidden&&!document.getElementById('dashGrid').hidden");
 check('reduced motion card fallback',await js("document.getElementById('kpOrbitStage').hidden&&!document.getElementById('dashGrid').hidden"));
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...coords});await wait(150);
 check('reduced motion disables reading line',await js("!document.getElementById('dashSubheading').classList.contains('reading-guide-active')"));
 await js("location.href='security.html'");await until("document.readyState==='complete'&&!!document.querySelector('.sec-hero')");
 check('security page available',await js("!!document.querySelector('script[src=\"reading-guide.js\"]')"));
 check('no uncaught browser or CSP errors',errors,[]);
 check('no missing local assets',failedRequests,[]);
 console.log('All passed:',passed);
}finally{
 try{socket?.close()}catch{}child.kill();server.close();await wait(250);
 const parent=await realpath(tmpdir()),target=await realpath(profile).catch(()=>null);
 if(target&&dirname(target).toLowerCase()===parent.toLowerCase()&&basename(target).startsWith('khatwa-card-test-')) await rm(target,{recursive:true,force:true,maxRetries:3,retryDelay:150}).catch(()=>{});
}
