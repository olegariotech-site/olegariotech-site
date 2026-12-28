import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { parse, serialize } from 'parse5';
import { gzipSync } from 'node:zlib';
import { hash, validate } from './site.mjs';

const types = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  gif: 'image/gif',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  vtt: 'text/vtt',
};
const MiB = 1024 ** 2;
export function gitSource(project, root) {
  const { repo, commit } = validate(project);
  function git(...args) {
    try {
      return execFileSync('git', ['-C', root, ...args], {
        maxBuffer: 101 * MiB,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch {
      throw Error('Git indisponível ou revisão ausente no clone');
    }
  }
  const origin = git('remote', 'get-url', 'origin')
    .toString()
    .trim()
    .replace(/\.git$/, '');
  if (!['https://github.com/' + repo, 'git@github.com:' + repo].includes(origin))
    throw Error('Origem divergente');
  const files = git('ls-tree', '-rzl', commit)
    .toString()
    .split('\0')
    .filter(Boolean)
    .map((line) => {
      const match = /^100(?:644|755) blob ([0-9a-f]+) +(\d+)\t(.+)$/.exec(line);
      if (!match) throw Error('Link, caminho inválido ou submódulo exige auditoria');
      const [, oid, size, path] = match;
      return { path, size: Number(size), oid };
    });
  const index = new Map(files.map((f) => [f.path, f]));
  return {
    files,
    read(path) {
      const f = index.get(path);
      if (!f || f.size >= 100 * MiB) throw Error('Recurso ausente ou excessivo: ' + path);
      const data = git('cat-file', 'blob', f.oid);
      if (data.subarray(0, 43).toString().startsWith('version https://git-lfs.github.com'))
        throw Error('Ponteiro LFS: ' + path);
      return data;
    },
  };
}

// Compile only the reachable, reviewed static graph. No application code runs under Node.
export function compile(p, read) {
  validate(p);
  const pages = {},
    assets = [],
    ids = new Map(),
    files = new Map(),
    external = new Set(),
    issues = new Set(),
    queue = new Set(['index.html']);
  const controls = { forms: 0, pictures: 0, videos: 0, scripts: 0 };
  const get = (path) => {
    if (!files.has(path)) files.set(path, read(path));
    return files.get(path);
  };
  const source = (path) => {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(get(path));
    if (
      /-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_|gh[pousr]_[a-zA-Z0-9]{30,}|AKIA[A-Z0-9]{16}/.test(
        text,
      )
    )
      throw Error('Possível credencial no material selecionado');
    if (text.includes('__OT_ASSET_')) throw Error('Marcador reservado');
    return text;
  };
  function local(raw, base) {
    const path = raw.split(/[?#]/)[0];
    if (!path || !/^[-.\w /]+$/.test(path) || path.startsWith('//'))
      throw Error('Caminho externo ou não suportado em ' + base);
    const target = posix.normalize(
      path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(base), path),
    );
    if (target.startsWith('../') || target === '..') throw Error('Caminho fora da raiz');
    if (target === './' || target === '.') return 'index.html';
    return target.endsWith('/') ? target + 'index.html' : target;
  }
  function asset(raw, base) {
    if (raw.startsWith('#') || /^data:(image|font)\//.test(raw)) return raw;
    const path = local(raw, base),
      mime = types[posix.extname(path).slice(1).toLowerCase()];
    if (!mime) throw Error('Tipo de recurso não suportado: ' + path);
    const bytes = get(path),
      id = hash(bytes);
    if (!ids.has(id)) {
      ids.set(id, assets.length);
      assets.push([mime, bytes.toString('base64')]);
    }
    return '__OT_ASSET_' + ids.get(id) + '__' + (raw.includes('#') ? '#' + raw.split('#')[1] : '');
  }
  function css(text, path) {
    if (/@import|<\/style|image-set\s*\(|\\(?:75|55)rl/i.test(text))
      throw Error('CSS requer revisão: ' + path);
    const output = text.replace(
      /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
      (_, q, raw) => 'url("' + asset(raw.trim(), path) + '")',
    );
    if (/url\s*\(/i.test(output.replace(/url\("(?:__OT_ASSET_\d+__|#|data:)[^"]*"\)/gi, '')))
      throw Error('URL CSS não resolvida');
    return output;
  }
  for (const path of queue) {
    const doc = parse(source(path), { scriptingEnabled: false });
    const deferred = [];
    function visit(n) {
      const tag = n.tagName;
      const attr = (name) => n.attrs?.find((a) => a.name === name);
      const val = (name) => attr(name)?.value || '';
      const set = (name, value) => {
        if (attr(name)) attr(name).value = value;
        else n.attrs.push({ name, value });
      };
      const inline = (tag, value) => {
        n.tagName = n.nodeName = tag;
        n.attrs = [];
        n.childNodes = [{ nodeName: '#text', value, parentNode: n }];
      };
      if (
        tag === 'iframe' &&
        p.slug === 'padrao-pneus' &&
        val('src').startsWith('https://www.google.com/maps?')
      ) {
        external.add(val('src'));
        issues.add('Mapa externo exige revisão de consentimento e sandbox');
        return true;
      }
      if (
        ['iframe', 'object', 'embed', 'base', 'template', 'frame'].includes(tag) ||
        val('http-equiv') ||
        attr('srcdoc') ||
        attr('action') ||
        attr('formaction') ||
        attr('integrity')
      )
        throw Error('Estrutura não suportada em ' + path + ': ' + tag);
      if (tag === 'form') controls.forms++;
      if (tag === 'picture') controls.pictures++;
      if (tag === 'video') controls.videos++;
      if (tag === 'link') {
        const href = val('href'),
          rel = val('rel');
        if (['preconnect', 'dns-prefetch', 'canonical'].includes(rel)) return false;
        if (rel === 'stylesheet') {
          if (/^https:\/\/fonts\.googleapis\.com\/css2\?/.test(href)) {
            external.add(href);
            if (!p.fonts) issues.add('Google Fonts exige autorização');
            return true;
          }
          const target = local(href, path),
            media = val('media');
          inline('style', css(source(target), target));
          if (media) set('media', media);
        } else if (['icon', 'apple-touch-icon', 'preload'].includes(rel)) set('href', asset(href, path));
        else throw Error('Link não suportado: ' + rel);
      } else if (tag === 'script') {
        controls.scripts++;
        if (val('type') === 'module' || attr('async'))
          throw Error('Script assíncrono ou módulo exige revisão');
        const src = val('src'),
          defer = attr('defer');
        let code = src ? source(local(src, path)) : n.childNodes.map((c) => c.value).join('');
        if (
          /<\/script|\b(?:fetch|import|Worker|WebSocket)\s*\(|XMLHttpRequest|serviceWorker|localStorage|sessionStorage|['"`][^'"`\n]*\.(?:webp|png|avif|jpe?g|mp4|woff2?)\b/i.test(
            code,
          ) &&
          val('type') !== 'application/ld+json'
        )
          throw Error('Dependência dinâmica em ' + (src || path));
        // Version suffixes on Blob URLs break the reviewed Padrão facade switch.
        if (p.slug === 'padrao-pneus')
          code = code.replace("dataset.facadeV2+'?v=ot-brand-1'", 'dataset.facadeV2');
        if (src) {
          inline('script', code);
          if (defer) {
            deferred.push(n);
            return false;
          }
        }
      } else if (tag === 'style') {
        inline('style', css(n.childNodes.map((c) => c.value).join(''), path));
      } else if (tag === 'a' && attr('href')) {
        const href = val('href');
        if (/^(https:\/\/|tel:|mailto:)/.test(href)) {
          set('target', '_blank');
          set('rel', 'noopener noreferrer');
        } else if (!href.startsWith('#')) {
          const target = local(href, path);
          if (/\.html?$/.test(target)) {
            queue.add(target);
            set('data-ot-page', target + (href.includes('#') ? '#' + href.split('#')[1] : ''));
            set('href', '#');
          } else set('href', asset(href, path));
        }
      } else if (attr('href') && !val('href').startsWith('#')) set('href', asset(val('href'), path));
      for (const a of n.attrs || []) {
        if (a.name === 'style') a.value = css(a.value, path);
        else if (
          [
            'src',
            'poster',
            'data-src',
            'data-image',
            'data-mobile-src',
            'data-desktop-src',
            'data-facade-v2',
          ].includes(a.name)
        )
          a.value = asset(a.value, path);
        else if (['srcset', 'data-srcset', 'imagesrcset'].includes(a.name))
          a.value = a.value
            .split(',')
            .map((part) => {
              const match = /^(\S+)(\s+(?:\d+w|[\d.]+x))?$/.exec(part.trim());
              if (!match) throw Error('srcset não suportado');
              return asset(match[1], path) + (match[2] || '');
            })
            .join(', ');
        else if (a.name.startsWith('data-') && /\.(webp|png|avif|jpe?g|mp4)\b/i.test(a.value))
          throw Error('Atributo dinâmico: ' + a.name);
      }
      if (n.childNodes) n.childNodes = n.childNodes.filter(visit);
      if (tag === 'body')
        for (const script of deferred) {
          script.parentNode = n;
          n.childNodes.push(script);
        }
      return true;
    }
    visit(doc);
    const policy =
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'" +
      (p.fonts ? ' https://fonts.googleapis.com' : '') +
      '; font-src blob: data:' +
      (p.fonts ? ' https://fonts.gstatic.com' : '') +
      "; img-src blob: data:; media-src blob: data:; base-uri 'none'; form-action 'none'";
    pages[path] = serialize(doc).replace(
      /<head[^>]*>/i,
      (head) =>
        head +
        '<meta http-equiv="Content-Security-Policy" content="' +
        policy +
        '"><meta name="referrer" content="no-referrer">',
    );
  }
  const content = JSON.stringify({ format: 'OT-SITE-1', slug: p.slug, commit: p.commit, pages, assets });
  const bytes = gzipSync(content).length + 49,
    plain = Buffer.byteLength(content);
  const estimatedMemory = bytes * 2 + plain * 4;
  if (bytes >= 100 * MiB) issues.add('Limite de arquivo GitHub');
  if (bytes > 48 * MiB || estimatedMemory > 256 * MiB)
    issues.add('Orçamento mobile excedido. Avaliar segmentação antes de empacotar');
  const report = {
    slug: p.slug,
    commit: p.commit,
    files: [...files.keys()],
    pages: [...queue],
    uniqueAssets: assets.length,
    external: [...external],
    controls,
    bytes,
    plain,
    estimatedMemory,
    issues: [...issues],
  };
  return { report, content: issues.size ? null : content };
}
