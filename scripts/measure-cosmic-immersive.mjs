// V2.2 and V2.3 complete homes, interleaved cold contexts, individual LayoutShift attribution.
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const {chromium}=await import(process.env.OT_PLAYWRIGHT_MODULE||'playwright');
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const refs={v22:process.env.OT_V23_BASELINE_REF||'8339f397f982536442d885b801cff3c1296374ad'};
const temporary=[],servers=[],versions=[];
const output=process.env.OT_V23_OUTPUT||'/tmp/ot-v23-performance';await mkdir(output,{recursive:true});
const samples=Number(process.env.OT_V23_SAMPLES||5);
const requestedRenderer=process.env.OT_V23_RENDERER||'auto';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg'};
for(const version of ['v22','v23']){
  let directory=root;
  if(version!=='v23'){
    directory=process.env['OT_'+version.toUpperCase()+'_DIR'];
    if(!directory){directory=resolve(await mkdtemp(resolve(tmpdir(),'ot-continuum-')),'baseline');execFileSync('git',['worktree','add','--detach',directory,refs[version]],{cwd:root});temporary.push(directory)}
  }
  const server=createServer(async(req,res)=>{try{let file=resolve(directory,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(directory+'/')&&file!==directory)throw Error('Outside root');if((await stat(file)).isDirectory())file+='/index.html';const body=await readFile(file);res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.setHeader('Content-Length',body.length);res.end(body)}catch{res.writeHead(404);res.end()}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);versions.push([version,server.address().port]);
}
const args=['--no-zygote',...(requestedRenderer==='canvas2d'?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])];
const browser=await chromium.launch({executablePath:process.env.OT_CHROME_EXECUTABLE||undefined,args});
const fonts=new Map();
const report={refs,samples,requestedRenderer,canvas2dProtocol:'Disable WebGL and transfer for both versions; actual renderer assertion retained.',conditions:'Complete homes; five interleaved cold browser contexts per version, viewport and motion preference; same browser/HTTP transport; denied consent; no CPU/network throttling or concurrent suite. Shared genuine font transport cache outside browser; first sample includes its warm-up, browser resource cache remains cold. Software WebGL is identified separately from Canvas2D. Timing is lab evidence, not field INP or a physical-device certification.',runs:[]};
try{
for(const [width,height] of [[1440,900],[390,844]])for(const reduced of [false,true])for(let sample=0;sample<samples;sample++)for(const [version,port] of versions){
 const c=await browser.newContext({viewport:{width,height},reducedMotion:reduced?'reduce':'no-preference'});
 if(process.env.OT_QA_PROXY_FONTS==='1')await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//,async route=>{const u=route.request().url();if(!fonts.has(u))fonts.set(u,(async()=>{const r=await fetch(u,{headers:{'User-Agent':route.request().headers()['user-agent']},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Font transport '+r.status);return{body:Buffer.from(await r.arrayBuffer()),contentType:r.headers.get('content-type')}})());await route.fulfill({...await fonts.get(u),headers:{'access-control-allow-origin':'*','timing-allow-origin':'*'}})});
 await c.addInitScript(forceCanvas=>{
  if(forceCanvas){
   // Prevent the Worker transfer from bypassing the WebGL restriction.
   Object.defineProperty(HTMLCanvasElement.prototype,'transferControlToOffscreen',{configurable:true,value:undefined});
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl'||t==='webgl2'||t==='experimental-webgl'?null:get.call(this,t,...a)};
  }
 localStorage.setItem('ot_consent_preferences_v2',JSON.stringify({analytics:'denied',marketing:'denied'}));
 window.__continuumPerf={lcp:0,lcpNode:'',cls:0,shifts:[],draws:[],longTasks:[],event:0};let start=0,last=0,total=0;
 const label=node=>node?node.tagName+(node.id?'#'+node.id:'')+(typeof node.className==='string'?'.'+node.className.trim().replaceAll(' ','.'):''):null;
 for(const type of ['largest-contentful-paint','layout-shift','longtask','event'])if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{for(const e of list.getEntries()){
 const p=window.__continuumPerf;
 if(type==='largest-contentful-paint'){p.lcp=e.startTime;p.lcpNode=label(e.element)}
 if(type==='layout-shift'&&!e.hadRecentInput){if(e.startTime-last>1000||e.startTime-start>5000){start=e.startTime;total=0}total+=e.value;last=e.startTime;p.cls=Math.max(p.cls,total);p.shifts.push({time:e.startTime,value:e.value,sources:e.sources.map(s=>({node:label(s.node),previous:s.previousRect.toJSON(),current:s.currentRect.toJSON()}))})}
 if(type==='longtask')p.longTasks.push({time:e.startTime,duration:e.duration});if(type==='event'&&e.interactionId)p.event=Math.max(p.event,e.duration);
 }}).observe({type,buffered:true,durationThreshold:16});
 const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.matches('.cosmic-scene')&&a[0]===0&&a[1]===0){const at=performance.now();queueMicrotask(()=>window.__continuumPerf.draws.push(performance.now()-at))}return clear.apply(this,a)};
 },requestedRenderer==='canvas2d');
 const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+port+'/');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(5000);
 const initial=await page.evaluate(()=>({...window.__continuumPerf,renderer:matchMedia('(prefers-reduced-motion:reduce)').matches?'static':document.querySelector('#earthJourney').dataset.renderer,bytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.encodedBodySize,0)+performance.getEntriesByType('navigation')[0].encodedBodySize,fontsReady:document.fonts.check('800 48px Inter')}));
 if(requestedRenderer==='webgl'&&!reduced&&initial.renderer!=='webgl')throw Error('WebGL requested but actual renderer '+initial.renderer);
 if(requestedRenderer==='canvas2d'&&!reduced&&initial.renderer!=='canvas2d')throw Error('Canvas2D requested but actual renderer '+initial.renderer);
 await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,document.documentElement.scrollHeight-innerHeight)});await page.waitForTimeout(1200);const n=await page.evaluate(()=>window.__continuumPerf.draws.length);await page.waitForTimeout(1200);
 const tail=await page.evaluate(n=>({paintsPerSecond:(window.__continuumPerf.draws.length-n)/1.2,draws:window.__continuumPerf.draws.slice(n)}),n);
 await page.locator('#projetos').scrollIntoViewIfNeeded();const projectReady=[];for(const key of (await page.locator('#projetos [role=tab]').evaluateAll(tabs=>tabs.slice(0,3).map(tab=>tab.dataset.project)))){const at=performance.now();await page.locator(`[role=tab][data-project=${key}]`).click();await page.waitForFunction(k=>document.querySelector('#projectStage').dataset.selectedProject===k&&!document.querySelector('#projectStage').hasAttribute('aria-busy'),key);projectReady.push(performance.now()-at)}
 const result=await page.evaluate(()=>({event:window.__continuumPerf.event,cls:window.__continuumPerf.cls,longTasks:window.__continuumPerf.longTasks}));const sorted=tail.draws.sort((a,b)=>a-b);
 report.runs.push({version,width,height,reduced,sample,initial,tailPaintsPerSecond:tail.paintsPerSecond,tailCanvasJSSubmissionP95ms:sorted[Math.floor(sorted.length*.95)]||0,tailTransferredBytes:await page.evaluate(()=>performance.getEntriesByType('resource').reduce((n,e)=>n+e.encodedBodySize,0)),projectRenderReadyMs:projectReady,maxEventTimingMs:result.event,journeyCLS:result.cls,journeyLongTasks:result.longTasks,errors});await c.close();
 await writeFile(output+'/performance-'+requestedRenderer+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({version,width,reduced,sample,renderer:initial.renderer,lcp:initial.lcp,cls:initial.cls,bytes:initial.bytes}));
}
// Compare the same initial state in every viewport. Keep alternate tracks test-only.
{
 const measurements=[];
 for(const [width,height] of [[360,800],[390,844],[430,932],[768,1024],[1366,768],[1440,900],[1920,1080]]){
  if(requestedRenderer!=='webgl'&&width!==390)continue;
  for(const [version,port] of versions){
   const origin='http://127.0.0.1:'+port;
   const c=await browser.newContext({viewport:{width,height},reducedMotion:'no-preference',serviceWorkers:'block'});
   await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await c.addInitScript(forceCanvas=>{
    if(forceCanvas){
     Object.defineProperty(HTMLCanvasElement.prototype,'transferControlToOffscreen',{configurable:true,value:undefined});
     const get=HTMLCanvasElement.prototype.getContext;
     HTMLCanvasElement.prototype.getContext=function(t,...a){return t.includes('webgl')?null:get.call(this,t,...a)};
    }
    localStorage.setItem('ot_consent_preferences_v2',JSON.stringify({analytics:'denied',marketing:'denied'}));
    Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,get:()=>8});
    Object.defineProperty(navigator,'deviceMemory',{configurable:true,get:()=>8});
   },requestedRenderer==='canvas2d');
   const p=await c.newPage();
   for(const variant of version==='v23'&&width<=430?[0,230]:[0]){
    if(variant)await p.route('**/ot-orbit.css*',async route=>{
     const res=await route.fetch();
     await route.fulfill({response:res,body:(await res.text()).replaceAll('250svh','230svh').replaceAll('250vh','230vh')});
    });
    await p.goto(origin+'/');
    await p.waitForFunction(()=>document.body.classList.contains('orbit-live')&&document.querySelector('#projectStage[data-interactive=true]')&&document.querySelector('#prova'));
    await p.evaluate(()=>document.fonts.ready);
    const track=await p.locator('#otOrbit').evaluate(e=>e.offsetHeight);
    const label=[version,width,variant||'default'].join('-');
    const go=async y=>{await p.evaluate(top=>scrollTo({top,behavior:'instant'}),y);await p.waitForTimeout(400)};
    const scene=[];
    for(const [i,f] of [0,.28,.53,.78].entries()){
     await go(track*f);
     const box=await p.locator('.orbit-message p').nth(i).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return {top:Math.round(r.top),bottom:Math.round(r.bottom),visible:+getComputedStyle(el).opacity>.9&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight};
     });
     scene.push(box);
     if(width===390||width===1366)await p.screenshot({path:resolve(output,label+'-scene-'+i+'.jpg'),quality:76});
    }
    await go(track);
    await p.waitForFunction(()=>!document.body.classList.contains('orbit-live'));
    const dims=await p.evaluate(()=>({total:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth-innerWidth,cta:Math.ceil(document.querySelector('#inicio .btn-primary').getBoundingClientRect().bottom),parts:[...document.querySelectorAll('main .section,#prova')].map(x=>[x.id,x.offsetHeight])}));
    if(width===390||width===1366){
     for(const id of ['inicio','projetos','ecossistema','metodo']){
      if(id!=='inicio')await go(await p.locator('#'+id).evaluate(x=>x.getBoundingClientRect().top+scrollY-(innerWidth<900?64:76)));
      await p.screenshot({path:resolve(output,label+'-'+id+'.jpg'),quality:80});
     }
    }
    let motion=null;
    if(width===390){
     await go(0);
     await p.waitForFunction(()=>['webgl','canvas2d'].includes(document.querySelector('#earthJourney').dataset.renderer));
     motion=await p.evaluate(async track=>{
      const earth=document.querySelector('#earthJourney'), renderer=earth.dataset.renderer;
      const original=CanvasRenderingContext2D.prototype.clearRect;
      let paints=0,frame=earth.otFrame;
      if(renderer==='canvas2d'){
       CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.matches('.earth-journey__canvas'))paints++;return original.apply(this,a)};
      }else Object.defineProperty(earth,'otFrame',{configurable:true,get:()=>frame,set:value=>{paints++;frame=value}});
      const gaps=[];
      const start=performance.now();
      let prev=start;
      await new Promise(done=>requestAnimationFrame(function tick(){
       const now=performance.now(),progress=Math.min(2,(now-start)/2400);
       gaps.push(now-prev);prev=now;
       scrollTo({top:track*(1-Math.abs(progress-1)),behavior:'instant'});
       if(progress<2)requestAnimationFrame(tick);else done();
      }));
      CanvasRenderingContext2D.prototype.clearRect=original;
      if(renderer==='webgl')Object.defineProperty(earth,'otFrame',{configurable:true,writable:true,value:frame});
      return {renderer,paints,seconds:(prev-start)/1000,p95gap:gaps.sort((a,b)=>a-b)[Math.floor(.95*gaps.length)]};
     },track);
    }
    const row={label,width,height,track,scene,...dims,motion};
    measurements.push(row);console.log('OT21_COMPARE',JSON.stringify(row));
    if(version==='v23'&&(dims.overflow>2||dims.cta>height||scene.some(s=>!s.visible)||Math.abs(track-height*(variant?2.3:width<=900?2.5:2.8))>1))throw Error('V2.1 viewport contract '+JSON.stringify(row));
   }
   await c.close();
  }
 }
 await writeFile(resolve(output,'ot21.json'),JSON.stringify(measurements,null,2));
}
report.passed=report.runs.every(r=>r.journeyCLS<.10&&r.errors.length===0);await writeFile(output+'/performance-'+requestedRenderer+'.json',JSON.stringify(report,null,2));if(!report.passed)throw Error('CLS threshold or runtime errors failed');
}finally{await browser.close();servers.forEach(s=>s.close());for(const directory of temporary)execFileSync('git',['worktree','remove','--force',directory],{cwd:root});}
