// Behavior checks for catalog evolution. No fixture is published or added to the real inventory.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,mkdir,symlink,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {root,readCatalog,validateCatalog,prepareCatalog} from './catalog-lib.mjs';
import {buildCatalog} from './build-showroom.mjs';
import {verifyCatalogGenerated,assertCatalogStructure,projectCatalogChanges} from './catalog-contract.mjs';
import {renderCase,renderTab,renderFeatured} from '../assets/js/ot-project-showroom.mjs';
const data=readCatalog(),config=prepareCatalog(validateCatalog(data)),results=[];
const pass=name=>{results.push(name);console.log('PASS '+name);};
if(!process.argv.includes('--behavior'))verifyCatalogGenerated();await buildCatalog(data,{check:true});pass('Canonical JSON, compiled fixture and both public HTML regions match');
for(const [key,p]of Object.entries(config.projects)){
 const html=renderCase(key,p,p.media);assert.ok(html.includes('rel="noopener noreferrer"'));assert.equal((html.match(/data-project-link/g)||[]).length,1);assert.equal((html.match(/data-generate-lead/g)||[]).length,1);
}
pass('Each case has one HTTPS project action and one contextual contact action');
let negatives=0;
for(const mutate of [
 d=>d.projects.kl.link='javascript:alert(1)',d=>d.projects.kl.link='https://user:password@example.com',
 d=>d.projects.kl.media.desktop='/assets/img/../secrets.webp',d=>d.projects.kl.media.desktop='https://example.com/img.webp',
 d=>d.projects.kl.media.desktop='/assets/img/does-not-exist.webp',d=>d.projects.kl.media.width=0,
 d=>d.projects.kl.rank='first',d=>d.projects.kl.enabled='true',d=>d.projects.kl.type='unknown',
 d=>d.projects.kl.testimonial={quote:'Fake',author:'Unknown',source:'data:text/html,bad'},
 d=>d.products.lucidez.link='data:text/html,bad',d=>d.initialProject='missing',
 d=>{for(const p of Object.values(d.projects))p.enabled=false;},
 d=>d.projects.constructor=structuredClone(d.projects.kl)
]){const variant=structuredClone(data);mutate(variant);assert.throws(()=>validateCatalog(variant));negatives++;}
pass(`${negatives} invalid URL, traversal, missing-image, field and reference variants rejected`);
const source=await readFile(resolve(root,'index.html'),'utf8');
if(!process.argv.includes('--behavior')){
const mutations=[
 ['hero','<h1>','<h1>Unexpected '],
 ['consent',"analytics_storage:'denied'","analytics_storage:'granted'"],
 ['privacy','href="/privacidade/"','href="/missing/"'],
 ['navigation','href="#solucoes"','href="#missing"'],
 ['robots','content="index,follow','content="noindex,nofollow'],
 ['canonical','rel="canonical" href="https://olegariotech.com.br/"','rel="canonical" href="https://example.org/"'],
 ['description','name="description" content="','name="description" content="Unexpected '],
 ['business verification','name="business-profile-verification"','name="other-verification"'],
 ['hours','"closes":"20:00"','"closes":"23:00"'],
 ['measurement','ot-analytics.js?v=12','ot-analytics.js?v=13'],
 ['solution','id="solution-tab-presenca"','id="unexpected"'],
 ['footer','data-footer-cookie-settings','data-unexpected'],
 ['catalog adapter','window.OTCatalog={projects','window.OTCatalog={unexpected:true,projects']
];
for(const [name,before,after] of mutations){
 const changed=source.replace(before,after);
 assert.notEqual(changed,source,'Missing mutation target: '+name);
 assert.throws(()=>assertCatalogStructure(changed),assert.AssertionError,'Accepted mutation: '+name);
 console.log('REJECTED '+name);
}
pass('Hero, default consent and privacy navigation mutations fail outside editorial regions');
}
const directory=await mkdtemp(resolve(tmpdir(),'ot-catalog-behavior-'));
try{
 await mkdir(resolve(directory,'assets/js'),{recursive:true});await mkdir(resolve(directory,'produtos'),{recursive:true});await symlink(resolve(root,'assets/img'),resolve(directory,'assets/img'),'dir');
 await writeFile(resolve(directory,'index.html'),source);await writeFile(resolve(directory,'produtos/index.html'),await readFile(resolve(root,'produtos/index.html')));
 const variant=structuredClone(data),newKey='novo-cliente';variant.projects[newKey]=structuredClone(variant.projects.kl);
 Object.assign(variant.projects[newKey],{title:'Cliente <img src=x onerror=alert(1)> & "Nome" </script>',text:'Texto <script>alert(1)</script>',category:'Nova categoria',rank:-10});
 variant.products['novo-produto']=structuredClone(variant.products.lucidez);variant.products['novo-produto'].title='Produto <script>bad()</script>';variant.products['novo-produto'].rank=-10;
 variant.projects['solucao-nova']=structuredClone(variant.projects.kl);variant.projects['solucao-nova'].type='solution';variant.projects['solucao-nova'].title='Solução própria OT';
 variant.projects.kl.enabled=false;variant.projects.acai.featuredRank=undefined;delete variant.projects.acai.featuredRank;
 variant.projects[newKey].featuredRank=-10;variant.projects[newKey].featuredImage=structuredClone(variant.projects.advocacia.featuredImage);
 const built=await buildCatalog(variant,{directory});assert.equal(built.initial,newKey);
 const html=await readFile(resolve(directory,'index.html'),'utf8'),products=await readFile(resolve(directory,'produtos/index.html'),'utf8');
 assert.ok(html.includes('project-tab-'+newKey));assert.ok(!html.includes('id="project-tab-kl"'));assert.ok(!html.includes('aria-labelledby="featured-acai"'));
 assert.equal(html.indexOf('id="project-tab-'+newKey+'"')<html.indexOf('id="project-tab-acai"'),true);
 assert.ok(html.includes('Nova categoria'));assert.ok(html.includes('Projetos e soluções'));assert.ok(html.includes('id="project-tab-solucao-nova"'));assert.ok(html.includes('&lt;img src=x'));assert.ok(!html.includes('Cliente <img'));assert.ok(!html.includes('Texto <script>'));
 assert.ok(!html.includes('</script>\"'));assert.ok(products.includes('Produto &lt;script&gt;'));
 await buildCatalog(variant,{directory,check:true});pass('New client, product, category, order, visibility, featured card and initial fallback update without engine edits');
 const concept=structuredClone(variant.projects.navalha);concept.title='Novo conceito';concept.type='concept';variant.projects['novo-conceito']=concept;variant.initialProject='novo-conceito';
 await buildCatalog(variant,{directory});const conceptHTML=await readFile(resolve(directory,'index.html'),'utf8');assert.ok(conceptHTML.includes('data-selected-project="novo-conceito"'));assert.ok(conceptHTML.includes('data-kind="brand"'));
 pass('Concept behavior depends on record type, including a new ID and brand-first initial view');
 const p=built.projects[newKey];assert.ok(renderTab(newKey,p,newKey,p.media).includes('&lt;img'));assert.ok(renderCase(newKey,p,p.media).includes('&lt;script&gt;'));assert.ok(renderFeatured(built.projects,[newKey]).includes('&lt;img'));
 pass('All editorial renderers escape HTML and attributes; inline JSON escapes script terminators');
 variant.projects[newKey].media.desktop='/assets/img/missing.webp';const previous=await readFile(resolve(directory,'index.html'));await assert.rejects(()=>buildCatalog(variant,{directory}));assert.deepEqual(await readFile(resolve(directory,'index.html')),previous);
 pass('Invalid catalog aborts before changing public output');
}finally{await rm(directory,{recursive:true,force:true});}
console.log(JSON.stringify({status:'PASS',checks:results.length,invalidCatalogControls:negatives,projects:config.order.length,products:Object.values(config.products).filter(p=>p.enabled).length}));
