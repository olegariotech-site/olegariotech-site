#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { homedir } from 'node:os';
import { createServer } from 'node:http';
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
  appendFileSync,
  unlinkSync,
  realpathSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join, dirname, sep } from 'node:path';
import { projects, states, validate, cover, router, destination, hash } from './site.mjs';
import { compile, gitSource } from './pack.mjs';
import { encrypt, decrypt, verify, newPassword } from './crypto.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const home = resolve(
  process.env.OT_PRIVATE_HOME || join(homedir(), 'OT-PRIVATE-SHOWROOM', 'manager-v3'),
);
const db = join(home, 'local.json'),
  lock = join(home, 'local.lock');
const logo = 'assets/img/brand/olegario-tech-monograma-ot.webp';
const text = (x) => JSON.stringify(x, null, 2) + '\n';
const load = () =>
  existsSync(db)
    ? JSON.parse(readFileSync(db, 'utf8'))
    : { projects: projects.map((p) => ({ ...p, state: 'Em desenvolvimento' })) };
function save(data) {
  const tmp = db + '.' + process.pid + '.tmp';
  writeFileSync(tmp, text(data), { mode: 0o600, flag: 'wx' });
  renameSync(tmp, db);
}
function record(command, slug, outcome) {
  appendFileSync(
    join(home, 'operations.jsonl'),
    JSON.stringify({ time: new Date().toISOString(), command, slug, outcome }) + '\n',
    { mode: 0o600 },
  );
}
function output(name, content) {
  mkdirSync(dirname(name), { recursive: true, mode: 0o700 });
  if (existsSync(name)) {
    if (hash(readFileSync(name)) !== hash(content))
      throw Error('Saída divergente. Preserve a versão anterior.');
  } else writeFileSync(name, content, { flag: 'wx', mode: 0o600 });
  if (hash(readFileSync(name)) !== hash(content)) throw Error('Erro na verificação local');
}
function staging(p, payload) {
  const files = {
    'preview/_ot/core.css': readFileSync(join(root, 'preview/_ot/core.css')),
    'preview/_ot/core.js': readFileSync(join(root, 'preview/_ot/core.js')),
    [logo]: readFileSync(join(root, logo)),
    ['preview/' + p.slug + '/index.html']: cover(p),
  };
  if (payload) files['preview/' + p.slug + '/project.otenc'] = payload;
  return files;
}
function release(p, payload) {
  const files = staging(p, payload);
  const manifest = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, hash(v)]));
  const version = hash(text(manifest));
  const path = join(home, p.slug, version);
  for (const [name, value] of Object.entries(files)) output(join(path, 'site', name), value);
  if (p.legacy) {
    output(join(path, 'router', p.legacy.split('/')[3], 'index.html'), router(p));
    output(join(path, 'router', '.nojekyll'), '');
  }
  output(join(path, 'manifest.json'), text(manifest));
  console.log(path);
  return version;
}
function verified(p) {
  if (!/^[0-9a-f]{64}$/.test(p.current)) throw Error('Prepare uma versão primeiro');
  const base = join(home, p.slug, p.current),
    meta = readFileSync(join(base, 'manifest.json'));
  if (hash(meta) !== p.current) throw Error('Manifesto inválido');
  const result = {};
  for (const [name, digest] of Object.entries(JSON.parse(meta))) {
    const bytes = readFileSync(join(base, 'site', name));
    if (hash(bytes) !== digest) throw Error('Versão local adulterada');
    result['/' + name] = bytes;
  }
  return result;
}
function serve(p) {
  const files = verified(p);
  const port = 4187;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const key = url.pathname.replace(/\/$/, '/index.html');
    if (req.headers.host !== '127.0.0.1:' + port || req.method !== 'GET' || !Object.hasOwn(files, key))
      return res.writeHead(404).end();
    const mime = {
      html: 'text/html; charset=utf-8',
      css: 'text/css',
      js: 'text/javascript',
      webp: 'image/webp',
      otenc: 'application/octet-stream',
    };
    res
      .writeHead(200, {
        'Content-Type': mime[key.split('.').pop()],
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .end(files[key]);
  });
  server.on('error', () => {
    console.error('Porta local 4187 indisponível');
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () =>
    console.log('http://127.0.0.1:4187/preview/' + p.slug + '/?medidas=1'),
  );
}
async function inspect(p) {
  const urls = [
    p.legacy,
    destination(p),
    'https://github.com/' + p.repo,
    'https://raw.githubusercontent.com/' + p.repo + '/' + p.commit + '/index.html',
    destination(p) + 'project.otenc',
  ].filter(Boolean);
  const result = [];
  for (const url of urls) {
    try {
      const r = await fetch(url, {
        redirect: 'manual',
        credentials: 'omit',
        signal: AbortSignal.timeout(15000),
      });
      const row = { url, status: r.status };
      if (r.ok && url === p.legacy) row.routerMatches = hash(await r.text()) === hash(router(p));
      else if (r.ok && url === destination(p))
        row.coverMatches = hash(await r.text()) === hash(cover(p));
      else if (r.ok && url.endsWith('.otenc')) {
        const reader = r.body.getReader();
        const { value } = await reader.read();
        row.otps1 =
          Buffer.from(value || [])
            .subarray(0, 5)
            .toString() === 'OTPS1';
        await reader.cancel();
      } else await r.body?.cancel();
      result.push(row);
    } catch {
      result.push({ url, status: 'inconclusivo' });
    }
  }
  return result;
}
async function question(prompt, secret = false) {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.env.CI)
    throw Error('Use um terminal local interativo');
  process.stdout.write(prompt);
  const rl = createInterface({
    input: process.stdin,
    output: secret
      ? new Writable({
          write(c, e, done) {
            done();
          },
        })
      : process.stdout,
    terminal: true,
    historySize: 0,
  });
  try {
    return await rl.question('');
  } finally {
    rl.close();
    if (secret) console.log();
  }
}
const commands = [
  'fonts',
  'plan',
  'prepare',
  'inventory',
  'pack',
  'rotate',
  'import',
  'serve',
  'state',
  'check',
  'report',
  'rollback',
  'register',
  'list',
];
async function main() {
  let [command, slug, ...args] = process.argv.slice(2);
  const data = load();
  const list = () =>
    console.table(
      data.projects.map((p, i) => ({
        n: i + 1,
        slug: p.slug,
        estado: p.state,
        versao: p.current?.slice(0, 10) || '—',
      })),
    );
  if (!command && process.stdin.isTTY) {
    list();
    console.log(commands.join(' | '));
    command = (await question('Operação [plan] ')) || 'plan';
    if (!['register', 'list'].includes(command)) {
      const selected = await question('Número do projeto ou all ');
      slug = data.projects[Number(selected) - 1]?.slug || selected;
      if (['inventory', 'pack', 'rotate', 'import'].includes(command))
        args.push(await question(command === 'import' ? 'Arquivo .otenc ' : 'Clone Git local '));
      if (command === 'state') {
        console.table(states);
        args.push(await question('Índice do novo estado, a partir de 0 '));
      }
    }
    if (!['plan', 'list', 'serve', 'check', 'inventory', 'report'].includes(command))
      args.push('--apply');
  }
  if (!command || command === 'list') return list();
  if (!commands.includes(command)) throw Error('Operação desconhecida');
  const apply = args.includes('--apply') || slug === '--apply';
  const input = args.filter((x) => x !== '--apply')[0];
  let selected = data.projects.filter((p) =>
    slug === 'all' ? projects.some((seed) => seed.slug === p.slug) : p.slug === slug,
  );
  if (command === 'register') {
    const p = { state: states[0] };
    for (const key of ['slug', 'name', 'article', 'repo', 'commit', 'legacy'])
      p[key] = await question(key + ' ');
    validate(p);
    if (
      data.projects.some((q) => q.slug === p.slug || q.repo === p.repo) ||
      existsSync(join(root, 'preview', p.slug))
    )
      throw Error('Projeto já existente ou reservado');
    if ((await question('Confirma o repositório privado deste novo projeto? [sim] ')) !== 'sim')
      throw Error('Cadastro cancelado');
    selected = [p];
  }
  if (!selected.length || (slug === 'all' && !['plan', 'prepare', 'check', 'report'].includes(command)))
    throw Error('Seleção inválida');
  const write = [
    'fonts',
    'register',
    'prepare',
    'pack',
    'rotate',
    'import',
    'rollback',
    'state',
  ].includes(command);
  for (const p of selected) {
    validate(p);
    console.log(
      text({
        command,
        slug: p.slug,
        repo: p.repo,
        commit: p.commit,
        from: p.legacy,
        to: destination(p),
        state: p.state,
        next: command === 'state' ? states[Number(input)] : undefined,
        version: p.current,
        rollback: p.previous,
        remoteChanges: false,
        steps:
          command === 'plan'
            ? [
                'Conferir revisão e backup',
                'Inventariar e validar orçamento',
                'Homologar pacote e capa',
                p.legacy ? 'Testar router em isolamento' : 'Confirmar origem privada',
                'Obter autorização separada antes de publicar',
              ]
            : undefined,
      }),
    );
    if (command === 'fonts')
      console.log(
        'Habilitar CSS e fontes de fonts.googleapis.com e fonts.gstatic.com na apresentação após aprovação de privacidade.',
      );
    if (write && command !== 'state' && [states[5], states[6], states[8]].includes(p.state))
      throw Error('Projeto fora do escopo de preparação');
  }
  if (command === 'plan' || (write && !apply))
    return console.log(
      'Simulação. Nenhuma escrita. Preparar localmente → homologar → validar backup e roteamento → obter autorização executiva.',
    );
  if (command === 'serve') return serve(selected[0]);
  if (command === 'check' || command === 'report') {
    for (const p of selected)
      console.log(
        text({
          project: p.slug,
          verifiedFiles: p.current ? Object.keys(verified(p)) : [],
          exposure: command === 'check' ? await inspect(p) : undefined,
          gate: 'NO-GO até homologação e autorização',
          version: p.current,
        }),
      );
    return;
  }
  if (command === 'inventory') {
    const p = selected[0],
      s = gitSource(p, input);
    return console.log(text({ inventory: s.files, report: compile(p, s.read).report }));
  }
  const confirmation = command + ' ' + (slug === 'all' ? 'all' : selected[0].slug);
  if (
    (await question('Confirme somente a operação local digitando ' + confirmation + ' > ')) !==
    confirmation
  )
    throw Error('Cancelado');
  mkdirSync(home, { recursive: true, mode: 0o700 });
  if ((realpathSync(home) + sep).startsWith(realpathSync(root) + sep))
    throw Error('Use uma pasta fora do site');
  writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  try {
    if (text(data) !== text(load())) throw Error('Cadastro mudou. Repita a operação');
    for (const p of selected) {
      record(command, p.slug, 'início');
      try {
        const prior = structuredClone(p);
        if (command === 'register') data.projects.push(p);
        else if (command === 'fonts') {
          if (p.hasPackage) throw Error('Revise a versão antes de alterar dependências');
          p.fonts = true;
        } else if (command === 'state') {
          if (!states[Number(input)]) throw Error('Estado inválido');
          p.state = states[Number(input)];
        } else if (command === 'rollback') {
          if (!p.previous) throw Error('Sem versão anterior');
          [p.current, p.previous] = [p.previous, p.current];
          verified(p);
        } else {
          let payload, password;
          if (command === 'import') {
            if (p.slug !== 'ribeiro-construcoes') throw Error('Importação exclusiva do piloto');
            payload = readFileSync(input);
            if (payload.length > 48 * 1024 ** 2) throw Error('Arquivo muito grande');
            password = await question('Senha atual, sem eco > ', true);
            const html = await decrypt(payload, password);
            if (
              !html.includes('Ribeiro Construções') ||
              !html.includes('id="quoteform"') ||
              !html.includes('id="strategyDialog"') ||
              html.startsWith('{')
            )
              throw Error('Conteúdo inesperado');
            await verify(payload, password, html);
            password = null;
          } else if (command === 'pack' || command === 'rotate') {
            if (command === 'pack' && p.hasPackage) throw Error('Use rotate para trocar a senha');
            const s = gitSource(p, input);
            const { report, content } = compile(p, s.read);
            console.log(text(report));
            if (!content) throw Error('Pendências impedem geração');
            password = newPassword();
            payload = encrypt(content, password);
            await verify(payload, password, content);
          } else if (command === 'prepare' && p.hasPackage) {
            verified(p);
            console.log('Pacote existente preservado');
            record(command, p.slug, 'preservado');
            continue;
          }
          const version = release(p, payload);
          if (p.current !== version) {
            p.previous = p.current;
            p.previousPackage = p.hasPackage;
            p.current = version;
            p.hasPackage = !!payload;
          }
          verified(p);
          if (password)
            process.stdout.write(
              'Guarde agora no cofre de senhas local. Exibição única.\n' + password + '\n',
            );
        }
        if (command === 'rollback')
          [p.hasPackage, p.previousPackage] = [p.previousPackage, p.hasPackage];
        if (text(prior) !== text(p) || command === 'register') save(data);
        record(command, p.slug, 'ok');
      } catch (error) {
        record(command, p.slug, 'falha');
        throw error;
      }
    }
  } finally {
    unlinkSync(lock);
  }
}
main().catch((e) => {
  // Never print crypto errors, input, diffs, secrets or process arguments.
  console.error(
    e.constructor === Error && !e.code
      ? e.message
      : 'Falha local. Confira arquivos, integridade, senha e bloqueio de execução.',
  );
  process.exitCode = 1;
});
