// Single-use, loopback-only handoff. No password or bearer token on stdout,
// in the URL, in public assets, on the clipboard, or in a file.
import { createServer } from 'node:http';
import { createInterface } from 'node:readline/promises';
import { randomBytes } from 'node:crypto';

const page = `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OT · Entrega local</title>
<style>body{background:#091421;color:#ecf5ff;margin:10vh auto;padding:24px;max-width:540px;font:18px/1.6 system-ui}output{font:24px monospace;color:#74d2ff;overflow-wrap:anywhere;user-select:all}</style>
<h1>Private Showroom</h1>
<p id="notice">Digite este código no terminal que iniciou a geração. A senha será exibida aqui uma única vez.</p>
<output id="result"></output>
<script>
const notice=document.querySelector('#notice'),result=document.querySelector('#result')
const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
result.textContent=code
addEventListener('pagehide',()=>result.textContent='')
fetch('/receive',{method:'POST',headers:{'X-OT-Pair':code},cache:'no-store',credentials:'omit'})
.then(async r=>{
 if(!r.ok)throw Error()
 result.textContent=await r.text()
 notice.textContent='Salve esta senha no cofre e feche a aba. A exibição termina em 90 segundos.'
 setTimeout(()=>{result.textContent='';notice.textContent='Exibição encerrada.'},90000)
}).catch(()=>{result.textContent='';notice.textContent='Entrega encerrada. Confira o terminal.'})
</script></html>`;

export async function handoff(password) {
  if (process.env.CI || !process.stdin.isTTY || !process.stdout.isTTY)
    throw Error('Terminal local obrigatório');
  const waiting = new Map();
  const nonce = randomBytes(16).toString('hex');
  let address;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; script-src 'nonce-" +
        nonce +
        "'; connect-src 'self'",
    );
    if (req.headers.host !== address) return res.writeHead(403).end();
    if (req.method === 'GET' && req.url === '/')
      return res
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(page.replace('<script>', '<script nonce="' + nonce + '">'));
    const code = req.headers['x-ot-pair'];
    if (
      req.method !== 'POST' ||
      req.url !== '/receive' ||
      req.headers.origin !== 'http://' + address ||
      !/^[a-f0-9]{16}$/.test(code) ||
      waiting.has(code) ||
      waiting.size >= 4
    )
      return res.writeHead(403).end();
    waiting.set(code, res);
    res.on('close', () => waiting.delete(code));
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  address = '127.0.0.1:' + server.address().port;
  const rl = createInterface({ input: process.stdin, output: process.stdout, historySize: 0 });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 120000);
  rl.on('SIGINT', () => abort.abort());
  try {
    const answer = await rl.question(
      'Abra http://' +
        address +
        '/ neste computador. Digite o código exibido no navegador em até 2 minutos > ',
      { signal: abort.signal },
    );
    const response = waiting.get(answer.trim());
    if (!response || response.destroyed) throw Error('Código inválido. A entrega foi cancelada.');
    await new Promise((ok, fail) => {
      response.once('error', fail);
      response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(password, ok);
    });
  } finally {
    clearTimeout(timer);
    rl.close();
    server.close();
    for (const res of waiting.values()) if (!res.writableEnded) res.writeHead(403).end();
    server.closeIdleConnections();
  }
}
