import { chromium, firefox, webkit } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { projects, router, destination } from './site.mjs';
import { newPassword, encrypt } from './crypto.mjs';
import { demo } from './fixture.mjs';
const p = projects[1],
  pw = newPassword(),
  payload = encrypt(demo(p).content, pw);
const legacy = encrypt('<!doctype html><title>Ribeiro Construções</title><h1>Teste legado</h1>', pw);
const out = process.env.OT_EVIDENCE;
if (out) mkdirSync(out, { recursive: true });
const sizes = [
  [320, 568],
  [360, 800],
  [390, 844],
  [400, 850],
  [412, 915],
  [523, 850],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
];
const logo = '/assets/img/brand/olegario-tech-monograma-ot.webp';
const read = (path) => readFileSync(new URL('../..' + path, import.meta.url));
const tampered = Buffer.from(payload);
tampered[50] ^= 1;
for (const engine of process.argv.length > 2
  ? process.argv.slice(2)
  : ['chromium', 'firefox', 'webkit']) {
  const browser = await { chromium, firefox, webkit }[engine].launch();
  const rows = [];
  try {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: width < 600 ? 2 : 1,
        isMobile: engine !== 'firefox' && width < 600,
      });
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.name));
      let body = payload;
      await page.route(/^https?:/, (r) => {
        const u = new URL(r.request().url()),
          path = u.pathname;
        const project = projects.find((x) => x.legacy === u.origin + path);
        if (project) return r.fulfill({ contentType: 'text/html', body: router(project) });
        if (u.origin !== 'https://olegariotech.com.br') return r.abort();
        if (path.endsWith('/project.otenc'))
          return r.fulfill({ status: body ? 200 : 404, body: body || '' });
        if ([logo, '/preview/_ot/core.css', '/preview/_ot/core.js'].includes(path))
          return r.fulfill({ path: new URL('../..' + path, import.meta.url).pathname });
        if (projects.some((x) => destination(x) === u.origin + path))
          return r.fulfill({ contentType: 'text/html', body: read(path + 'index.html') });
        return r.fulfill({ status: 404 });
      });
      async function open(client) {
        await page.goto(
          client.legacy + '?utm_source=teste&next=https://example.org&password=bad#inicio',
          { waitUntil: 'commit' },
        );
        await page.waitForURL(destination(client) + '?utm_source=teste#inicio');
        await page.waitForSelector('summary');
        assert.equal(await page.locator('h1 span').textContent(), client.name);
        assert(
          (await page.locator('.request').getAttribute('href')).startsWith(
            'https://wa.me/5511912459144?text=',
          ),
        );
        assert(await page.locator('.brand img').evaluate((i) => i.naturalWidth > 0));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      const login = async (secret = pw) => {
        await page.fill('#password', secret);
        await page.click('#submit');
      };
      const close = async () => {
        await page.click('#close');
        assert.equal(await page.locator('iframe').count(), 0);
        assert.equal(await page.inputValue('#password'), '');
        assert(await page.isVisible('#gate'));
      };
      const snap = async (name) => {
        if (out)
          await page.screenshot({
            path: out + '/' + engine + '-' + width + '-' + name + '.png',
            scale: 'css',
          });
      };
      if (width === 400) {
        for (const client of projects) await open(client);
        await page.click('summary');
        await login();
        await page.getByText(/não corresponde/).waitFor();
      }
      await open(p);
      await snap('capa');
      await page.click('summary');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 400) {
        for (const [data, wrong, re] of [
          [null, false, /carregar/],
          [payload, true, /incorreta/],
          [tampered, false, /incorreta/],
        ]) {
          body = data;
          await login(wrong ? 'invalida' : pw);
          await page.locator('.status.error').filter({ hasText: re }).waitFor();
          assert.equal(await page.locator('iframe').count(), 0);
        }
        body = legacy;
        await login();
        await page.frameLocator('iframe').getByText('Teste legado').waitFor();
        await close();
        body = payload;
      }
      const started = Date.now();
      await login();
      const frame = page.frameLocator('#frame');
      await frame.locator('h1').waitFor();
      await frame.locator('img').evaluate((i) => i.decode());
      const elapsed = Date.now() - started;
      const layout = await page.evaluate(() => {
        const f = document.querySelector('iframe'),
          r = f.getBoundingClientRect();
        return {
          viewport: [innerWidth, innerHeight],
          visual: [visualViewport.width, visualViewport.height, visualViewport.scale],
          dpr: devicePixelRatio,
          frame: [r.x, r.y, r.width, r.height],
          bar: document.querySelector('.bar').offsetHeight,
          sandbox: f.sandbox.value,
        };
      });
      layout.isolated = await frame.locator('html').evaluate(() => self.origin === 'null');
      assert(layout.isolated && !layout.sandbox.includes('allow-same-origin'));
      assert.deepEqual(layout.frame, [0, layout.bar, width, height - layout.bar]);
      const inner = await frame
        .locator('html')
        .evaluate((el) => [innerWidth, innerHeight, el.scrollWidth]);
      assert.deepEqual(inner, [width, height - layout.bar, width]);
      await snap('amostra');
      await frame.locator('button').click();
      await frame.locator('dialog[open]').waitFor();
      await frame.locator('dialog').evaluate((e) => e.close());
      await frame.getByText('Ver mais').click();
      await frame.getByText('Voltar ao início').click();
      await frame.locator('h1').waitFor();
      await close();
      if (width === 400) {
        await login();
        await frame.locator('h1').waitFor();
        await close();
      }
      assert.deepEqual(errors, []);
      rows.push({ engine, width, height, elapsed, layout, inner });
      console.log(engine, width, 'PASS', elapsed);
      await page.close();
    }
  } finally {
    await browser.close();
    if (out) writeFileSync(out + '/' + engine + '.json', JSON.stringify(rows, null, 2));
  }
}
