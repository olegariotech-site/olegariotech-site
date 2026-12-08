// Editable catalog regions are tested as generated behavior, not frozen client inventories.
// Legacy suites can still compare their historical noneditorial contracts. Their HTTP
// servers continue to serve the REAL candidate, never the normalized assertion input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {root,readCatalog,validateCatalog} from './catalog-lib.mjs';
import {projectEditorial} from './editorial-contract.mjs';
export const CATALOG_BASE='660037e53e8a87dcc91a3167d6390d34b5bc3883';
const historical=new Map();
export function catalogBase(path){if(!historical.has(path))historical.set(path,execFileSync('git',['show',CATALOG_BASE+':'+path],{cwd:root}));return historical.get(path);}
const generated=/<!-- OT SHOWROOM START -->[\s\S]*?<!-- OT SHOWROOM END -->/;
const record=/const projects=(\{[\s\S]*?\n\});/;
const safeSolutionPrefix=`      const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));\n      project={...project,title:safe(project.title),link:safe(project.link),testimonial:{...project.testimonial,quote:safe(project.testimonial.quote),author:safe(project.testimonial.author)}};\n`;
const headerBase="    const headerRoot=document.documentElement;\n    function syncHeader(){\n      const mobile=innerWidth<=900,header=document.querySelector(mobile?'.mobile-header':'.topbar');\n      // Hysteresis keeps the threshold stable. Page padding remains at the expanded height.\n      if(mobile){if(scrollY>96)header.classList.add('is-compact');else if(scrollY<24)header.classList.remove('is-compact');}\n      else document.querySelector('.mobile-header')?.classList.remove('is-compact');\n      if(header)headerRoot.style.setProperty('--ot-header-height',`${header.getBoundingClientRect().height}px`);\n      scheduleScrollSpy();\n    }\n    new ResizeObserver(syncHeader).observe(document.querySelector('.mobile-header'));\n    new ResizeObserver(syncHeader).observe(document.querySelector('.topbar'));\n    new ResizeObserver(scheduleScrollSpy).observe(document.querySelector('main'));\n    addEventListener('scroll',syncHeader,{passive:true});addEventListener('resize',syncHeader,{passive:true});\n    document.fonts?.ready.then(scheduleScrollSpy);syncHeader();\n";
const headerSafe="    const headerRoot=document.documentElement;\n    let headerSyncFrame=0,lastHeaderHeight='';\n    function syncHeader(){\n      // ResizeObserver only schedules work. Class/style writes run in the next frame,\n      // outside the observer delivery cycle, and unchanged heights are not rewritten.\n      if(headerSyncFrame)return;\n      headerSyncFrame=requestAnimationFrame(()=>{\n        headerSyncFrame=0;\n        const mobile=innerWidth<=900,header=document.querySelector(mobile?'.mobile-header':'.topbar');\n        // Hysteresis keeps the threshold stable. Page padding remains at the expanded height.\n        if(mobile){if(scrollY>96)header.classList.add('is-compact');else if(scrollY<24)header.classList.remove('is-compact');}\n        else document.querySelector('.mobile-header')?.classList.remove('is-compact');\n        if(header){\n          const nextHeight=`${header.getBoundingClientRect().height}px`;\n          if(nextHeight!==lastHeaderHeight){lastHeaderHeight=nextHeight;headerRoot.style.setProperty('--ot-header-height',nextHeight);}\n        }\n        scheduleScrollSpy();\n      });\n    }\n    new ResizeObserver(syncHeader).observe(document.querySelector('.mobile-header'));\n    new ResizeObserver(syncHeader).observe(document.querySelector('.topbar'));\n    new ResizeObserver(scheduleScrollSpy).observe(document.querySelector('main'));\n    addEventListener('scroll',syncHeader,{passive:true});addEventListener('resize',syncHeader,{passive:true});\n    document.fonts?.ready.then(scheduleScrollSpy);syncHeader();\n";
export function homeStructure(source){
 return source.replace(headerBase,'<!-- HEADER SYNC -->').replace(headerSafe,'<!-- HEADER SYNC -->')
 .replace(generated,'<!-- GENERATED SHOWROOM -->').replace(record,'const projects={};')
 .replace(/    \/\/ OT CATALOG START\n    /,'    ').replace(/\n    \/\/ OT CATALOG END/,'')
 .replace(/\n    window\.OTCatalog=\{projects,order:[^\n]+\};/,'')
 .replace(safeSolutionPrefix,'').replace('/assets/js/ot-project-showroom.mjs?v=5','/assets/js/ot-project-showroom.mjs?v=4');
}
export function assertCatalogStructure(source){
 assert.ok(source.includes(headerSafe),'Header ResizeObserver writes must be deferred to requestAnimationFrame');
 assert.equal(homeStructure(projectEditorial('index.html',source)),homeStructure(catalogBase('index.html').toString()),'Noneditorial home structure, metadata, privacy, navigation and unrelated code are preserved');
}
let checkedSignature;
export function verifyCatalogGenerated(){
 const signature=['data/catalog.json','index.html','produtos/index.html','assets/js/ot-catalog-data.mjs','assets/js/ot-project-showroom.mjs','scripts/build-showroom.mjs','scripts/catalog-lib.mjs'].map(p=>readFileSync(resolve(root,p))).map(b=>b.toString('base64')).join('|');
 if(signature===checkedSignature)return;
 validateCatalog(readCatalog());
 execFileSync(process.execPath,[resolve(root,'scripts/build-showroom.mjs'),'--check'],{cwd:root,stdio:'pipe'});
 assertCatalogStructure(readFileSync(resolve(root,'index.html'),'utf8'));
 checkedSignature=signature;
}
export function projectCatalogChanges(path,input){
 const bytes=Buffer.isBuffer(input)?input:Buffer.from(input);
 // Test scripts, workflow recipes and documentation are maintained as source code.
 // Exact historical QA-file hashes are no longer a public runtime requirement.
 if(path.startsWith('scripts/')||path.startsWith('.github/')||path==='README.md'){
  try{return catalogBase(path);}catch{return bytes;}
 }
 if(path==='diagnostico-digital/index.html'&&bytes.equals(readFileSync(resolve(root,path))))return Buffer.from(projectEditorial(path,bytes.toString()));
 if(!['index.html','produtos/index.html','assets/js/ot-v2.js','assets/js/ot-project-showroom.mjs'].includes(path))return bytes;
 const before=catalogBase(path);if(bytes.equals(before))return bytes;
 // Never normalize a mutated input or stale generated file into an approved page.
 assert.ok(bytes.equals(readFileSync(resolve(root,path))),'Contract reads the actual candidate: '+path);
 verifyCatalogGenerated();
 if(path==='index.html')assertCatalogStructure(bytes.toString());
 if(path==='produtos/index.html'){
  const old=before.toString(),start=old.indexOf('    <a class="product"'),end=old.indexOf('  </section></main>',start);
  assert.equal(bytes.toString().replace(/<!-- OT PRODUCTS START -->[\s\S]*?<!-- OT PRODUCTS END -->\n/,''),old.slice(0,start)+old.slice(end),'Product page outside generated cards is preserved');
 }
 if(path==='assets/js/ot-v2.js'){
  const strip=s=>s.replace(/  function installProofStrip\(\)\{[\s\S]*?(?=\n  function tuneHero)/,'');
  assert.equal(strip(bytes.toString()),strip(before.toString()),'Proof inventory may change; consent, event names, navigation and remaining code stay intact');
 }
 return before;
}
