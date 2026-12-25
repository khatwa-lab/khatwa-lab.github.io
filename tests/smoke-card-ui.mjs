import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,realpath,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename,extname,sep} from 'node:path';
const root=resolve('.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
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
let socket, seq=0,passed=0;
const pending=new Map(),errors=[],failedRequests=[];
async function rpc(method,params={}){
 const id=++seq;return new Promise((ok,fail)=>{const timer=setTimeout(()=>{pending.delete(id);fail(Error('CDP timeout '+method));},15000);pending.set(id,{ok,fail,timer});socket.send(JSON.stringify({id,method,params}));});
}
async function js(expression){const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
function check(name,actual,expected=true){assert.deepEqual(actual,expected,name);console.log('PASS',name);passed++;}
async function until(expression,ms=12000){for(let spent=0;spent<ms;spent+=100){if(await js(expression))return;await wait(100);}throw Error('Timed out: '+expression);}
const visible=id=>'!document.getElementById('+JSON.stringify(id)+').hidden';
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
 socket.addEventListener('message',e=>{const msg=JSON.parse(e.data);if(msg.id){const p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.fail(Error(JSON.stringify(msg.error))):p.ok(msg.result);}else if(msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);else if(msg.method==='Log.entryAdded'&&msg.params.entry.level==='error'&&!/favicon.ico/.test(msg.params.entry.url||''))errors.push(msg.params.entry.text);else if(msg.method==='Network.responseReceived'&&msg.params.response.status>=400&&!/favicon.ico/.test(msg.params.response.url))failedRequests.push(msg.params.response.url+':'+msg.params.response.status);});
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Log.enable');await rpc('Network.enable');
 await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await rpc('Page.navigate',{url:origin+'/'});
 await until("document.readyState==='complete'&&document.getElementById('dashContinueLabel')?.textContent.includes('01')");
 check('Arabic first',await js("[document.documentElement.lang,document.documentElement.dir]"),['ar','rtl']);
 check('paper default',await js("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()"),'#FAF9F6');
 check('five cards',await js("document.querySelectorAll('#dashGrid .dash-card').length"),5);
 check('signature loaded',await js("document.querySelector('#m7LogoSlot img').naturalWidth>0"));
 check('fresh progress',await js("document.getElementById('dashPathCount').textContent.trim()"),'0 / 20');
 await layout('Arabic desktop',1440,1000,false);
 const coords=await js("(()=>{const r=document.getElementById('dashSubheading').getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.5};})()");
 await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...coords});await wait(220);
 check('actual mouse reading line',await js("document.getElementById('dashSubheading').classList.contains('reading-guide-active')&&parseFloat(document.getElementById('dashSubheading').style.getPropertyValue('--rg-w'))>30"));
 await layout('Arabic mobile after mouse',320,850,true);
 check('reading guide clears at mobile',await js("!document.getElementById('dashSubheading').classList.contains('reading-guide-active')"));
 await layout('Arabic mobile 360',360,850,true);
 await layout('Arabic tablet 768',768,850,true);
 await layout('Arabic desktop restored',1440,1000,false);
 await click('dashOpenPathBtn');await until(visible('learningPathView'));check('20 lesson nodes',await js("document.querySelectorAll('#pathUnits [data-open-key]').length"),20);
 check('5 learning units',await js("document.querySelectorAll('#pathUnits [data-unit]').length"),5);
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await click('dashContinueBtn');await until(visible('lessonLayout'));check('first lesson routed',await js("location.hash.includes('io')"));
 await js("document.querySelector('.ex[data-q=\"0\"] [data-i=\"0\"]').click();document.querySelector('.ex[data-q=\"1\"] [data-i=\"1\"]').click()");
 check('actual exercises completed',await js("window.khatwaCodeProgress.isDone('io')"));
 await click('navHomeBtn');await until(visible('homeDashboardView'));check('dashboard progress updated',await js("document.getElementById('dashPathCount').textContent.trim()"),'1 / 20');
 await rpc('Page.reload');await until("document.readyState==='complete'&&document.getElementById('dashPathCount')?.textContent.trim()==='1 / 20'");check('progress persists after reload',await js("window.khatwaCodeProgress.isDone('io')"));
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
 check('English home title',await js("document.getElementById('dashHeading').textContent.includes('Learn programming')"));
 await layout('English desktop',1440,1000,false);
 await layout('English mobile 320',320,850,true);
 await layout('English mobile 360',360,850,true);
 await layout('English tablet 768',768,850,true);
 await click('dashCardFlow');await until(visible('flowStudioView'));check('mobile Flow route',await js("location.hash.includes('flow')"));
 await click('navHomeBtn');await until(visible('homeDashboardView'));
 await layout('English desktop restored',1440,1000,false);
 await click('settingsToggle');await until("document.getElementById('settingsPanel').open");
 await js("document.querySelector('[data-pick=night]').click()");
 check('night theme selected',await js("document.documentElement.dataset.theme"),'night');
 await click('settingsCloseBtn');
 await rpc('Page.reload');await until("document.readyState==='complete'&&document.documentElement.dataset.theme==='night'");
 check('theme and language persisted',await js("[document.documentElement.dataset.theme,document.documentElement.lang]"),['night','en']);
 await rpc('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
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
