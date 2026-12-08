// Classify the change, not the wording. Unknown changes fail closed into full QA.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {parse} from 'parse5';
const home='index.html',diagnostic='diagnostico-digital/index.html';
const commercial=new Set([diagnostic,'produtos/index.html','criacao-de-sites-valinhos/index.html','criacao-de-sites-campinas/index.html','presenca-no-google/index.html','anuncios-google-instagram/index.html']);
const legal=new Set(['cookies/index.html','privacidade/index.html']);
const publicPages=new Set([home,...commercial,...legal,'404.html','projetos-destaque-3d.html']);
function signature(html,ignoreLink=false){
 function visit(n,raw=false){
  if(n.nodeName==='#comment')return null;
  if(n.nodeName==='#text')return raw?['text',n.value]:null;
  const attrs=(n.attrs||[]).filter(a=>!['alt','title','aria-label'].includes(a.name)&&!(ignoreLink&&n.tagName==='a'&&a.name==='href')).map(a=>[a.name,a.value]).sort((a,b)=>a[0].localeCompare(b[0]));
  return [n.nodeName,attrs,(n.childNodes||[]).map(c=>visit(c,raw||['script','style','textarea','noscript','title'].includes(n.tagName))).filter(x=>x!==null),n.content?visit(n.content,raw):null];
 }
 return JSON.stringify(visit(parse(html)));
}
export function classify(files,readPair){
 const out={catalog:false,visual:false,measurement:false,commercial:false,performance:false,full:false};
 for(const path of files){
  if(path.startsWith('docs/')||/^(README|DESIGN)\.md$/.test(path))continue;
  if(path==='data/catalog.json'||path==='assets/js/ot-catalog-data.mjs'||path.startsWith('assets/img/projetos/')){out.catalog=true;continue;}
  if(publicPages.has(path)){
   const pair=readPair(path);
   const editorial=pair&&signature(pair[0],true)===signature(pair[1],true);
   const sameLinks=pair&&signature(pair[0])===signature(pair[1]);
   if(path===home){out.catalog=true;if(!editorial){out.visual=true;out.performance=true;}if(!sameLinks)out.measurement=true;}
   if(path==='produtos/index.html')out.catalog=true;
   if(commercial.has(path))out.commercial=true;
   if(path===diagnostic||legal.has(path)||!editorial)out.measurement=true;
   continue;
  }
  if(path==='assets/js/ot-project-showroom.mjs'){out.catalog=true;out.visual=true;out.measurement=true;continue;}
  if(/^assets\/js\/ot-(analytics[^/]*|google-measurement|commercial-context|diagnostic-v2|footer-v4)\.js$/.test(path)||path==='assets/ot-google-measurement.html'||path==='assets/css/ot-consent.css'){out.measurement=true;out.commercial=true;if(path.includes('footer')||path.includes('consent'))out.visual=true;continue;}
  if(/^assets\/css\/ot-(diagnostic-v2|commercial-premium|local-commercial)\.css$/.test(path)){out.commercial=true;out.measurement=true;continue;}
  if(/^assets\/(img|audio|fonts)\//.test(path)){out.visual=true;out.performance=true;continue;}
  if(/^assets\/(js|css)\//.test(path)){out.visual=true;out.performance=true;out.catalog=true;out.measurement=true;continue;}
  out.full=true;
 }
 if(out.full)for(const k of Object.keys(out))out[k]=true;
 return out;
}
const fixture='<html><body><h1>Old</h1><a href="/old/">Old</a><script>const a=1</script></body></html>';
const test=(files,next)=>classify(files,()=>[fixture,next]);
assert.equal(test([home],fixture.replace('Old','New')).visual,false);
assert.equal(test([home],fixture.replace('/old/','/new/')).measurement,true);
assert.equal(test([home],fixture.replace('a=1','a=2')).visual,true);
assert.equal(test([home],fixture.replace('<h1>','<h1 onclick="x()">')).performance,true);
assert.equal(test(['assets/img/projetos/test.webp'],fixture).visual,false);
assert.equal(test(['assets/js/ot-earth-spin.js'],fixture).performance,true);
assert.equal(test([diagnostic],fixture).measurement,true);
assert.equal(test(['.github/workflows/test.yml'],fixture).full,true);
assert.equal(test(['unknown'],fixture).full,true);
assert.equal(test(['assets/css/ot-consent.css'],fixture).measurement,true);
console.log('PASS: change-routing controls');
if(process.argv.includes('--classify')){
 const base=process.env.OT_BASE_SHA,head=process.env.OT_HEAD_SHA;
 assert.match(base||'',/^[a-f0-9]{40}$/);assert.match(head||'',/^[a-f0-9]{40}$/);
 const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024});
 const files=git(['diff','--name-only','--no-renames','-z',base,head]).split('\0').filter(Boolean);
 const pair=path=>{try{return [git(['show',base+':'+path]),git(['show',head+':'+path])];}catch{return null;}};
 const scope=classify(process.env.OT_EVENT==='pull_request'?files:['__full_audit__'],pair);
 console.log(JSON.stringify({files,scope},null,2));
 appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(scope).map(([k,v])=>k+'='+v).join('\n')+'\n');
}
