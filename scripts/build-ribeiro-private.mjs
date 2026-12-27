#!/usr/bin/env node
// Local-only builder. Never run a real build in CI or capture its terminal output.
import { execFileSync } from 'node:child_process';
import { randomBytes, createCipheriv, pbkdf2Sync, createHash, webcrypto } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import assert from 'node:assert/strict';
const SOURCE = '6db0c64a703d5ee6780adbed9ff3b2cec9c0283f';
const ROUNDS = 600000;
const MIME = {webp:'image/webp',avif:'image/avif',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml'};
function pack(read) {
  let html=read('index.html').toString('utf8');
  const used=new Set();
  function asset(p){if(!/^assets\/(?:css|js|images)\/[A-Za-z0-9_.\/-]+$/.test(p)||p.split('/').includes('..'))throw Error('Invalid resource path: '+p);used.add(p);return read(p);}
  let styles=0,scripts=0;
  html=html.replace(/<link\b[^>]*\bhref="(assets\/css\/[^"]+)"[^>]*>/gi,(_,p)=>{styles++;const css=asset(p).toString('utf8');if(/<\/style|@import|url\s*\(/i.test(css))throw Error('CSS needs resource audit: '+p);return '<style>\n'+css+'\n</style>';});
  html=html.replace(/<script\b[^>]*\bsrc="(assets\/js\/[^"]+)"[^>]*>\s*<\/script>/gi,(_,p)=>{scripts++;const js=asset(p).toString('utf8');if(/<\/script/i.test(js))throw Error('Unsafe inline script: '+p);return '<script>\n'+js+'\n</script>';});
  const cache=new Map();
  html=html.replace(/assets\/images\/[A-Za-z0-9_.\/-]+\.(?:webp|avif|png|jpe?g|svg)\b/gi,p=>{if(!cache.has(p)){const mime=MIME[p.split('.').pop().toLowerCase()];cache.set(p,'data:'+mime+';base64,'+asset(p).toString('base64'));}return cache.get(p);});
  if(styles!==1||scripts!==2||cache.size===0||/assets\/(?:css|js|images)\//i.test(html))throw Error('Unexpected source structure or unresolved asset');
  if(/<(?:script|iframe|img|source|video|audio|link)\b[^>]*\b(?:src|href)\s*=\s*["'](?:https?:|\/\/)/i.test(html))throw Error('External resource needs audit');
  return {html,used:[...used],images:cache.size};
}
function encrypt(html,password){const salt=randomBytes(16),iv=randomBytes(12),header=Buffer.concat([Buffer.from('OTPS1'),salt,iv]);const key=pbkdf2Sync(password,salt,ROUNDS,32,'sha256');try{const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(header);return Buffer.concat([header,cipher.update(gzipSync(Buffer.from(html))),cipher.final(),cipher.getAuthTag()]);}finally{key.fill(0);}}
async function decrypt(payload,password){const header=payload.subarray(0,33),salt=payload.subarray(5,21),iv=payload.subarray(21,33);assert.equal(header.subarray(0,5).toString(),'OTPS1');const material=await webcrypto.subtle.importKey('raw',Buffer.from(password),'PBKDF2',false,['deriveKey']);const key=await webcrypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ROUNDS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);return gunzipSync(Buffer.from(await webcrypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:header,tagLength:128},key,payload.subarray(33)))).toString('utf8');}
async function verify(payload,password,html){assert.equal(await decrypt(payload,password),html);await assert.rejects(decrypt(payload,password+'-wrong'));const tampered=Buffer.from(payload);tampered[tampered.length-1]^=1;await assert.rejects(decrypt(tampered,password));}
if(process.argv.includes('--self-test')){
 const sample={'index.html':'<html><head><link href="assets/css/x.css" rel="stylesheet"></head><body><picture><source srcset="assets/images/a.webp 1x, assets/images/b.avif 2x"><img src="assets/images/a.webp"></picture><a href="assets/images/b.avif">Foto</a><script defer src="assets/js/a.js"></script><script src="assets/js/b.js"></script></body></html>','assets/css/x.css':'body{color:white}','assets/js/a.js':'void 0;','assets/js/b.js':'void 1;','assets/images/a.webp':'test-a','assets/images/b.avif':'test-b'};
 const read=p=>{assert.ok(p in sample,p);return Buffer.from(sample[p]);};const {html,used,images}=pack(read);assert.equal(used.length,5);assert.equal(images,2);assert.match(html,/data:image\/webp;base64,/);assert.match(html,/data:image\/avif;base64,/);assert.throws(()=>pack(p=>p==='assets/css/x.css'?Buffer.from('body{background:url(x)}'):read(p)));const pw=randomBytes(24).toString('base64url');await verify(encrypt(html,pw),pw,html);console.log('PASS: resource inlining, missing/unsafe resource gate, WebCrypto round-trip, wrong password, tamper rejection.');
}else{
 if(!process.stdout.isTTY||process.env.CI)throw Error('Run locally in an interactive terminal; never run a real build in CI.');
 const args=process.argv.slice(2);if(args.length!==2)throw Error('Usage: node build-ribeiro-private.mjs <Ribeiro Git clone> <path/to/project.otenc>');
 const root=resolve(args[0]),output=resolve(args[1]);if(basename(output)!=='project.otenc'||existsSync(output))throw Error('Output must be a new project.otenc file; no overwrite.');
 const read=p=>execFileSync('git',['-C',root,'show',SOURCE+':'+p],{maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
 const {html,used,images}=pack(read);if(used.length!==66)throw Error('Expected 66 source resources; found '+used.length+'. Audit before proceeding.');
 const password=randomBytes(24).toString('base64url');const payload=encrypt(html,password);await verify(payload,password,html);
 mkdirSync(dirname(output),{recursive:true});writeFileSync(output,payload,{flag:'wx',mode:0o600});
 console.log('Encrypted package generated: '+output+'\nSource: '+SOURCE+'\nResources: '+used.length+' ('+images+' images)\nBytes: '+payload.length+'\nSHA256: '+createHash('sha256').update(payload).digest('hex')+'\nRound-trip, wrong password and tamper: PASS');
 console.log('\nPRIVATE PASSWORD (save in your password manager; never paste into GitHub, CI or chat):\n'+password+'\n');
}
