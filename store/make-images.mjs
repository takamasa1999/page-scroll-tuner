// Renders the Chrome Web Store screenshots (1280x800, en and ja) and the small
// promo tile (440x280) with Playwright's Chromium.
// The popup in the screenshots is the real popup.html, fed with the strings in
// _locales and stubbed chrome.storage values.
//
//   PW_CORE=<playwright-core path> node store/make-images.mjs
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'store/screenshots');
const ORIGIN = 'https://shots.test';

function findChrome() {
  if (process.env.PW_CHROME) return process.env.PW_CHROME;
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)) : [];
  return dirs.sort((a, b) => Number(a.slice(9)) - Number(b.slice(9)))
    .map((d) => path.join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'))
    .filter((p) => fs.existsSync(p)).pop();
}

const messages = Object.fromEntries(['en', 'ja'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, `_locales/${l}/messages.json`), 'utf8'))]));

// ---- words on the images ----------------------------------------------------
const T = {
  en: {
    s1: ['Choose how far Page Up / Page Down go', 'Any share of the view from 10% to 150%, with or without the animation.'],
    s2: ['Half a page keeps your place', 'The line you were reading stays on screen after Page Down.'],
    s2a: 'Usual Page Down (100%)', s2b: 'Page Scroll Tuner (50%)', before: 'Before', after: 'After Page Down',
    s3: ['Moves the box you are reading', 'Works on apps that scroll an inner panel, and inside frames.'],
    s3key: 'Page Down', s3note: 'Only this panel scrolls',
    url: 'example.com/guide/long-article', appUrl: 'app.example.com/notes',
    title: 'A field guide to reading long pages',
    para: 'Long pages are easier to read when each key press moves a predictable distance. With a full-page jump it is easy to lose the line you were on; a shorter step keeps part of what you just read in view, so your eyes can pick up where they left off.',
    nav: ['Inbox', 'Notes', 'Projects', 'Archive'], note: 'Meeting notes',
  },
  ja: {
    s1: ['Page Up / Page Down の幅を、好みの割合に', '見えている高さの 10〜150%。アニメーションのオン・オフも選べます。'],
    s2: ['半ページなら、読んでいた行を見失わない', 'Page Down のあとも、さっきまで読んでいた行が画面に残ります。'],
    s2a: 'ふつうの Page Down（100%）', s2b: 'Page Scroll Tuner（50%）', before: '押す前', after: 'Page Down のあと',
    s3: ['読んでいる箱を、そのまま動かす', '中の枠だけがスクロールするアプリや、埋め込みの中でも働きます。'],
    s3key: 'Page Down', s3note: 'この枠だけが動く',
    url: 'example.com/guide/long-article', appUrl: 'app.example.com/notes',
    title: '長いページを読むためのガイド',
    para: '長いページは、キーを押すたびに決まった幅だけ動くと読みやすくなります。1ページ分まるごと飛ぶと、読んでいた行を見失いがちです。少し短く動かせば、いま読んだところの一部が画面に残るので、目が続きをすぐに見つけられます。',
    nav: ['受信箱', 'メモ', 'プロジェクト', 'アーカイブ'], note: '打ち合わせのメモ',
  },
};

