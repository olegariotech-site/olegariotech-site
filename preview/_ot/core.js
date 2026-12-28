'use strict';
const $ = (id) => document.getElementById(id),
  gate = $('gate'),
  viewer = $('viewer'),
  pass = $('password'),
  status = $('status'),
  submit = $('submit'),
  toggle = $('toggle');
const enc = new TextEncoder();
const MAGIC = enc.encode('OTPS1');
const rounds = 600000;
let pending = null;
function message(t, error = false) {
  status.textContent = t;
  status.classList.toggle('error', error);
}
async function load(signal) {
  const r = await fetch('./project.otenc', {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  });
  if (!r.ok || Number(r.headers.get('content-length')) > 48 * 1024 ** 2) throw Error('download');
  return new Uint8Array(await new Response(limited(r.body, 48)).arrayBuffer());
}
function limited(stream, mb) {
  let size = 0;
  return stream.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        size += chunk.byteLength;
        if (size > mb * 1024 ** 2) throw Error('size');
        controller.enqueue(chunk);
      },
    }),
  );
}
async function decrypt(buf, pwd) {
  if (buf.length < 49 || !MAGIC.every((v, i) => buf[i] === v)) throw Error('format');
  const header = buf.subarray(0, 33),
    salt = buf.subarray(5, 21),
    iv = buf.subarray(21, 33);
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pwd), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const compressed = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: header, tagLength: 128 },
    key,
    buf.subarray(33),
  );
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(limited(stream, 96)).text();
}
function resetVisibility() {
  pass.type = 'password';
  toggle.textContent = 'Mostrar';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.setAttribute('aria-label', 'Mostrar senha');
}
function lock(focus = false) {
  pending?.abort();
  pending = null;
  archive = null;
  const frame = $('frame');
  if (frame) {
    frame.remove();
    frame.removeAttribute('srcdoc');
  }
  $('contact').removeAttribute('href');
  viewer.hidden = true;
  gate.hidden = false;
  pass.value = '';
  submit.disabled = false;
  resetVisibility();
  message('');
  if (focus) $('title').scrollIntoView({ block: 'nearest' });
}
toggle.addEventListener('click', () => {
  const show = pass.type === 'password';
  pass.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Ocultar' : 'Mostrar';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
});
$('close').addEventListener('click', () => {
  lock(true);
  pass.focus({ preventScroll: true });
});
addEventListener('pagehide', () => lock());
addEventListener('pageshow', (e) => {
  if (e.persisted) lock();
});
$('unlock').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (pending || !viewer.hidden) return;
  if (
    !window.isSecureContext ||
    !globalThis.crypto?.subtle ||
    !globalThis.DecompressionStream ||
    !globalThis.TransformStream
  ) {
    pass.value = '';
    resetVisibility();
    message('Use Chrome, Edge ou Safari atualizado em uma conexão segura.', true);
    return;
  }
  const task = (pending = new AbortController());
  submit.disabled = true;
  let pwd = pass.value,
    html = '',
    payload;
  pass.value = '';
  resetVisibility();
  try {
    message('Preparando sua experiência…');
    if (document.activeElement === pass) pass.blur();
    submit.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    try {
      payload = await load(task.signal);
    } catch {
      if (!task.signal.aborted)
        message('Não foi possível carregar o projeto. Confira a conexão e tente novamente.', true);
      return;
    }
    if (task.signal.aborted) return;
    try {
      html = await decrypt(payload, pwd);
    } catch {
      if (!task.signal.aborted)
        message('Senha incorreta ou arquivo inválido. Confira a senha e tente novamente.', true);
      return;
    } finally {
      pwd = '';
      payload = null;
    }
    if (task.signal.aborted) return;
    try {
      const data = html.startsWith('{') ? JSON.parse(html) : null;
      const { project, revision } = document.body.dataset;
      if (data) {
        if (data.format !== 'OT-SITE-1' || data.slug !== project || data.commit !== revision)
          throw Error('project');
        archive = data;
      } else {
        if (project !== 'ribeiro-construcoes' || !html.includes('Ribeiro Construções'))
          throw Error('legacy');
        archive = { pages: { 'index.html': html }, assets: [] };
      }
      render('index.html');
    } catch {
      lock();
      message('Este pacote não corresponde à apresentação.', true);
      return;
    }
    $('contact').href = document.querySelector('.request').href;
    $('close').focus({ preventScroll: true });
    message('');
  } finally {
    pwd = '';
    html = '';
    payload = null;
    if (pending === task) {
      pending = null;
      submit.disabled = false;
    }
  }
});

