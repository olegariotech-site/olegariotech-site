// Always-on browser smoke on the actual candidate. No production requests.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as pw from 'playwright';
import {hostWithin,isCollectorHost} from './qa-hostname.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const out=process.env.OT_SMOKE_OUTPUT||'/tmp/ot-smart-smoke';await mkdir(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.mp4':'video/mp4'};
const server=createServer(async(req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 let path=resolve(root,'.'+pathname);assert.ok(path===root||path.startsWith(root+'/'));
 if((await stat(path)).isDirectory())path=resolve(path,'index.html');
 res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
 }catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const engine=process.env.OT_QA_ENGINES||'chromium',report=[];
const browser=await pw[engine].launch();
const tracker=url=>{const u=new URL(url);return isCollectorHost(u.hostname)||hostWithin(u.hostname,'googletagmanager.com')||hostWithin(u.hostname,'facebook.net');};
assert.equal(tracker('https://www.facebook.com/tr'),true);
assert.equal(tracker('https://notfacebook.com/tr'),false);
assert.equal(tracker('https://www.google-analytics.com/g/collect'),true);
assert.equal(tracker('https://google-analytics.com.example.org/g/collect'),false);
async function visit(path,width){
 const context=await browser.newContext({viewport:{width,height:width<768?844:path==='/'?768:900},reducedMotion:'reduce',serviceWorkers:'block'});
 const blocked=[],errors=[],missing=[];
 const imageRequests=new Set();
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin)return route.continue();blocked.push(u.href);return route.abort();});
 const page=await context.newPage();
 page.on('request',request=>{if(request.resourceType()==='image')imageRequests.add(new URL(request.url()).pathname);});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url());});
 try{
  const response=await page.goto(origin+path,{waitUntil:'load'});assert.equal(response.status(),200,path);
  await page.waitForFunction(()=>Boolean(window.OTAnalytics));
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('#otConsent.is-visible').waitFor();
  assert.deepEqual(blocked.filter(tracker),[],'No optional tracker before consent');
  const before=await page.evaluate(()=>[...window.dataLayer||[]].find(x=>x[0]==='consent'&&x[1]==='default')?.[2]);
  assert.equal(before?.analytics_storage,'denied');assert.equal(before?.ad_storage,'denied');
  await page.locator('[data-consent-reject]').click();await page.locator('#otConsent.is-visible').waitFor({state:'hidden'});
  assert.equal(await page.locator('h1').count(),1);assert.ok((await page.locator('h1').innerText()).trim());assert.ok((await page.title()).trim());
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://olegariotech.com.br'+path);
  const invalid=await page.locator('a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')).filter(h=>{try{return !['https:','http:','mailto:','tel:'].includes(new URL(h,location.href).protocol);}catch{return true;}}));
  assert.deepEqual(invalid,[],'No executable anchor destinations');
  if(path==='/'){
   await page.locator('#projectStage[data-interactive=true]').waitFor();
   const hero=page.locator('#inicio');
   const primary=hero.getByRole('link',{name:'Solicitar orçamento',exact:true});
   const secondary=hero.getByRole('link',{name:'Diagnóstico Digital gratuito',exact:true});
   for(const link of [primary,secondary]){
    assert.ok(await link.isVisible());
    assert.ok((await link.boundingBox()).height>=48,'Touch-friendly hero CTA');
   }
   const target=new URL(await primary.getAttribute('href'));
   assert.equal(target.origin,'https://wa.me');
   assert.equal(target.pathname,'/5511912459144');
   assert.match(target.searchParams.get('text'),/orçamento/);
   assert.equal(new URL(await secondary.getAttribute('href'),origin).pathname,'/diagnostico-digital/');
   assert.notEqual(await primary.getAttribute('data-generate-lead'),null);
   if(width===1366){
    await page.waitForFunction(()=>Number(document.querySelector('#earthJourney').dataset.diameter)>0);
    const planet=await page.evaluate(()=>{
     const earth=document.querySelector('#earthJourney');
     const center=Number(earth.dataset.centerY),radius=Number(earth.dataset.diameter)*.53;
     return {top:center-radius,bottom:center+radius,header:document.querySelector('.topbar').getBoundingClientRect().bottom,height:innerHeight};
    });
    assert.ok(planet.top>=planet.header+12,'The opening planet clears the fixed header');
    assert.ok(planet.bottom<=planet.height-12,'The opening planet fits the viewport');
   }
   const openingImages=new Set(imageRequests);
   await page.locator('#solution-tab-presenca').focus();
   await page.keyboard.press('ArrowRight');
   assert.equal(await page.locator('#solution-tab-oferta').getAttribute('aria-selected'),'true');
   assert.equal(await page.locator('#solutionContent').getAttribute('data-solution'),'oferta');
   const offerImages=await page.locator('#solutionMedia img').evaluateAll(images=>images.map(img=>new URL(img.src).pathname));
   assert.equal(offerImages.length,2);
   assert.ok(offerImages.every(path=>!openingImages.has(path)),'Inactive solution previews wait for selection');
   await page.keyboard.press('End');
   assert.equal(await page.locator('#solution-tab-digital').getAttribute('aria-selected'),'true');
   await page.locator('.solution-blueprint__node').last().waitFor();
   assert.equal(await page.locator('#solutionMedia .solution-case h4').innerText(),'Armazém Ripamonti');
   const caseImage=await page.locator('#solutionMedia .solution-case img').getAttribute('src');
   assert.ok(!openingImages.has(caseImage),'The detailed case preview waits for selection');
   assert.equal(await page.locator('.ot-atmosphere canvas').count(),1);assert.equal(await page.locator('#earthJourney').count(),1);
   await page.locator('#metodo').scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>scrollY>100),'Scroll works');
   await page.locator('#projetos').scrollIntoViewIfNeeded();const tabs=page.locator('#projetos [role=tab]');assert.ok(await tabs.count()>0);
   const second=tabs.nth(Math.min(1,(await tabs.count())-1));
   const key=await second.getAttribute('data-project');
   const title=await second.locator('strong').textContent();
   assert.ok(key&&title);
   await second.click();
   // The showroom commits its selection only after the corresponding image decodes.
   await page.waitForFunction(({key,title})=>{
    const stage=document.getElementById('projectStage');
    const tab=document.getElementById('project-tab-'+key);
    return stage?.dataset.selectedProject===key&&!stage.hasAttribute('aria-busy')&&
     tab?.getAttribute('aria-selected')==='true'&&stage.getAttribute('aria-labelledby')===tab.id&&
     stage.querySelector('h3')?.textContent===title;
   },{key,title},{timeout:5000});
   assert.equal(await second.getAttribute('aria-selected'),'true');
   assert.equal(await page.locator('#projetos [role=tab][aria-selected=true]').count(),1);
   assert.equal(await page.locator('#projectStage').getAttribute('data-selected-project'),key);
   assert.equal(await page.locator('#projectStage').getAttribute('aria-busy'),null);
   assert.equal(await page.locator('#projectStage h3').textContent(),title);
  }
  if(path==='/diagnostico-digital/'){
   const count=await page.locator('.step .opts[data-name]').count();assert.ok(count>0);
   for(let i=0;i<count;i++){const step=page.locator('.step.active');const old=await step.getAttribute('data-step');await step.locator('.opt').first().click();await page.waitForFunction(old=>document.querySelector('.step.active')?.dataset.step!==old,old);}
   const finish=page.locator('.step.active [data-finish]');if(await finish.count())await finish.click();
   await page.locator('.step.active #waLink').waitFor();
   assert.ok((await page.locator('#priorityTitle').innerText()).trim());
   if(await page.locator('#actionPlan').count()){
    const actions=await page.locator('#actionPlan li').allTextContents();assert.equal(actions.length,3);assert.equal(new Set(actions).size,3);assert.ok(actions.every(x=>x.trim().length>20));
    assert.equal(await page.locator('#nomeNegocio').inputValue(),'','Result available without personal details');
   }
   const wa=new URL(await page.locator('#waLink').getAttribute('href'));assert.equal(wa.origin,'https://wa.me');assert.equal(wa.pathname,'/5511912459144');assert.ok(wa.searchParams.get('text')?.length);
   if(await page.locator('#actionPlan').count()){for(const action of await page.locator('#actionPlan li').allTextContents())assert.ok(wa.searchParams.get('text').includes(action),'WhatsApp draft preserves the plan');}
   await page.locator('#waLink').evaluate(a=>a.addEventListener('click',event=>event.preventDefault(),{once:true}));await page.locator('#waLink').click();
   await page.locator('[data-restart]').click();assert.equal(await page.locator('.step.active').getAttribute('data-step'),'0');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No overflow '+path);
  assert.deepEqual(blocked.filter(tracker),[],'No optional tracker after rejection');
  assert.deepEqual(errors,[],'No runtime errors');assert.deepEqual(missing,[],'No missing local resources');
  const id=path==='/'?'home':path.replaceAll('/','');await page.screenshot({path:resolve(out,id+'-'+width+'.png'),animations:'disabled'});report.push({path,width,status:'PASS'});console.log(engine,path,width,'PASS');
 }finally{await context.close();}
}
async function verifyStaticHome(){
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 try{
  const page=await context.newPage();
  await page.goto(origin+'/');
  const panels=page.locator('#solucoes .solution-stage');
  assert.equal(await panels.count(),3);
  for(const panel of await panels.all()){
   assert.ok(await panel.locator('h3').isVisible());
   assert.ok(await panel.locator('.solution-list li').count()>=3);
   assert.ok(await panel.locator('[data-generate-lead]').isVisible());
  }
  assert.equal(await page.locator('[data-static-solution] .solution-media img').filter({visible:true}).count(),3);
  const visibleFaq=await page.locator('#faq details').evaluateAll(entries=>entries.map(entry=>[
   entry.querySelector('summary').textContent,entry.querySelector('.faq-answer').textContent
  ]));
  const faq=await page.locator('script[type="application/ld+json"]').evaluateAll(nodes=>nodes.map(node=>JSON.parse(node.textContent)).find(schema=>schema['@type']==='FAQPage'));
  assert.deepEqual(faq.mainEntity.map(item=>[item.name,item.acceptedAnswer.text]),visibleFaq);
  assert.ok(await page.locator('footer a[href="/cookies/"]').isVisible());
  assert.ok(await page.locator('footer a[href^="tel:"]').isVisible());
  assert.ok(await page.locator('footer a[href^="mailto:"]').isVisible());
  report.push({path:'/',width:390,mode:'no-JavaScript',status:'PASS'});
  console.log(engine,'static solutions, footer and FAQ PASS');
 }finally{await context.close();}
}