// ---- page pieces --------------------------------------------------------------
const CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1280px; height: 800px; overflow: hidden; }
  body { font-family: system-ui, -apple-system, "Hiragino Sans", sans-serif; color: #1f2328;
         background: linear-gradient(160deg, #eef2ff 0%, #f7f9fc 55%, #e8eefc 100%); }
  .head { position: absolute; top: 44px; left: 0; right: 0; text-align: center; }
  .head h1 { margin: 0; font-size: 40px; font-weight: 700; letter-spacing: -0.01em; }
  .head p { margin: 12px 0 0; font-size: 21px; color: #59616b; }
  .browser { position: absolute; left: 100px; top: 196px; width: 1080px; height: 640px; background: #fff;
             border-radius: 12px; box-shadow: 0 20px 50px rgba(30,50,110,.18), 0 2px 6px rgba(0,0,0,.08); overflow: hidden; }
  .bar { height: 48px; background: #f1f3f4; border-bottom: 1px solid #dfe1e5; display: flex; align-items: center; padding: 0 16px; gap: 14px; }
  .dots { display: flex; gap: 8px; } .dots i { width: 12px; height: 12px; border-radius: 50%; background: #d3d6da; display: block; }
  .addr { flex: 1; height: 30px; border-radius: 15px; background: #fff; border: 1px solid #dfe1e5; display: flex; align-items: center; padding: 0 14px; font-size: 14px; color: #5f6368; }
  .ext { width: 34px; height: 34px; border-radius: 8px; display: grid; place-items: center; }
  .ext.on { background: #dfe6fb; } .ext img { width: 20px; height: 20px; }
  .content { padding: 36px 56px; }
  .content h2 { margin: 0 0 18px; font-size: 30px; }
  .content p { margin: 0 0 16px; font-size: 17px; line-height: 1.75; color: #3c4148; max-width: 640px; }
  .popup { position: absolute; top: 52px; right: 12px; width: 300px; border: 0; border-radius: 8px; background: #fff;
           box-shadow: 0 10px 30px rgba(0,0,0,.22), 0 0 0 1px rgba(0,0,0,.06); }
`;

const browser = (t, url, inner, extOn = false) => `
  <div class="browser">
    <div class="bar"><div class="dots"><i></i><i></i><i></i></div><div class="addr">${url}</div>
      <div class="ext ${extOn ? 'on' : ''}"><img src="/ext/icons/icon32.png" alt=""></div></div>
    ${inner}
  </div>`;

const head = ([h, p]) => `<div class="head"><h1>${h}</h1><p>${p}</p></div>`;
const doc = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>${body}</body></html>`;

function shot1(l) {
  const t = T[l];
  const article = `<div class="content"><h2>${t.title}</h2>${[0, 1, 2, 3].map(() => `<p>${t.para}</p>`).join('')}</div>`;
  return doc(head(t.s1) + browser(t, t.url, article + `<iframe class="popup" src="/ext/popup.html?lang=${l}&distance=50&smooth=0"></iframe>`, true));
}

function shot2(l) {
  const t = T[l];
  // Mini screens: 12 lines are visible. The reader is on line 11.
  const screen = (label, from, mark) => {
    const rows = Array.from({ length: 12 }, (_, i) => from + i).map((n) => {
      const reading = n === 11;
      return `<div class="ln ${reading ? 'reading' : ''}"><span>${n}</span><b style="width:${55 + ((n * 37) % 40)}%"></b></div>`;
    }).join('');
    return `<div class="mini"><div class="cap">${label}</div><div class="scr">${rows}</div>${mark || ''}</div>`;
  };
  const extra = `
    .groups { position: absolute; top: 196px; left: 70px; right: 70px; display: flex; gap: 40px; }
    .group { flex: 1; background: #fff; border-radius: 14px; padding: 22px 26px 26px; box-shadow: 0 14px 40px rgba(30,50,110,.14); }
    .group h3 { margin: 0 0 16px; font-size: 22px; } .group.good h3 { color: #2443c9; }
    .pair { display: flex; gap: 22px; align-items: center; }
    .arrow { font-size: 30px; color: #9aa3ae; }
    .mini { flex: 1; } .cap { font-size: 15px; color: #59616b; margin-bottom: 8px; }
    .scr { border: 2px solid #c9ced6; border-radius: 10px; padding: 10px 12px; height: 452px; overflow: hidden; }
    .ln { display: flex; align-items: center; gap: 10px; height: 35.5px; }
    .ln span { width: 24px; font-size: 13px; color: #9aa3ae; text-align: right; font-variant-numeric: tabular-nums; }
    .ln b { height: 10px; border-radius: 5px; background: #d9dde3; display: block; }
    .ln.reading { background: #fff3c4; border-radius: 6px; margin: 0 -6px; padding: 0 6px; }
    .ln.reading b { background: #f0b400; }
    .group.good .scr.after { border-color: #2f5bea; }
  `;
  const body = head(t.s2) + `<div class="groups">
    <div class="group"><h3>${t.s2a}</h3><div class="pair">${screen(t.before, 1)}<div class="arrow">→</div>${screen(t.after, 13)}</div></div>
    <div class="group good"><h3>${t.s2b}</h3><div class="pair">${screen(t.before, 1)}<div class="arrow">→</div>${screen(t.after, 7).replace('class="scr"', 'class="scr after"')}</div></div>
  </div>`;
  return doc(body, extra);
}

function shot3(l) {
  const t = T[l];
  const extra = `
    .app { display: flex; height: 592px; }
    .side { width: 220px; background: #f6f7f9; border-right: 1px solid #e3e6ea; padding: 22px 16px; }
    .side div { padding: 10px 12px; border-radius: 8px; font-size: 16px; color: #3c4148; margin-bottom: 4px; }
    .side div.cur { background: #e3e9fd; color: #2443c9; font-weight: 600; }
    .pane { position: relative; flex: 1; margin: 22px; border: 2px solid #2f5bea; border-radius: 12px; overflow: hidden; }
    .pane .inner { padding: 22px 30px; }
    .pane h2 { margin: 0 0 14px; font-size: 26px; }
    .pane p { margin: 0 0 14px; font-size: 16px; line-height: 1.7; color: #3c4148; }
    .tag { position: absolute; right: 18px; top: 16px; background: #2f5bea; color: #fff; font-size: 15px; font-weight: 600; padding: 7px 12px; border-radius: 8px; }
    .key { position: absolute; right: 64px; bottom: 44px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .key kbd { font: 600 20px system-ui; background: #fff; border: 1px solid #c9ced6; border-bottom-width: 4px; border-radius: 10px; padding: 14px 20px; box-shadow: 0 6px 16px rgba(0,0,0,.12); }
    .key .down { font-size: 42px; color: #2f5bea; line-height: 1; }
    .bar2 { position: absolute; right: 4px; top: 70px; width: 6px; height: 120px; border-radius: 3px; background: #9db2f5; }
  `;
  const inner = `<div class="app">
    <div class="side">${t.nav.map((n, i) => `<div class="${i === 1 ? 'cur' : ''}">${n}</div>`).join('')}</div>
    <div class="pane"><div class="tag">${t.s3note}</div><div class="bar2"></div><div class="inner"><h2>${t.note}</h2>${[0, 1, 2].map(() => `<p>${t.para}</p>`).join('')}</div>
      <div class="key"><kbd>${t.s3key}</kbd><div class="down">↓</div></div></div>
  </div>`;
  return doc(head(t.s3) + browser(t, t.appUrl, inner), extra);
}

function promo() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; width: 440px; height: 280px; overflow: hidden; }
    body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
           background: linear-gradient(160deg, #eef2ff 0%, #f7f9fc 60%, #e3eafc 100%); font-family: system-ui, sans-serif; }
    img { width: 112px; height: 112px; filter: drop-shadow(0 10px 18px rgba(36,67,201,.28)); }
    div { font-size: 30px; font-weight: 700; color: #1f2328; letter-spacing: -0.01em; }
  </style></head><body><img src="/ext/store/assets/icon.svg" alt=""><div>Page Scroll Tuner</div></body></html>`;
}

// ---- stub for the popup: chrome.i18n and chrome.storage -----------------------
const stub = `(() => {
  if (!location.pathname.startsWith('/ext/popup.html')) return;
  const q = new URLSearchParams(location.search);
  const msgs = ${JSON.stringify(messages)}[q.get('lang') || 'en'];
  const store = { customScrollEnabled: true, distancePercent: Number(q.get('distance') || 50), smooth: q.get('smooth') === '1' };
  window.chrome = window.chrome || {};
  window.chrome.i18n = { getMessage: (k) => (msgs[k] || {}).message || '', getUILanguage: () => q.get('lang') || 'en' };
  window.chrome.storage = { sync: { get: (d, cb) => cb({ ...d, ...store }), set: () => {} } };
})();`;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const pages = {};
for (const l of ['en', 'ja']) {
  pages[`/${l}/1-settings.html`] = shot1(l);
  pages[`/${l}/2-half-page.html`] = shot2(l);
  pages[`/${l}/3-inner-box.html`] = shot3(l);
}
pages['/promo-440x280.html'] = promo();

const b = await chromium.launch({ executablePath: findChrome(), headless: true });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'light' });
await ctx.addInitScript(stub);
await ctx.route(`${ORIGIN}/**`, (route) => {
  const { pathname } = new URL(route.request().url());
  if (pages[pathname]) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: pages[pathname] });
  if (pathname.startsWith('/ext/')) {
    const file = path.join(ROOT, pathname.slice(5));
    if (file.startsWith(ROOT) && fs.existsSync(file)) return route.fulfill({ status: 200, contentType: types[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
  }
  return route.fulfill({ status: 404, body: 'not found' });
});

const page = await ctx.newPage();
for (const p of Object.keys(pages)) {
  const isPromo = p.startsWith('/promo');
  await page.setViewportSize(isPromo ? { width: 440, height: 280 } : { width: 1280, height: 800 });
  await page.goto(ORIGIN + p, { waitUntil: 'load' });
  // Size the popup frame to its content, like Chrome does.
  await page.evaluate(async () => {
    const f = document.querySelector('iframe.popup');
    if (!f) return;
    await new Promise((r) => (f.contentDocument && f.contentDocument.readyState === 'complete' ? r() : f.addEventListener('load', r, { once: true })));
    await new Promise((r) => setTimeout(r, 100));
    f.style.height = f.contentDocument.documentElement.scrollHeight + 'px';
  });
  await page.waitForTimeout(150);
  const out = path.join(OUT, p.replace(/\.html$/, '.png'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out });
  console.log('wrote', path.relative(ROOT, out));
}
await b.close();
