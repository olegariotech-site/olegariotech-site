// Editorial data validation shared by the build, CI and maintenance commands.
import assert from 'node:assert/strict';
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
export const catalogPath=resolve(root,'data/catalog.json');
export const readCatalog=()=>JSON.parse(readFileSync(catalogPath,'utf8'));
const text=(value,label)=>assert.ok(typeof value==='string'&&value.trim().length>0&&value.length<=6000,label+' must be nonempty text (max 6000 characters)');
export function publicURL(value,label){
 text(value,label);const url=new URL(value);
 assert.ok(url.protocol==='https:'&&!url.username&&!url.password,label+' must be an HTTPS URL without credentials');
 assert.ok(!/[\u0000-\u0020\u007f]/.test(value),label+' cannot contain raw whitespace/control characters');
}
function imagePath(src,label,directory){
 text(src,label);assert.match(src,/^\/assets\/img\/[a-zA-Z0-9/_.,() -]+\.(?:webp|png|jpe?g)$/i,label+' must be a local raster image');
 assert.ok(!src.split('/').includes('..'),label+' cannot traverse directories');
 const file=resolve(directory,'.'+src),base=realpathSync(resolve(directory,'assets/img'));
 assert.ok(realpathSync(file).startsWith(base+sep),label+' stays in assets/img');
 assert.ok(statSync(file).isFile(),label+' must exist');
 assert.ok(statSync(file).size<=8*1024*1024,label+' exceeds 8 MiB; optimize it before publishing');
}
function dimensions(p,label){for(const field of ['width','height'])assert.ok(Number.isSafeInteger(p[field])&&p[field]>0&&p[field]<=20000,label+'.'+field+' must be a positive pixel dimension');}
function image(p,label,directory){assert.ok(p&&typeof p==='object',label+' is required');imagePath(p.src,label+'.src',directory);dimensions(p,label);}
function media(p,label,directory){
 assert.ok(p&&typeof p==='object',label+' is required');
 for(const field of ['desktop','mobile'])imagePath(p[field],label+'.'+field,directory);
 dimensions(p,label);dimensions({width:p.mobileWidth,height:p.mobileHeight},label+'.mobile');
}
export function validateCatalog(data,directory=root){
 assert.equal(data.version,1,'Unsupported catalog version');
 for(const section of ['projects','products']){
  assert.ok(data[section]&&typeof data[section]==='object'&&!Array.isArray(data[section]),section+' must be an object');
  for(const [key,p] of Object.entries(data[section])){
   assert.match(key,/^[a-z][a-z0-9-]*$/,section+' ID must be a stable lowercase slug');
   assert.ok(!['constructor','prototype','__proto__'].includes(key),'Reserved ID');
   for(const field of ['title','text','category','cta'])text(p[field],key+'.'+field);
   publicURL(p.link,key+'.link');assert.equal(typeof p.enabled,'boolean',key+'.enabled must be boolean');
   assert.ok(Number.isFinite(p.rank),key+'.rank must be numeric');
   if(section==='projects'){
    assert.ok(['client','concept','solution'].includes(p.type),key+'.type must be client, concept or solution');
    for(const field of ['label','challenge','strategy'])text(p[field],key+'.'+field);
    assert.ok(Array.isArray(p.points)&&p.points.length>0,key+'.points must contain at least one delivery');p.points.forEach(v=>text(v,key+'.points'));
    assert.ok(p.media&&typeof p.media==='object',key+'.media required');
    if(p.type!=='concept')media(p.media,key+'.media',directory);
    media(p.media.brand,key+'.media.brand',directory);image(p.media.thumbnail,key+'.media.thumbnail',directory);
    if(p.featuredRank!==undefined){assert.ok(Number.isFinite(p.featuredRank));assert.notEqual(p.type,'concept','Concepts cannot be featured as client proof');image(p.featuredImage,key+'.featuredImage',directory);}
    if(p.featuredDescription!==undefined)text(p.featuredDescription,key+'.featuredDescription');
    if(p.testimonial){assert.equal(p.type,'client','Only client records can carry client testimonials');for(const field of ['quote','author'])text(p.testimonial[field],key+'.testimonial.'+field);publicURL(p.testimonial.source,key+'.testimonial.source');}
    if(p.solutionPreview)media(p.solutionPreview,key+'.solutionPreview',directory);
    // The legacy proof rail uses the canonical thumbnail dimensions too.
    imagePath(p.thumbnail,key+'.thumbnail',directory);dimensions(p,key);
    if(p.image)imagePath(p.image,key+'.image',directory);
   }else{image(p.image,key+'.image',directory);text(p.image.alt,key+'.image.alt');text(p.trackingName,key+'.trackingName');}
  }
 }
 assert.ok(Object.values(data.projects).some(p=>p.enabled),'At least one project must be enabled');
 // The existing solution 03 is an explicit reference, independent of showcase visibility.
 assert.ok(data.projects.ripamonti?.solutionPreview&&data.projects.ripamonti?.testimonial,'Solution 03 reference needs its preview and review');
 assert.ok(Object.hasOwn(data.projects,data.initialProject),'initialProject must reference an existing project');
 return data;
}
export function prepareCatalog(data){
 const priority={client:0,solution:1,concept:2};
 const keys=Object.keys(data.projects).filter(k=>data.projects[k].enabled).sort((a,b)=>priority[data.projects[a].type]-priority[data.projects[b].type]||data.projects[a].rank-data.projects[b].rank||a.localeCompare(b));
 const projects=Object.fromEntries(Object.entries(data.projects).map(([k,p])=>[k,{...p,segment:p.category}]));
 const featuredOrder=keys.filter(k=>projects[k].featuredRank!==undefined).sort((a,b)=>projects[a].featuredRank-projects[b].featuredRank||a.localeCompare(b));
 return {...data,projects,order:keys,featuredOrder,initial:keys.includes(data.initialProject)?data.initialProject:keys[0],media:Object.fromEntries(Object.entries(projects).map(([k,p])=>[k,p.media]))};
}
export const scriptJSON=data=>JSON.stringify(data,null,2).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
