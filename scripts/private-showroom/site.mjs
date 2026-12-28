import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
export const projects = JSON.parse(read('projects.json'));
export const states = [
  'Em desenvolvimento',
  'Reservado',
  'Acesso autorizado',
  'Negociação',
  'Homologação',
  'Contratado',
  'Publicado',
  'Suspenso',
  'Arquivado',
];
export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const destination = (p) => 'https://olegariotech.com.br/preview/' + p.slug + '/';
export const slugOK = (s) =>
  typeof s === 'string' &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) &&
  s.length < 70 &&
  s !== 'clayton-bertonha';
export function validate(p) {
  if (
    !slugOK(p.slug) ||
    !/^olegariotech-site\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.repo) ||
    p.repo.endsWith('/olegariotech-site') ||
    p.repo.endsWith('/clayton-bertonha')
  )
    throw Error('Identificação inválida');
  if (
    !/^[a-f0-9]{40}$/.test(p.commit) ||
    !['da', 'do', 'de'].includes(p.article) ||
    !/^[-\p{L}\p{N} .&'’()]{1,85}$/u.test(p.name)
  )
    throw Error('Revisão, artigo ou nome inválido');
  if (p.legacy && p.legacy !== 'https://olegariotech-site.github.io/' + p.repo.split('/')[1] + '/')
    throw Error('Endereço histórico fora do escopo');
  if (p.fonts !== undefined && typeof p.fonts !== 'boolean') throw Error('Permissão inválida');
  return p;
}
export function cover(p) {
  validate(p);
  const whatsapp =
    'https://wa.me/5511912459144?text=' +
    encodeURIComponent(
      'Olá, Alexandre! Gostaria de solicitar acesso à apresentação digital ' +
        p.article +
        ' ' +
        p.name +
        ' e conversar sobre os próximos passos.',
    );
  const data = {
    name: p.name.replaceAll('&', '&amp;'),
    slug: p.slug,
    commit: p.commit,
    whatsapp,
    style: p.fonts ? ' https://fonts.googleapis.com' : '',
    font: p.fonts ? ' https://fonts.gstatic.com' : '',
  };
  return read('cover.html').replace(/{{(\w+)}}/g, (_, k) => data[k]);
}
// The target is fixed at generation time. Never use arbitrary incoming destinations.
export function router(p) {
  validate(p);
  if (!p.legacy) throw Error('Projeto sem endereço antigo');
  const url = destination(p);
  const js = `const to=new URL('${url}');
const incoming=new URL(location.href);
for(const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']){
  const value=incoming.searchParams.get(key);
  if(value&&/^[a-zA-Z0-9_. -]{1,80}$/.test(value))to.searchParams.set(key,value);
}
if(/^#[a-zA-Z][a-zA-Z0-9_-]{0,60}$/.test(incoming.hash))to.hash=incoming.hash;
location.replace(to.href);`;
  const digest = createHash('sha256').update(js).digest('base64');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Olegario Tech | Private Showroom</title>
<style>body{color:#fff;background:#080d17;margin:0;min-height:100dvh;display:grid;place-items:center;font:1rem/1.5 system-ui}main{padding:2rem}a{color:#74d2ff}</style>
</head><body><main>OLEGARIO TECH · PRIVATE SHOWROOM<h1>${p.name.replaceAll('&', '&amp;')}</h1><p>Seu projeto digital está reservado.</p><a href="${url}">Acessar apresentação exclusiva →</a></main><script>${js}</script></body></html>\n`;
}
