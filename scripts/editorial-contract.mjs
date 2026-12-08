// OT Architecture Freedom: bounded editable commercial content, not a per-release copy allowlist.
// Only validated editorial slots are projected for legacy byte checks. Actual browser QA uses actual HTML.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export const EDITORIAL_BASE='817d9f3aff09edded1b622340d76d77b3e00dafe';
const root=fileURLToPath(new URL('../',import.meta.url)),cache=new Map();
export function editorialBase(path){if(!cache.has(path))cache.set(path,execFileSync('git',['show',EDITORIAL_BASE+':'+path],{cwd:root,encoding:'utf8'}));return cache.get(path);}
const HOME='index.html',SCAN='diagnostico-digital/index.html';
const phone='5511912459144';
const svg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
function one(source,re,label){const hits=[...source.matchAll(new RegExp(re.source,'g'))];assert.equal(hits.length,1,'Exactly one editorial slot: '+label);return hits[0];}
function plain(value,max,label){assert.ok(value===value.trim()&&value.length>0&&value.length<=max,'Readable bounded copy: '+label);assert.ok(!/[<>\u0000-\u001f\u007f]/u.test(value)&&!/&(?!(?:amp|quot|apos|#39);)/u.test(value),'Plain escaped text only: '+label);}
const homeFields=[
 ['brandline',/<span class="hero-brandline">([^<]+)<\/span>/,85],
 ['heroCopy',/<p class="hero-sub">([^<]+)<\/p>/,220]
];
const scanFields=[
 ['name',/<span class="eyebrow">([^<]+)<\/span>/,85],
 ['intro',/<p class="lead">([^<]+)<\/p>/,240],
 ['start',/<a class="btn b-ice" href="#quiz" data-start-link>([^<]+)<\/a>/,55],
 ['benefit1',/<b>1 minuto<\/b><span>([^<]+)<\/span>/,70],
 ['benefit2',/<b>Gratuito<\/b><span>([^<]+)<\/span>/,70],
 ['benefit3',/<b>Prático<\/b><span>([^<]+)<\/span>/,70],
 ['finish',/<button class="finish" type="button" data-finish>([^<]+)<\/button>/,55]
];
const section=(s,id)=>one(s,new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>'),id)[0];
const actionsRe=/<div class="hero-actions">([\s\S]*?)<\/div>/;
function ctaSlots(html,id){
 const sec=section(html,id),block=one(sec,actionsRe,id+' actions');
 const matches=[...block[1].matchAll(/<a\b([^<>]*)>([\s\S]*?)<\/a>/g)];
 assert.equal(matches.length,2,'Two direct commercial routes: '+id);
 assert.equal(matches.map(m=>m[0]).join(''),block[1],'Only two anchors in the CTA group');
 const destinations=matches.map((m,i)=>{
  const attrs=new Map(),tokens=[...m[1].matchAll(/ ([a-z-]+)(?:="([^"<>]*)")?/g)];
  assert.equal(tokens.map(t=>t[0]).join(''),m[1],'Only literal CTA attributes');
  for(const t of tokens){assert.ok(!attrs.has(t[1]),'No duplicate attributes');attrs.set(t[1],t[2]??true);}
  assert.ok([...attrs.keys()].every(k=>['class','href','target','rel','data-generate-lead'].includes(k)),'No executable or unknown CTA attribute');
  assert.ok(i===0?attrs.get('class')==='btn btn-primary':['btn btn-ghost','btn btn-wa'].includes(attrs.get('class')),'CTA roles preserved');
  const label=m[2].endsWith(' '+svg)?m[2].slice(0,-svg.length-1):m[2];plain(label,55,id+' CTA label');
  const href=attrs.get('href');assert.equal(typeof href,'string');
  if(href==='/diagnostico-digital/'||href==='#projetos'){
   assert.ok(!attrs.has('target')&&!attrs.has('rel')&&!attrs.has('data-generate-lead'),'Internal CTA cannot masquerade as contact');return href;
  }
  const url=new URL(href);
  assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/'+phone);assert.equal(url.username,'');assert.equal(url.password,'');assert.equal(url.hash,'');
  assert.deepEqual([...url.searchParams.keys()],['text'],'Fixed contact, message only');
  plain(url.searchParams.get('text'),300,'WhatsApp message');
  assert.equal(attrs.get('target'),'_blank');assert.equal(attrs.get('rel'),'noopener noreferrer');assert.equal(attrs.get('data-generate-lead'),true);
  return 'whatsapp';
 });
 assert.equal(new Set(destinations).size,2,'Distinct CTA destinations');assert.ok(destinations.includes('/diagnostico-digital/'),'Free diagnostic always remains accessible');
 if(id==='contato')assert.ok(destinations.includes('whatsapp'),'Contact always offers direct WhatsApp');
 return {sec,block:block[0],destinations};
}
function fields(path){return path===HOME?homeFields:scanFields;}
export function editorialValues(path,html){
 assert.ok([HOME,SCAN].includes(path));const values={};
 for(const [key,re,max] of fields(path)){const m=one(html,re,key);plain(m[1],max,key);values[key]=m[1];}
 if(path===HOME)for(const id of ['inicio','contato'])values[id+'CTA']=ctaSlots(html,id).destinations;
 return values;
}
export function projectEditorial(path,html){
 if(![HOME,SCAN].includes(path))return html;
 const baseline=editorialBase(path);editorialValues(path,html);editorialValues(path,baseline);
 let normalized=html;
 for(const [key,re] of fields(path)){const current=one(normalized,re,key)[0],old=one(baseline,re,key)[0];normalized=normalized.replace(current,()=>old);}
 if(path===HOME)for(const id of ['inicio','contato']){const current=ctaSlots(normalized,id),old=ctaSlots(baseline,id);normalized=normalized.replace(current.sec,()=>current.sec.replace(current.block,()=>old.block));}
 return normalized;
}
export const editorialChanged=(path,html)=>projectEditorial(path,html)!==html;