let archive = null;
const debug =
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  new URLSearchParams(location.search).get('medidas') === '1';

// Runs inside the opaque sandbox. Only page identifiers and viewport measurements leave it.
function bridge(debug, anchor) {
  const go = (id) => {
    const target = id ? document.getElementById(id) : document.body;
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  document.addEventListener(
    'click',
    (event) => {
      const link = event.target.closest('a');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (link.dataset.otPage) {
        event.preventDefault();
        parent.postMessage({ page: link.dataset.otPage }, '*');
      } else if (href.startsWith('#')) {
        event.preventDefault();
        go(href.slice(1));
      }
    },
    true,
  );
  if (anchor) addEventListener('load', () => go(anchor));
  if (debug) {
    const measure = () =>
      parent.postMessage(
        {
          size: [
            innerWidth,
            innerHeight,
            document.documentElement.scrollWidth,
            visualViewport?.width,
            visualViewport?.height,
            visualViewport?.scale,
            devicePixelRatio,
            matchMedia('(max-width:600px)').matches,
            document.images.length,
          ],
        },
        '*',
      );
    addEventListener('load', measure);
    addEventListener('resize', measure);
  }
}

// Blob URLs must be created in the sandbox's own origin. Each binary is decoded once per document.
function inflate(source, assets) {
  const cache = new Map();
  const html = source.replace(/__OT_ASSET_(\d+)__/g, (_, id) => {
    if (!cache.has(id)) {
      const [type, encoded] = assets[id];
      const data = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(encoded)
        : Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      cache.set(id, URL.createObjectURL(new Blob([data], { type })));
    }
    return cache.get(id);
  });
  document.open();
  document.write(html);
  document.close();
}

function render(path) {
  const [key, anchor = ''] = path.split('#');
  if (!Object.hasOwn(archive.pages, key) || !/^[-\w]*$/.test(anchor)) throw Error('page');
  const source =
    archive.pages[key] +
    '<script>(' +
    bridge.toString() +
    ')(' +
    debug +
    ',' +
    JSON.stringify(anchor) +
    ')</script>';
  const frame = document.createElement('iframe');
  frame.id = 'frame';
  frame.title = 'Demonstração do projeto';
  frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  frame.referrerPolicy = 'no-referrer';
  frame.srcdoc = archive.assets.length
    ? '<!doctype html><script>(' +
      inflate.toString() +
      ')(' +
      JSON.stringify(source).replaceAll('<', '\\u003c') +
      ',' +
      JSON.stringify(archive.assets).replaceAll('<', '\\u003c') +
      ')</script>'
    : source;
  $('frame')?.remove();
  gate.hidden = true;
  viewer.hidden = false;
  viewer.append(frame);
}
addEventListener('message', (event) => {
  const frame = $('frame');
  if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
  const data = event.data;
  if (
    typeof data?.page === 'string' &&
    /^[-\w./]+(?:#[-\w]*)?$/.test(data.page) &&
    Object.hasOwn(archive.pages, data.page.split('#')[0])
  )
    render(data.page);
  if (debug && Array.isArray(data?.size)) {
    console.info(
      'OT dimensões',
      JSON.stringify({
        viewport: [
          innerWidth,
          innerHeight,
          visualViewport?.width,
          visualViewport?.height,
          visualViewport?.scale,
          devicePixelRatio,
        ],
        viewer: [viewer.clientWidth, viewer.clientHeight],
        bar: viewer.querySelector('header').offsetHeight,
        frame: [
          frame.clientWidth,
          frame.clientHeight,
          getComputedStyle(frame).width,
          getComputedStyle(frame).height,
        ],
        content: data.size.slice(0, 9).map(Number),
      }),
    );
  }
});
