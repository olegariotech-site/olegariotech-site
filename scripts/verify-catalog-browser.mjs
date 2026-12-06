// Real DOM scenarios for current and extended catalogs. Every external destination is intercepted.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,symlink,rm,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {root,readCatalog,prepareCatalog} from './catalog-lib.mjs';
import {buildCatalog} from './build-showroom.mjs';
import * as pw from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const output=process.env.OT_CATALOG_OUTPUT||'/tmp/ot-catalog-qa';await mkdir(output,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const variant=structuredClone(readCatalog());variant.projects['cliente-novo']=structuredClone(variant.projects.kl);Object.assign(variant.projects['cliente-novo'],{title:'Cliente <img src=x onerror=alert(1)> & "Teste"',category:'Categoria nova',rank:-10});
variant.projects['conceito-novo']=structuredClone(variant.projects.navalha);variant.projects['conceito-novo'].title='Conceito novo';variant.projects.kl.enabled=false;
variant.projects['solucao-nova']=structuredClone(variant.projects.kl);variant.projects['solucao-nova'].type='solution';variant.projects['solucao-nova'].enabled=true;variant.projects['solucao-nova'].title='Solução própria OT';
variant.products['produto-novo']=structuredClone(variant.products.lucidez);variant.products['produto-novo'].title='Produto novo';variant.products['produto-novo'].rank=-10;
const fixture=await mkdtemp(resolve(tmpdir(),'ot-catalog-browser-'));await mkdir(resolve(fixture,'assets/js'),{recursive:true});await mkdir(resolve(fixture,'produtos'),{recursive:true});await symlink(resolve(root,'assets/img'),resolve(fixture,'assets/img'),'dir');
await writeFile(resolve(fixture,'index.html'),await readFile(resolve(root,'index.html')));await writeFile(resolve(fixture,'produtos/index.html'),await readFile(resolve(root,'produtos/index.html')));await buildCatalog(variant,{directory:fixture});
const server=createServer(async(req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),prefix=pathname.startsWith('/fixture/')?fixture:root,relative=pathname.startsWith('/fixture/')?pathname.slice(8):pathname;
 let file=resolve(prefix,'.'+relative);if(file!==prefix&&!file.startsWith(prefix+'/'))throw Error('path');
 // Fixtures use the real candidate's unchanged styles/scripts and media.
 if(prefix===fixture&&relative.startsWith('/assets/')&&!relative.includes('ot-catalog-data.mjs'))file=resolve(root,'.'+relative);
 if((await stat(file)).isDirectory())file+='/index.html';res.setHeader('content-type',types[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.writeHead(404);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const report={status:'RUNNING',views:[],extendedCatalog:[],noJavaScript:[],limits:['Linux browser simulation; no physical-device certification.','External fonts and destinations are intercepted. No WhatsApp, checkout or analytics is sent.']};
async function context(browser,options={}){
 const c=await browser.newContext({...options,serviceWorkers:'block'});const tags=[],errors=[],missing=[];
 await c.addInitScript(()=>{
  const Native=window.ResizeObserver;if(!Native)return;
  const calls=[];let nextId=0;
  window.__otRODiagnostics=calls;
  const label=node=>({tag:node?.tagName||'',id:node?.id||'',className:typeof node?.className==='string'?node.className:'',role:node?.getAttribute?.('role')||''});
  window.ResizeObserver=class extends Native{
   constructor(callback){
    const id=++nextId,createdAt=new Error('ResizeObserver created').stack;
    super((entries,observer)=>{
     calls.push({id,createdAt,at:performance.now(),viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],entries:entries.map(entry=>({target:label(entry.target),contentRect:{width:entry.contentRect.width,height:entry.contentRect.height}}))});
     if(calls.length>80)calls.shift();
     callback(entries,observer);
    });
   }
  };
  addEventListener('error',event=>{
   if(/ResizeObserver loop/.test(event.message||'')){
    (window.__otROLoopEvents ||= []).push({message:event.message,url:location.href,at:performance.now(),recentObservers:calls.slice(-16)});
   }
  },true);
 });
 await c.route('**/*',route=>{if(new URL(route.request().url()).origin===base)return route.continue();if(/googletagmanager|google-analytics|connect\.facebook/.test(route.request().url()))tags.push(route.request().url());return route.fulfill({status:200,contentType:route.request().resourceType()==='document'?'text/html':'application/javascript',body:''});});
 c.on('page',p=>{p.on('pageerror',e=>{errors.push(e.message);const url=p.url();console.error('PAGE ERROR',url,e.message);p.evaluate(()=>({url:location.href,loops:window.__otROLoopEvents||[],recentObservers:(window.__otRODiagnostics||[]).slice(-16)})).then(data=>console.error('PAGE ERROR DIAGNOSTICS',JSON.stringify(data))).catch(error=>console.error('PAGE ERROR DIAGNOSTICS UNAVAILABLE',String(error)));});p.on('response',r=>{if(r.status()===404)missing.push(r.url());});});return {c,tags,errors,missing};
}
async function selected(page,key){await page.waitForFunction(k=>document.querySelector('#projectStage').dataset.selectedProject===k&&!document.querySelector('#projectStage').hasAttribute('aria-busy'),key);await page.locator('.case-screen img').scrollIntoViewIfNeeded();try{await page.waitForFunction(()=>{const img=document.querySelector('.case-screen img');return img?.complete&&img.naturalWidth>0&&img.currentSrc===img.src;});}catch(error){console.error('IMAGE STATE',key,await page.locator('.case-screen').evaluate(el=>({html:el.outerHTML,complete:el.querySelector('img').complete,naturalWidth:el.querySelector('img').naturalWidth,currentSrc:el.querySelector('img').currentSrc})));throw error;}await page.locator('.case-screen img').evaluate(img=>img.decode());}
async function overflow(p){assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');}
try{
for(const engine of (process.env.OT_QA_ENGINES||'chromium,firefox,webkit').split(',')){
 const browser=await pw[engine].launch();try{
 const config=prepareCatalog(readCatalog());
 for(const width of (process.env.OT_CATALOG_WIDTHS||'360,390,768,1440').split(',').map(Number)){
  const {c,tags,errors,missing}=await context(browser,{viewport:{width,height:width<768?844:900},reducedMotion:'reduce'});try{
  const p=await c.newPage();await p.goto(base+'/?qa=1');await p.waitForSelector('#projectStage[data-interactive=true]',{state:'attached'});
  await p.locator('[data-consent-reject]').click();await p.locator('#projetos').scrollIntoViewIfNeeded();
  assert.equal(await p.locator('#projetos [role=tab]').count(),config.order.length);assert.equal(await p.locator('[data-proof-case]').count(),config.order.filter(k=>config.projects[k].type==='client').length);
  assert.equal(await p.locator('.featured-project').count(),config.featuredOrder.length);
  for(const key of config.order){
   await p.locator('#project-tab-'+key).click();await selected(p,key);const project=config.projects[key];
   assert.equal(await p.locator('#projectStage h3').innerText(),project.title);assert.equal(await p.locator('#projectStage [role=tab]').count(),0);
   assert.equal(await p.locator('#projetos [role=tab][aria-selected=true]').count(),1);assert.equal(await p.locator('#projectStage [data-project-link]').getAttribute('href'),project.link);
   const href=new URL(await p.locator('#projectStage [data-generate-lead]').getAttribute('href'));assert.equal(href.origin,'https://wa.me');assert.equal(href.pathname,'/5511912459144');assert.ok(href.searchParams.get('text').includes(project.title));
   if(project.type!=='concept'){
    await p.locator('[data-kind=brand]').click();await p.waitForFunction(()=>document.querySelector('.case-screen').dataset.kind==='brand');
    await p.locator('[data-kind=website]').click();await p.waitForFunction(()=>document.querySelector('.case-screen').dataset.kind==='website');
    if(width<=600){await p.locator('[data-expand]').click();assert.equal(await p.locator('[data-expand]').getAttribute('aria-expanded'),'true');await p.locator('[data-expand]').click();}
    else{await p.locator('[data-view=mobile]').click();await p.waitForFunction(()=>document.querySelector('.case-screen').dataset.view==='mobile');}
   }
   await overflow(p);
  }
  await p.locator('#project-tab-'+config.order[0]).focus();await p.keyboard.press('End');await selected(p,config.order.at(-1));await p.keyboard.press('Home');await selected(p,config.order[0]);
  await p.setViewportSize({width:600,height:844});await p.waitForFunction(()=>document.querySelector('.case-screen').dataset.view==='mobile');
  await p.setViewportSize({width:601,height:844});await p.waitForFunction(()=>document.querySelector('.case-screen').dataset.view==='desktop');
  // Delayed image and rapid selections must resolve to the latest requested project.
  await c.route('**/assets/img/**',async route=>{await new Promise(r=>setTimeout(r,80));await route.continue();});
  const latest=config.order.find(k=>k!==config.order[0]&&config.projects[k].type==='client');
  await p.evaluate(([a,b])=>{document.querySelector('[data-project="'+a+'"]').click();document.querySelector('[data-project="'+b+'"]').click();},[config.order.at(-1),latest]);await selected(p,latest);
  await p.locator('#projectStage').scrollIntoViewIfNeeded();
  const accessibility=await new AxeBuilder({page:p}).include('#projetos').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(accessibility.violations,[]);
  await p.setViewportSize({width,height:width<768?844:900});await p.locator('#projetos').scrollIntoViewIfNeeded();await p.screenshot({path:resolve(output,`${engine}-${width}.png`)});
  await p.goto(base+'/produtos/?qa=1');assert.equal(await p.locator('.product').count(),Object.values(config.products).filter(x=>x.enabled).length);await p.locator('.product img').evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode();})));await overflow(p);
  assert.deepEqual(tags,[]);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);report.views.push({engine,width,projects:config.order.length,axeViolations:0,errors:0,missing:0});console.log('PASS '+engine+' '+width);
  }finally{await c.close();}
 }
 const {c,tags,errors,missing}=await context(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});try{
  const p=await c.newPage();await p.goto(base+'/fixture/');await p.waitForSelector('#projectStage[data-interactive=true]',{state:'attached'});await p.locator('[data-consent-reject]').click();
  assert.equal(await p.locator('#project-tab-kl').count(),0);assert.equal(await p.locator('#projectStage h3').innerText(),variant.projects['cliente-novo'].title);assert.equal(await p.locator('#projectStage h3 img').count(),0);
  assert.equal(await p.locator('#projectStage .case-segment').innerText(),'Categoria nova');
  await p.locator('#project-tab-solucao-nova').click();await selected(p,'solucao-nova');assert.equal(await p.locator('.case-status').innerText(),'SOLUÇÃO OT');assert.equal(await p.locator('.case-testimonial').count(),0);
  await p.locator('#project-tab-conceito-novo').click();await selected(p,'conceito-novo');assert.equal(await p.locator('.case-screen').getAttribute('data-kind'),'brand');assert.equal(await p.locator('[data-kind=website]').count(),0);
  await p.goto(base+'/fixture/produtos/');assert.equal(await p.locator('.product').count(),5);assert.equal(await p.locator('.product h2').first().innerText(),'Produto novo');
  assert.deepEqual(tags,[]);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);report.extendedCatalog.push({engine,newClient:true,newConcept:true,newProduct:true,newSolution:true,escapedHTML:true});console.log('PASS '+engine+' extended catalog');
 }finally{await c.close();}
 const nojs=await context(browser,{javaScriptEnabled:false,viewport:{width:390,height:844}});try{
  const p=await nojs.c.newPage();await p.goto(base+'/');assert.equal(await p.locator('#projectStage h3').innerText(),config.projects[config.initial].title);assert.equal(await p.locator('#projetos [role=tab]').count(),config.order.length);assert.equal(await p.locator('.featured-project').count(),config.featuredOrder.length);await p.goto(base+'/produtos/');assert.equal(await p.locator('.product').count(),Object.values(config.products).filter(p=>p.enabled).length);report.noJavaScript.push({engine,passed:true});
 }finally{await nojs.c.close();}
 }finally{await browser.close();}
}
report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.message;throw e;}
finally{await writeFile(resolve(output,'catalog-browser-report.json'),JSON.stringify(report,null,2)+'\n');await new Promise(r=>server.close(r));await rm(fixture,{recursive:true,force:true});}
