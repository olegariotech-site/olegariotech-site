import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { projects, states, cover, router, destination, validate } from './site.mjs';
import { encrypt, verify, newPassword } from './crypto.mjs';
import { compile } from './pack.mjs';
import { demo } from './fixture.mjs';
const p = projects[1];
test('OTPS1 e verificação independente de senha e adulteração', async () => {
  const { content, report } = demo(p);
  assert.equal(report.uniqueAssets, 1);
  assert.equal(report.pages.length, 2);
  const password = newPassword(),
    bytes = encrypt(content, password);
  assert.equal(password.length, 32);
  assert.notEqual(password, newPassword());
  assert.equal(bytes.length, report.bytes);
  assert.equal(bytes.subarray(0, 5).toString(), 'OTPS1');
  assert(!bytes.includes(password));
  assert(!bytes.includes('Amostra sintética'));
  await verify(bytes, password, content);
});
test('capas geradas e texto comercial', () => {
  for (const client of projects) {
    const page = cover(client);
    assert.equal(
      page,
      readFileSync(new URL('../../preview/' + client.slug + '/index.html', import.meta.url), 'utf8'),
    );
    assert(
      decodeURIComponent(page).includes(
        'digital ' + client.article + ' ' + client.name + ' e conversar',
      ),
    );
    assert(page.includes('https://wa.me/5511912459144?text='));
    assert(!/github_pat_|ghp_|<iframe|data:image|project\.otenc/i.test(page));
  }
  assert.equal(states.length, 9);
});
test('rotas históricas, parâmetros e fragmentos', () => {
  for (const client of projects) {
    const code = router(client).split('<script>')[1].split('</script>')[0];
    for (const [input, expected] of [
      ['?next=https://example.org&password=x#//example.org', ''],
      ['?utm_source=mail&token=1#contato', '?utm_source=mail#contato'],
      ['?utm_source=//bad&url=foo#javascript:alert', ''],
    ]) {
      let result;
      runInNewContext(code, {
        location: { href: client.legacy + input, replace: (s) => (result = s) },
        URL,
      });
      assert.equal(result, destination(client) + expected);
    }
  }
});
test('falha fechada para dependências ausentes, ativas ou externas', () => {
  for (const html of [
    '<img src="absent.png">',
    '<iframe></iframe>',
    '<script>fetch("x")</script>',
    '<img src="//example.org/x.png">',
    '<style>body{background:url(../../x.png)}</style>',
    '<form action="/api"></form>',
  ]) {
    assert.throws(() =>
      compile(p, (k) => {
        assert.equal(k, 'index.html');
        return Buffer.from(html);
      }),
    );
  }
  assert.equal(
    compile(p, () =>
      Buffer.from('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">'),
    ).content,
    null,
  );
  for (const slug of ['../', 'clayton-bertonha', 'ab/c', '__proto__'])
    assert.throws(() => validate({ ...p, slug }));
});
test('simulação limitada à lista de cinco, sem confirmação não grava', () => {
  const run = (...args) =>
    execFileSync(process.execPath, ['manager.mjs', ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
      cwd: new URL('.', import.meta.url),
      env: {
        ...process.env,
        CI: '1',
        OT_PRIVATE_HOME: new URL('./never-write', import.meta.url).pathname,
      },
    });
  assert.equal(run('prepare', 'all').match(/"remoteChanges": false/g).length, 5);
  assert.throws(() => run('prepare', 'all', '--apply'));
  assert.throws(() => run('prepare', 'clayton-bertonha'));
  assert.throws(() => run('pack', 'all'));
});

test('a entrega de senha não funciona sem terminal e não ecoa segredo na saída', async () => {
  const script =
    "import {handoff} from './handoff.mjs'; import {readFileSync} from 'node:fs'; await handoff(readFileSync(0,'utf8'))";
  const input = newPassword();
  assert.throws(
    () =>
      execFileSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: new URL('.', import.meta.url),
        input,
        stdio: 'pipe',
        env: { ...process.env, CI: '1' },
      }),
    (e) =>
      e.status === 1 &&
      !e.stdout.includes(input) &&
      !e.stderr.includes(input) &&
      e.stderr.includes('Terminal local'),
  );
});
