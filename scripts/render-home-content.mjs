import { readFile } from 'node:fs/promises';
import { scriptJSON } from './catalog-lib.mjs';

export async function renderHomeContent(projects, escapeHTML) {
 const readJson=async file=>JSON.parse(await readFile(new URL('../data/'+file,import.meta.url),'utf8'));
 const [solutions,faq]=await Promise.all([readJson('solutions.json'),readJson('home-faq.json')]);
 const e=escapeHTML;
 const external='target="_blank" rel="noopener noreferrer"';
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
 const panels=Object.entries(solutions).map(([key,item],index)=>{
  const project=projects[item.project]?.enabled?projects[item.project]:null;
  const showCase=item.media==='case'&&project;
  const message=showCase?`Olá, OT! Vi o projeto ${project.title} na Solução 03 e quero avaliar uma estrutura semelhante para minha empresa.`:item.message;
  const href='https://wa.me/5511912459144?text='+encodeURIComponent(message);
  const proof=project&&!showCase?`<a class="solution-proof-link" href="${e(project.link)}" ${external}>Projeto publicado: ${e(project.title)} <span aria-hidden="true">↗</span></a>`:'';
  let media='';
  if(showCase){
   const preview=project.solutionPreview||project.media;
   const review=project.testimonial;
   const testimonial=review?`<figure class="solution-case__testimonial"><blockquote>“${e(review.quote)}”</blockquote><figcaption>— ${e(review.author)}</figcaption></figure>`:'';
   media=`<article class="solution-case" aria-label="${e(project.title)}">
        <header class="solution-case__heading"><span class="solution-case__status">PROJETO REAL · PUBLICADO</span><h4>${e(project.title)}</h4><p class="solution-case__segment">${e(project.segment)}</p></header>
        <div class="solution-case__browser">
          <div class="solution-case__chrome" aria-hidden="true"><span class="solution-case__dots"><i></i><i></i><i></i></span><span>${e(new URL(project.link).hostname)}</span><span>↗</span></div>
          <picture><source media="(max-width: 600px)" srcset="${e(preview.mobile)}" width="${preview.mobileWidth}" height="${preview.mobileHeight}"><img src="${e(preview.desktop)}" alt="Site publicado do ${e(project.title)}: identidade amarela e preta, fachada do armazém e contato pelo WhatsApp." width="${preview.width}" height="${preview.height}" loading="lazy" decoding="async"></picture>
        </div>
        <p class="solution-case__summary">${e(item.caseSummary)}</p>
        ${testimonial}
        <a class="solution-case__link" href="${e(project.link)}" ${external}>Ver site publicado <span aria-hidden="true">↗</span></a>
      </article>`;
  }else if(project){
   const brand=project.media.brand||project.media;
   media=`<div class="solution-screen"><img src="${e(brand.desktop)}" width="${brand.width}" height="${brand.height}" alt="" loading="lazy" decoding="async"></div><div class="solution-phone"><img src="${e(brand.mobile)}" width="${brand.mobileWidth}" height="${brand.mobileHeight}" alt="" loading="lazy" decoding="async"></div><div class="solution-meta">responsive · WhatsApp · SEO local</div>`;
  }
  // An inert template defers inactive imagery until selection. Without scripting,
  // the same preview is available from the generated noscript markup.
  const preview=index===0||!media?media:`<template>${media}</template><noscript>${media}</noscript>`;
  const panel=index===0?'id="solutionStage" role="tabpanel" aria-labelledby="solution-tab-presenca" aria-live="polite"':`data-static-solution="${key}"`;
  return `<article class="solution-stage" ${panel} data-route="${key}">
      <div class="solution-layout">
        <div class="solution-content"${index===0?' id="solutionContent"':''} data-solution="${key}">
          <span class="solution-index">${e(item.index)}</span>
          <h3>${e(item.title)}</h3>
          <p>${e(item.text)}</p>
          <ul class="solution-list">${item.bullets.map(text=>`<li>${e(text)}</li>`).join('')}</ul>
          <a data-generate-lead class="btn btn-primary" href="${e(href)}" ${external}>${e(item.cta)} ${arrow}</a>
${proof?'          '+proof+'\n':''}        </div>
        <div class="solution-media"${index===0?' id="solutionMedia"':''} aria-hidden="${!showCase}">${preview}</div>
      </div>
    </article>`;
 }).join('\n    ');
 const faqMarkup=faq.map(({question,answer})=>`<details class="faq-item"><summary>${e(question)}</summary><div class="faq-answer">${e(answer)}</div></details>`).join('\n      ');
 const faqSchema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(({question,answer})=>({'@type':'Question',name:question,acceptedAnswer:{'@type':'Answer',text:answer}}))};
 return {panels,faqMarkup,faqSchema:scriptJSON(faqSchema)};
}
