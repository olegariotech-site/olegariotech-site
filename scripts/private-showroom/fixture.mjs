import { compile } from './pack.mjs';
export function demo(p) {
  const files = {
    'index.html': `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="css/site.css"><script defer src="app.js"></script></head><body><h1>Teste de apresentação</h1><p>Amostra sintética · OT</p><picture><source srcset="s.svg 1x, s.svg 2x"><img src="s.svg" alt="Galeria"></picture><button>Galeria</button><dialog>Imagem ampliada</dialog><a href="mais/">Ver mais</a><a href="#fim">Fim</a><footer id="fim">Fim da página</footer></body></html>`,
    'mais/index.html': '<!doctype html><a href="../">Voltar ao início</a>',
    'css/site.css':
      'body{margin:0;background:#163850;color:white;font:16px system-ui;min-height:100vh;padding:6vw}h1{font-size:8vw}img{width:100%}a,button{color:white;background:#145;border:1px solid white;display:inline-block;padding:10px}footer{margin-top:110vh;background:url(../s.svg)}',
    'app.js':
      "document.querySelector('button').onclick=()=>document.querySelector('dialog').showModal()",
    's.svg':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180"><rect width="300" height="180" fill="#225075"/><circle cx="210" cy="80" r="38" fill="#e1ad68"/><path d="M0 150L100 50L240 180H0" fill="#2e8799"/><path d="M110 180L250 90L300 150V180" fill="#4ab7ad"/></svg>',
  };
  return compile(p, (key) => Buffer.from(files[key]));
}
