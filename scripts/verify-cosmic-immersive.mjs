// Preserved complete-home atmosphere, original Earth, commercial footer, and lifecycle evidence.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const pw=await import(process.env.OT_PLAYWRIGHT_MODULE||'playwright');
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const out=process.env.OT_V23_OUTPUT||'/tmp/ot-v23-qa';await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const servers=[];
async function serve(directory){const s=createServer(async(req,res)=>{try{let f=resolve(directory,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!f.startsWith(directory+'/')&&f!==directory)throw Error('Outside root');if((await stat(f)).isDirectory())f+='/index.html';res.setHeader('content-type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f));}catch{res.writeHead(404);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port+'/'}
const url=await serve(root),baseline=process.env.OT_V22_DIR?await serve(resolve(process.env.OT_V22_DIR)):null;
const fonts=new Map();
async function configure(c,{mode='full'}={}){
 await c.addInitScript(mode=>{
  localStorage.setItem('ot_consent_preferences_v2',JSON.stringify({analytics:'denied',marketing:'denied'}));
  // Declare reproducible capacity profiles instead of inheriting CI runner hardware.
  Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:mode==='saveData',addEventListener(){}}});
  Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:mode==='lowMemory'?4:8});
  Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:mode==='lowCPU'?2:8});
  const get=HTMLCanvasElement.prototype.getContext;
  if(mode==='canvas2d'){Object.defineProperty(HTMLCanvasElement.prototype,'transferControlToOffscreen',{configurable:true,value:undefined});HTMLCanvasElement.prototype.getContext=function(type,...a){return type==='webgl'||type==='webgl2'||type==='experimental-webgl'?null:get.call(this,type,...a)};}
  window.__v23={draws:0,sprites:[],poses:[],photoTransforms:[]};
  const clear=CanvasRenderingContext2D.prototype.clearRect,image=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.matches('.cosmic-scene')){window.__v23.draws++;window.__v23.sprites=[];window.__v23.photoTransforms=[];}return clear.apply(this,a)};
  CanvasRenderingContext2D.prototype.drawImage=function(...a){if(this.canvas.matches('.cosmic-scene')&&a.length===5){if(a[0]?.width===32)window.__v23.sprites.push(a.slice(1));else if(a[0]?.width>=1024){const m=this.getTransform();window.__v23.photoTransforms.push({angle:Math.atan2(m.b,m.a),width:a[3],height:a[4]});}}return image.apply(this,a)};
 },mode);
 if(process.env.OT_QA_PROXY_FONTS==='1')await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//,async r=>{const u=r.request().url();if(!fonts.has(u))fonts.set(u,(async()=>{const f=await fetch(u,{headers:{'User-Agent':r.request().headers()['user-agent']},signal:AbortSignal.timeout(20000)});assert.ok(f.ok,'Real font transport');return{body:Buffer.from(await f.arrayBuffer()),contentType:f.headers.get('content-type')}})());await r.fulfill(await fonts.get(u))});
}
async function enterInstitutional(page){
 if(await page.evaluate(()=>document.body.classList.contains('orbit-live'))){
  await page.locator('#otOrbit .orbit-enter').click();
  await page.waitForFunction(()=>!document.body.classList.contains('orbit-live'));
 }
}
async function go(p,y){await p.bringToFront();await p.evaluate(y=>{document.documentElement.style.scrollBehavior='auto';scrollTo({top:y,behavior:'instant'})},y);await p.waitForTimeout(350)}
async function end(p){await go(p,await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight));await p.waitForTimeout(150)}
async function state(p){return p.evaluate(()=>{const layer=document.querySelector('.ot-atmosphere'),e=document.querySelector('#earthJourney'),canvas=layer.querySelector('canvas'),d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let painted=0,hash=2166136261;for(let i=3;i<d.length;i+=4){if(d[i])painted++;hash=Math.imul(hash^d[i],16777619)}return{...layer.dataset,earthClass:e.className,renderer:e.dataset.renderer,quality:e.dataset.quality||'high',opacity:Number(e.dataset.opacity),canvasCount:document.querySelectorAll('.earth-journey__canvas').length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,draws:window.__v23.draws,painted,hash:hash>>>0}})}
const report={views:[],preferences:[],interactions:[],failures:[],comparisons:[],limitations:['Browser plugin not available; existing Playwright runner.','Linux engine and touch emulation, not physical iPhone/GPU certification.','Visibility emulated; no WhatsApp message sent.']};
try{for(const engine of (process.env.OT_QA_ENGINES||'chromium,webkit').split(',')){
 const b=await pw[engine].launch(engine==='chromium'?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{
 // Isolate the atmospheric canvas from the unrelated adaptive globe budget.
 // Full-quality density is still required; integrated renderer tests below exercise
 // actual WebGL/Canvas2D and verify their distinct adaptive density bounds.
 {
  const device=pw.devices[engine==='webkit'?'iPhone 13':'Pixel 7'];
  const c=await b.newContext({...device,viewport:{width:390,height:844}});await configure(c);
  await c.route('**/assets/js/ot-earth-spin.js*',r=>r.fulfill({status:200,contentType:'application/javascript',body:'/* Isolated atmosphere density profile; no globe renderer competition. */'}));
  const p=await c.newPage();await p.goto(url);await p.evaluate(()=>document.fonts.ready);await enterInstitutional(p);
  await p.waitForFunction(()=>Number(document.querySelector('.ot-atmosphere')?.dataset.particles)>=200&&window.__v23.sprites.length>0);
  const density=await state(p);assert.ok(Number(density.particles)>=200,'Full-capacity mobile atmosphere is richer than 132 particles');
  assert.ok(density.painted>0&&Number(density.triangleParticles)>0,'Full-density profile produces real canvas pixels and triangles');
  report.interactions.push({engine,feature:'isolated-full-density',...density});await c.close();
 }
 for(const [width,height] of JSON.parse(process.env.OT_V23_VIEWPORTS||'[[1366,768],[1440,900],[1920,1080],[768,1024],[360,800],[390,844],[430,932]]')){
  const device=width<=600?pw.devices[engine==='webkit'?'iPhone 13':'Pixel 7']:{};
  const c=await b.newContext({...device,viewport:{width,height},hasTouch:width<=900});await configure(c);const p=await c.newPage(),errors=[],notFound=[],assets=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()===404)notFound.push(r.url())});p.on('request',r=>{if(r.url().includes('hubble-ngc1300'))assets.push(r.url())});
  await p.goto(url);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  await enterInstitutional(p);
   assert.match(await p.title(),/Olegario Tech/);assert.equal(await p.locator('vite-error-overlay,nextjs-portal').count(),0);assert.equal(assets.length,0,'Removed gallery image must never be requested');
  const bounds=await p.evaluate(()=>{const y=s=>{const r=document.querySelector(s).getBoundingClientRect();return scrollY+r.top};return{hero:y('#inicio'),method:y('#metodo'),partial:y('#metodo')+document.querySelector('#metodo').offsetHeight-innerHeight*.55,contact:y('#contato'),footer:y('.footer'),end:document.documentElement.scrollHeight-innerHeight}});
  const prefix=engine+'-'+width+'x'+height,shots=[];
  for(const [name,y] of [['hero',bounds.hero],['partial-earth',bounds.partial],['approach',width<=900?bounds.end-height*.20:bounds.footer-height*.40],['integrated',bounds.end]]){
   await go(p,y);if(name==='integrated')await end(p);const s=await state(p);assert.equal(s.overflow,false);assert.equal(s.canvasCount,1);assert.ok(s.painted>0);assert.equal(s.particleStyle,'hybrid-constellation');assert.ok(Number(s.triangleParticles)>0,'Triangular stardust is active');if(name==='integrated'){assert.equal(s.galaxy,undefined,'No galactic card remains');assert.ok(s.painted>0,'Atmosphere remains active');assert.equal(assets.length,0,'No galaxy asset request at page bottom')}
   await p.screenshot({path:out+'/'+prefix+'-'+name+'.png'});shots.push({name,...s});
  }
  await go(p,bounds.hero);assert.equal((await state(p)).earthClass.includes('is-continuum'),false,'Original HERO regains ownership');
  if(width<=900){
   // V2.6: real mobile globe rotation, richer field, section-specific signatures,
   // native touch feedback and controls that remain independent of the particles.
   const globeY=await p.evaluate(()=>{const r=document.querySelector('#inicio .hero-visual').getBoundingClientRect();return scrollY+r.top+r.height*.5-innerHeight*.5});
   await go(p,globeY);
   await p.waitForFunction(()=>document.querySelector('#earthJourney').dataset.animate==='true'&&!!document.querySelector('#earthJourney').dataset.renderer);
   const geometry=await p.evaluate(()=>{const e=document.querySelector('#earthJourney'),r=document.querySelector('#inicio .hero-visual').getBoundingClientRect();return{diameter:+e.dataset.diameter,old:Math.min(r.width*.9,410),renderer:e.dataset.renderer}});
   assert.ok(geometry.diameter>geometry.old,'Mobile Earth gains presence in its dedicated visual block');
   if(geometry.renderer==='webgl'){
    await p.evaluate(()=>{const e=document.querySelector('#earthJourney');let value=e.otFrame;window.__mobileGlobeAngles=[];Object.defineProperty(e,'otFrame',{configurable:true,get:()=>value,set:next=>{value=next;if(next&&Number.isFinite(next.angle))window.__mobileGlobeAngles.push(next.angle)}});});
    await p.waitForFunction(()=>window.__mobileGlobeAngles.length>2&&window.__mobileGlobeAngles.at(-1)>window.__mobileGlobeAngles[0]+.05);
   }else{
    const hash=()=>p.evaluate(()=>{const c=document.querySelector('.earth-journey__canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=13)h=Math.imul(h^d[i],16777619);return h>>>0});
    const first=await hash();await p.waitForTimeout(800);assert.notEqual(await hash(),first,'Fallback mobile Earth really rotates');
   }
   await p.screenshot({path:out+'/'+prefix+'-v26-mobile-globe.png'});
   // The full-density threshold is verified above without competing GPU work.
   // Integrated runs must honor the actual delivered globe tier and adaptive budget.
   const density=await state(p),qualityScale=density.quality==='lite'?.42:density.quality==='balanced'?.75:1;
   const maxParticles=Math.round(240*qualityScale),minParticles=Math.round(240*qualityScale*.42);
   assert.equal(density.intensity,'mobile','Capable mobile remains animated, even with a fallback globe');
   assert.ok(Number(density.particles)>=minParticles&&Number(density.particles)<=maxParticles,'Integrated particle count follows adaptive limits: '+JSON.stringify({density,minParticles,maxParticles}));
   assert.ok(density.painted>0&&Number(density.triangleParticles)>0,'Adaptive particles remain visible');
   report.interactions.push({engine,width,height,feature:'adaptive-mobile-density',quality:density.quality,particles:Number(density.particles),minParticles,maxParticles});
   for(const selector of ['#solucoes','#metodo']){
    const middle=await p.evaluate(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return scrollY+r.top+r.height*.5-innerHeight*.55},selector);
    await go(p,middle);
    await p.waitForFunction(()=>Number(document.querySelector('.ot-atmosphere').dataset.constellation)>.6,{},{timeout:3000}).catch(async error=>{
      console.log('MOBILE_CONSTELLATION_GEOMETRY',JSON.stringify(await p.evaluate(selector=>{const r=document.querySelector(selector).getBoundingClientRect(),c=document.querySelector('.cosmic-scene');return{selector,scrollY,innerWidth,innerHeight,sectionTop:r.top,sectionHeight:r.height,canvasWidth:c.width,canvasHeight:c.height,formation:document.querySelector('.ot-atmosphere').dataset.constellation}},selector)));
      await p.screenshot({path:out+'/'+prefix+'-v26-failed-'+selector.slice(1)+'.png'});throw error;
    });
    assert.ok(Number((await state(p)).constellation)>.6,'Mobile constellation forms in '+selector);
    await p.screenshot({path:out+'/'+prefix+'-v26-'+selector.slice(1)+'.png'});
    if(selector==='#metodo'){
      // Constellation is anchored to the section centre, but continuum is
      // intentionally anchored to the chapter end (see ot-cosmic-scene.js).
      // A longer commercial panel must not move the actual orbit window.
      const endY=await p.evaluate(()=>{const r=document.querySelector('#metodo').getBoundingClientRect();return scrollY+r.bottom-innerHeight*.55});
      await go(p,endY);
      await p.waitForFunction(()=>{const e=document.querySelector('#earthJourney'),layer=document.querySelector('.ot-atmosphere');return !!layer.dataset.earth&&e.classList.contains('is-continuum')},{},{timeout:5000});
      const readingProof=await p.evaluate(()=>{const e=document.querySelector('#earthJourney'),r=document.querySelector('#metodo').getBoundingClientRect(),layer=document.querySelector('.ot-atmosphere');const mask=getComputedStyle(e).maskImage;return{mask,pose:JSON.parse(layer.dataset.earth),scrollY,sectionHeight:r.height,viewportHeight:innerHeight,chapterDistance:Math.abs(r.bottom-innerHeight*.55),visibleReadZone:[...document.querySelectorAll('#metodo .method-card,#metodo .ot-method-deliveries')].some(el=>{const q=el.getBoundingClientRect();return q.bottom>0&&q.top<innerHeight})}});
      assert.ok(readingProof.chapterDistance<readingProof.viewportHeight*.15,'Sample actual chapter-end orbit window');
      assert.ok(readingProof.pose.opacity>.005&&readingProof.visibleReadZone,'Visible continuation and reading content must coexist');
      assert.ok(readingProof.mask&&readingProof.mask!=='none','Mobile continuation protects reading with its own mask');
      report.interactions.push({engine,width,height,feature:'method-chapter-end-reading-mask',sectionHeight:readingProof.sectionHeight,chapterDistance:readingProof.chapterDistance,opacity:readingProof.pose.opacity,mask:true});
      await p.screenshot({path:out+'/'+prefix+'-v26-method-reading-mask.png'});
    }
   }
   const reactions=()=>p.evaluate(()=>Number(document.querySelector('.ot-atmosphere').dataset.touchReactions)||0);
   await p.touchscreen.tap(width*.3,140);assert.ok(await reactions()>0,'Native touch triggers a short atmospheric reaction');
   await p.waitForTimeout(600);const before=await reactions();await p.locator('.mobile-audio-toggle').tap();
   await p.waitForFunction(()=>!document.querySelector('#backgroundAudio').paused&&document.querySelector('#backgroundAudio').currentTime>.1);
   assert.equal(await reactions(),before,'Audio tap is excluded from atmospheric touch');await p.locator('.mobile-audio-toggle').tap();
   await p.waitForFunction(()=>document.querySelector('#backgroundAudio').paused);
   await p.locator('.mobile-nav a[href="#solucoes"]').tap();await p.waitForFunction(()=>document.querySelector('.mobile-nav a[href="#solucoes"]').getAttribute('aria-current')==='location');
   assert.equal(await reactions(),before,'Navigation taps are excluded from atmospheric touch');
   report.interactions.push({engine,width,height,feature:'v26-mobile-parity',...geometry,rotating:true,touchAndAudio:true});
  }
  if(width===1440){
   await go(p,bounds.method);const settle=(await state(p)).draws;await p.waitForFunction(n=>window.__v23.draws>=n+32,settle);
   // Wait for actual rendered frames, not one wall-clock second on software GPUs.
   // Retain the original >6 px displacement requirement and ensure scroll is fixed.
   const fallingStart=await p.evaluate(()=>({sprites:window.__v23.sprites,draws:window.__v23.draws,y:scrollY,t:performance.now()}));
   await p.waitForFunction(n=>window.__v23.draws>=n+32,fallingStart.draws,{timeout:30000});
   const fallingEnd=await p.evaluate(()=>({sprites:window.__v23.sprites,draws:window.__v23.draws,y:scrollY,t:performance.now()}));
   assert.equal(fallingEnd.y,fallingStart.y,'Star displacement is measured without scrolling');
   const fallingBefore=fallingStart.sprites,before=fallingEnd.sprites;
   const bySize=new Map(before.map(a=>[a[2].toFixed(6),a]));const fall=fallingBefore.map(a=>{const b=bySize.get(a[2].toFixed(6));return b?b[1]-a[1]:null}).filter(d=>d!==null&&Math.abs(d)<height*.5).sort((a,b)=>a-b);
   const medianFall=fall[Math.floor(fall.length*.5)];
   assert.ok(fall.length>=10&&medianFall>6,'Real stars move down without scroll or pointer input: '+JSON.stringify({medianFall,matched:fall.length,frames:fallingEnd.draws-fallingStart.draws,elapsedMs:fallingEnd.t-fallingStart.t}));
   const target=before.find(a=>a[0]>width*.6&&a[1]>120&&a[1]<height*.7)||before[15]||[1000,500];const frames=(await state(p)).draws;await p.mouse.move(target[0]-24,target[1]-20);await p.waitForFunction(n=>window.__v23.draws>=n+12,frames);await p.waitForTimeout(150);const after=await p.evaluate(()=>window.__v23.sprites);const afterBySize=new Map(after.map(a=>[a[2].toFixed(6),a]));const distances=before.map(a=>{const b=afterBySize.get(a[2].toFixed(6));return b&&Math.abs(a[1]-b[1])<height*.5?Math.hypot(a[0]-b[0],a[1]-b[1]):0;});const horizontal=before.map(a=>{const b=afterBySize.get(a[2].toFixed(6));return b?Math.abs(a[0]-b[0]):0});assert.ok(Math.max(...horizontal)>20,'Mouse gives real sideways displacement independent of falling');
   await p.mouse.move(1400,80,{steps:18});await p.waitForTimeout(450);await p.screenshot({path:out+'/'+engine+'-mouse-reaction.png'});report.interactions.push({engine,mouseMaxDisplacementPx:Math.max(...distances),mouseHorizontalPx:Math.max(...horizontal),medianFallPx:medianFall,medianFallPxPerSecond:medianFall/((fallingEnd.t-fallingStart.t)/1000),fallingFrames:fallingEnd.draws-fallingStart.draws,spritesCompared:Math.min(before.length,after.length)});
   // V2.4 is intentionally section-specific: the HERO/footer stay diffuse.
   const methodMiddle=await p.evaluate(()=>{const r=document.querySelector('#metodo').getBoundingClientRect();return scrollY+r.top+r.height*.5-innerHeight*.55});
   await go(p,methodMiddle);
   const constellationStart=await state(p);
   assert.ok(Number(constellationStart.constellation)>.15,'Soft particle constellation forms around the Method');
   await p.screenshot({path:out+'/'+engine+'-v24-constellation-method.png'});
   await p.waitForTimeout(1100);
   const constellationEnd=await state(p);
   assert.notEqual(constellationStart.hash,constellationEnd.hash,'Constellation continues moving without scroll');
   report.interactions.push({engine,feature:'v24-hybrid-constellation',triangles:Number(constellationStart.triangleParticles),intensity:Number(constellationStart.constellation),animated:true});
   const audio=p.locator('.desktop-audio-toggle');await audio.click();await p.waitForFunction(()=>!document.querySelector('#backgroundAudio').paused&&document.querySelector('#backgroundAudio').currentTime>.1&&document.querySelector('.desktop-audio-toggle').getAttribute('aria-pressed')==='true');assert.equal(await audio.getAttribute('aria-pressed'),'true');await audio.click();assert.equal(await audio.getAttribute('aria-pressed'),'false');
  }
  assert.equal(await p.locator('.ot-galaxy-credit').count(),0,'No third-party galaxy promotion');
  const signature=await p.locator('.ot-footer-v4__signature').innerText();
  assert.match(signature,/© 2026 Olegario Tech\./);
  assert.match(signature,/Seguimos lúcidos e potentes\./);
  assert.equal(await p.locator('.ot-footer-v4__legal a').count(),2);
  assert.equal(await p.locator('[data-footer-cookie-settings]').count(),1);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('footer.footer'),'::after').content),'none','No reserved galaxy sky after footer');
  assert.equal(assets.length,0,'No NASA galactic image request');assert.deepEqual(errors,[]);assert.deepEqual(notFound,[]);report.views.push({engine,width,height,shots,assets,errors,notFound});await c.close();console.log(engine+' '+width+'x'+height+' passed');
  if(baseline){const c=await b.newContext({viewport:{width,height}});await configure(c);const p=await c.newPage();await p.goto(baseline);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await p.screenshot({path:out+'/'+prefix+'-v22-hero.png'});await go(p,await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight));await p.waitForTimeout(500);await p.screenshot({path:out+'/'+prefix+'-v22-integrated.png'});report.comparisons.push({engine,width,height,baseline:true});await c.close()}
 }
 for(const mode of ['reduce','saveData','lowMemory','lowCPU','canvas2d']){
  const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:mode==='reduce'?'reduce':'no-preference'});await configure(c,{mode});const p=await c.newPage();await p.goto(url);await p.evaluate(()=>document.fonts.ready);await enterInstitutional(p);await end(p);const first=await state(p);await p.waitForTimeout(1000);const last=await state(p);if(mode!=='canvas2d'){assert.equal(last.draws,first.draws,'No static animation loop');assert.equal(last.hash,first.hash,'Static preference honored')}else{assert.equal(last.renderer,'canvas2d');assert.ok(last.draws>first.draws);}
  if(mode!=='canvas2d'){
   await go(p,await p.evaluate(()=>{const r=document.querySelector('#inicio .hero-visual').getBoundingClientRect();return scrollY+r.top+r.height*.5-innerHeight*.5}));
   assert.equal(await p.locator('#earthJourney').getAttribute('data-animate'),mode==='lowMemory'?'true':'false','4 GiB Earth rotates; severe limits and user preferences remain static');
  }
  if(mode==='reduce'){await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(700);assert.ok((await state(p)).draws>last.draws);await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(700);const n=(await state(p)).draws;await p.waitForTimeout(400);assert.equal((await state(p)).draws,n);}
  await p.screenshot({path:out+'/'+engine+'-'+mode+'-finale.png'});report.preferences.push({engine,mode,first,last});await c.close();
 }
 const c=await b.newContext({viewport:{width:1440,height:900}});await configure(c);const p=await c.newPage();await p.goto(url);await p.evaluate(()=>document.fonts.ready);await enterInstitutional(p);await end(p);await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(350);const n=(await state(p)).draws;await p.waitForTimeout(500);assert.equal((await state(p)).draws,n);await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(500);assert.ok((await state(p)).draws>n);await p.setViewportSize({width:844,height:390});await end(p);assert.equal((await state(p)).overflow,false);await c.close();report.preferences.push({engine,mode:'visibility-resize',passed:true});
 // Cold hash navigation exercises initial geometry without a preceding scroll journey.
 for(const anchor of ['projetos','metodo','contato']){
  const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});await configure(c);const p=await c.newPage();await p.goto(url+'#'+anchor);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(700);assert.ok(await p.evaluate(()=>scrollY>100));assert.equal((await state(p)).overflow,false);assert.equal(await p.locator('#'+anchor).count(),1);report.preferences.push({engine,mode:'cold-anchor',anchor,passed:true});await c.close();
 }
 // Footer remains the last commercial area in a normal browser session.
 {
  const c=await b.newContext({viewport:{width:390,height:844}});await configure(c);const p=await c.newPage(),galacticAssets=[];
  p.on('request',r=>{if(r.url().includes('hubble-ngc1300'))galacticAssets.push(r.url())});
  await p.goto(url);await p.evaluate(()=>document.fonts.ready);await enterInstitutional(p);await end(p);
  assert.ok(await p.locator('.ot-footer-v4__wa').count(),'WhatsApp contact remains');
  assert.equal(await p.locator('.ot-galaxy-credit').count(),0);
  assert.equal(galacticAssets.length,0,'No photographic galaxy is fetched');
  await p.locator('[data-footer-cookie-settings]').click();
  assert.ok(await p.locator('[data-footer-cookie-settings]').count(),'Cookie controls stay usable');
  report.failures.push({engine,mode:'no-galaxy-footer',commercialContentAvailable:true});
  await c.close();
 }
 }finally{await b.close()}
}
report.passed=true;console.log(JSON.stringify({passed:true,views:report.views.length,preferences:report.preferences.length,failures:report.failures.length}));
}finally{await writeFile(out+'/report.json',JSON.stringify(report,null,2));servers.forEach(s=>s.close())}
