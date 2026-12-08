import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editorialBase,editorialValues,projectEditorial} from './editorial-contract.mjs';
import {assertCatalogStructure} from './catalog-contract.mjs';
const home='index.html',scan='diagnostico-digital/index.html';
for(const path of [home,scan])editorialValues(path,readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const h=editorialBase(home),d=editorialBase(scan);
const editable=h.replace('Consultoria digital com cabeça de vendas','Criação de sites com visão comercial').replace('Criação de sites profissionais em Valinhos e Campinas, com SEO local, WhatsApp e visão comercial para gerar oportunidades.','Sites profissionais em Valinhos e Campinas para fortalecer sua empresa.');
assert.notEqual(editable,h);assert.equal(projectEditorial(home,editable),h);assertCatalogStructure(editable);
const oldHero='<a class="btn btn-primary" href="/diagnostico-digital/">Fazer meu diagnóstico gratuito <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><a class="btn btn-ghost" href="#projetos">Ver projetos reais</a>';
const newHero='<a data-generate-lead class="btn btn-primary" href="https://wa.me/5511912459144?text=Quero%20um%20site" target="_blank" rel="noopener noreferrer">Solicitar proposta <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><a class="btn btn-ghost" href="/diagnostico-digital/">Diagnóstico gratuito</a>';
assert.ok(h.includes(oldHero));const offer=editable.replace(oldHero,newHero);assert.equal(projectEditorial(home,offer),h);assertCatalogStructure(offer);
const diagnostic=d.replace('Responda 5 perguntas rápidas e veja seus principais sinais digitais sendo montados em tempo real.','Responda cinco perguntas e veja seu resultado sem cadastro obrigatório.').replace('Ver meu diagnóstico','Ver resultado gratuito');
assert.notEqual(diagnostic,d);assert.equal(projectEditorial(scan,diagnostic),d);
for(const unsafe of [offer.replace('5511912459144?text=Quero','5511000000000?text=Quero'),offer.replace('https://wa.me/5511912459144?text=Quero%20um%20site','javascript:alert(1)'),offer.replace('data-generate-lead class="btn btn-primary"','onclick="alert(1)" data-generate-lead class="btn btn-primary"'),offer.replace('Diagnóstico gratuito</a></div><div class="hero-proof"','<img src=x onerror=alert(1)></a></div><div class="hero-proof"')]){assert.notEqual(unsafe,offer);assert.throws(()=>projectEditorial(home,unsafe));}
for(const unsafe of [offer.replace('<h1>','<h1>Unexpected '),offer.replace("analytics_storage:'denied'","analytics_storage:'granted'"),offer.replace('href="/privacidade/"','href="/missing/"')]){assert.notEqual(unsafe,offer);assert.throws(()=>assertCatalogStructure(unsafe));}
assert.notEqual(projectEditorial(scan,diagnostic.replace('data-name="google"','data-name="unexpected"')),d,'Questions and analytics keys remain functional scope');
console.log('PASS: bounded commercial copy, CTA destination autonomy, diagnosis copy and negative controls');
