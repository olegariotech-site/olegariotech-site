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
 const context=await browser.newContext({viewport:{width,height:width<768?844:900},reducedMotion:'reduce',serviceWorkers:'block'});
 const blocked=[],errors=[],missing=[];
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin)return route.continue();blocked.push(u.href);return route.abort();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url());});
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
   // The legacy enhancements are asynchronous. Wait for the end of their loader
   // chain, then compare the actual rendered commercial copy to this candidate's HTML.
   await page.locator('footer.footer[data-ot-footer-v4="1"]').waitFor({state:'attached'});
   const source=await response.text();
   const copyParity=await page.evaluate(html=>{
    const original=new DOMParser().parseFromString(html,'text/html');
    const normalize=value=>(value||'').replace(/\s+/g,' ').trim();
    const selectors=['#inicio .hero-brandline','#inicio h1','#inicio .hero-sub','#inicio .hero-actions a','#contato .cta-box h2','#contato .cta-box p','#contato .hero-actions a'];
    function collect(doc,selector){return [...doc.querySelectorAll(selector)].map(el=>{
     const href=el.getAttribute('href');
     const url=href?new URL(href,location.href):null;
     return {text:normalize(el.textContent),destination:url?url.origin+url.pathname+url.hash:null};
    });}
    return selectors.map(selector=>({selector,expected:collect(original,selector),actual:collect(document,selector)}));
   },source);
   for(const item of copyParity){assert.ok(item.expected.length>0,item.selector+' present in HTML');assert.deepEqual(item.actual,item.expected,'Late scripts must not rewrite '+item.selector);}
   console.log('PASS: candidate HTML and final rendered commercial copy/CTA destinations agree');
   const primary=page.locator('#inicio .hero-actions .btn-primary');assert.ok(await primary.isVisible());
   assert.ok((await primary.boundingBox()).height>=44,'Touch-friendly CTA');
   assert.ok(await page.locator('#inicio a[href*="/diagnostico-digital/"]').first().isVisible());
   const target=new URL(await primary.getAttribute('href'),page.url());assert.ok(target.origin===origin||target.origin==='https://wa.me');
   if(target.origin==='https://wa.me')assert.equal(target.pathname,'/5511912459144');
   assert.equal(await page.locator('.ot-atmosphere canvas').count(),1);assert.equal(await page.locator('#earthJourney').count(),1);
   await page.locator('#metodo').scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>scrollY>100),'Scroll works');
   await page.locator('#projetos').scrollIntoViewIfNeeded();const tabs=page.locator('#projetos [role=tab]');assert.ok(await tabs.count()>0);
   const second=tabs.nth(Math.min(1,(await tabs.count())-1));await second.click();assert.equal(await second.getAttribute('aria-selected'),'true');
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
try{
 for(const width of [390,1366])for(const path of ['/','/diagnostico-digital/'])await visit(path,width);
 if(engine==='chromium')for(const path of ['/criacao-de-sites-valinhos/','/criacao-de-sites-campinas/','/presenca-no-google/','/anuncios-google-instagram/','/produtos/','/cookies/','/privacidade/'])await visit(path,390);
}finally{await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));await browser.close();await new Promise(r=>server.close(r));}