async function checkResponsiveHome(){
 for(const [width,height] of [[360,800],[390,844],[430,932],[768,1024],[1366,768],[1440,900],[1920,1080]]){
  const c=await browser.newContext({viewport:{width,height},reducedMotion:'no-preference',serviceWorkers:'block'});
  try{
   await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await c.addInitScript(()=>{
    Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,get:()=>8});
    Object.defineProperty(navigator,'deviceMemory',{configurable:true,get:()=>8});
   });
   const page=await c.newPage();
   await page.goto(origin+'/');
   await page.locator('[data-consent-reject]').click();
   await page.reload();
   await page.locator('#projectStage[data-interactive=true]').waitFor({state:'attached'});
   const enter=page.locator('#otOrbit .orbit-enter');
   await enter.waitFor();
   const track=await page.locator('#otOrbit').evaluate(x=>x.offsetHeight);
   for(const [i,ratio] of [0,.28,.53,.78,.53,.28,0].entries()){
    await page.evaluate(top=>scrollTo({top,behavior:'instant'}),ratio*track);
    await page.waitForFunction(n=>Number(getComputedStyle(document.querySelectorAll('.orbit-message p')[n]).opacity)>.9,[0,1,2,3,2,1,0][i],{timeout:6000});
   }
   await enter.click();
   await page.waitForFunction(()=>!document.body.classList.contains('orbit-live'));
   await page.evaluate(()=>document.fonts.ready);
   const geo=await page.evaluate(()=>({height:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth-innerWidth,cta:document.querySelector('#inicio .btn-primary').getBoundingClientRect().bottom}));
   console.log('OT21_LAYOUT',engine,width,JSON.stringify(geo));
   assert.ok(geo.overflow<=2&&geo.cta>0&&geo.cta<=height);
   assert.equal(await page.locator('#metodo .method-card').count(),4);
   assert.equal(await page.locator('#ecossistema .ot-method-deliveries__item').count(),9);
   for(const link of await page.locator('main a[data-generate-lead]').all()){
    const target=new URL(await link.getAttribute('href'));
    assert.equal(target.origin+target.pathname,'https://wa.me/5511912459144');
    assert.ok(target.searchParams.get('text')?.trim());
   }
   if(width<=900){
    const list=page.locator('.featured-projects'),links=list.locator('[data-featured-project]');
    assert.ok(await list.evaluate(e=>e.scrollWidth>e.clientWidth&&e.children[1].getBoundingClientRect().left<e.getBoundingClientRect().right));
    await links.first().focus();await page.keyboard.press('ArrowRight');
    assert.ok(await links.nth(1).evaluate(x=>x===document.activeElement));
    await page.keyboard.press('Home');
    assert.ok(await links.first().evaluate(x=>x===document.activeElement));
   }
   await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
   await page.waitForFunction(()=>scrollY>document.documentElement.scrollHeight-innerHeight-4);
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await enter.waitFor();
   report.push({engine,width,height,mode:'orbit-commercial',...geo,status:'PASS'});
  }finally{await c.close()}
 }
}

try{
 await verifyStaticHome();
 await checkResponsiveHome();
 for(const width of [390,1366])for(const path of ['/','/diagnostico-digital/'])await visit(path,width);
 if(engine==='chromium')for(const path of ['/criacao-de-sites-valinhos/','/criacao-de-sites-campinas/','/criacao-de-sites-vinhedo/','/presenca-no-google/','/anuncios-google-instagram/','/produtos/','/cookies/','/privacidade/'])await visit(path,390);
}finally{await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));await browser.close();await new Promise(r=>server.close(r));}
