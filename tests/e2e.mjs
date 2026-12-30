// Loads the unpacked extension into Playwright's Chromium and presses real keys.
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE);

const EXT = process.argv[2];
// Newest Chrome for Testing that Playwright downloaded, or PW_CHROME if set.
function findChrome() {
  if (process.env.PW_CHROME) return process.env.PW_CHROME;
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)) : [];
  return dirs.sort((a, b) => Number(a.slice(9)) - Number(b.slice(9)))
    .map((d) => path.join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'))
    .filter((p) => fs.existsSync(p)).pop();
}
const exe = findChrome();
const userDir = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'pst-profile-'));
const ctx = await chromium.launchPersistentContext(userDir, {
  executablePath: exe,
  headless: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--headless=new'],
  viewport: { width: 1200, height: 800 },
});
const results = [];
const log = (name, ok, detail) => { results.push({ name, ok, ...detail }); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- local test pages served through routing --------------------------------
const longText = Array.from({ length: 300 }, (_, i) => `<p>line ${i}</p>`).join('');
const pages = {
  'https://own-handler.test/': `<!doctype html><html style="scroll-behavior:smooth"><body>
    <select id="sel"><option>a</option><option>b</option><option>c</option></select>
    <textarea id="ta" rows="5">${Array.from({ length: 200 }, (_, i) => 'ta ' + i).join('\n')}</textarea>
    ${longText}
    <script>
      window.siteHandled = 0;
      window.addEventListener('keydown', e => { if (e.code === 'PageDown' || e.code === 'PageUp') { e.preventDefault(); window.siteHandled++; scrollBy(0, 50); } }, true);
    </script></body></html>`,
  'https://outer.test/': `<!doctype html><html><body>
    <iframe id="f" src="https://inner.test/" style="width:600px;height:200px;border:1px solid"></iframe>
    ${longText}</body></html>`,
  'https://inner.test/': `<!doctype html><html><body><button id="b">inside frame</button></body></html>`,
};
await ctx.route(/https:\/\/(own-handler|outer|inner)\.test\/.*/, (route) => {
  const url = route.request().url();
  route.fulfill({ status: 200, contentType: 'text/html', body: pages[url] || 'not found' });
});

const page = await ctx.newPage();

// 1. A site with its own Page Down handler and CSS smooth scrolling.
await page.goto('https://own-handler.test/');
await sleep(300);
await page.mouse.click(600, 600);
await page.keyboard.press('PageDown');
await sleep(400);
{
  const r = await page.evaluate(() => ({ top: scrollY, expect: Math.round(Math.min(document.scrollingElement.clientHeight, innerHeight) * 0.5), siteHandled: window.siteHandled }));
  log('own handler overridden, instant, 50%', r.top === r.expect && r.siteHandled === 0, r);
}
// select keeps its own behaviour
// The page has CSS scroll-behavior: smooth, so reset without animation.
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
await page.focus('#sel');
await page.keyboard.press('PageDown');
await sleep(200);
{
  const r = await page.evaluate(() => ({ top: scrollY, siteHandled: window.siteHandled }));
  log('select left alone', r.siteHandled === 1, r);
}
// textarea scrolls itself
await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); document.getElementById('ta').scrollTop = 0; });
await page.click('#ta');
await page.keyboard.press('PageDown');
await sleep(200);
{
  const r = await page.evaluate(() => { const t = document.getElementById('ta'); return { taTop: t.scrollTop, expect: Math.round(t.clientHeight * 0.5), pageTop: scrollY }; });
  log('textarea scrolls by 50% of its box', r.taTop === r.expect && r.pageTop === 0, r);
}

// 2. Cross-origin frame with nothing to scroll hands the key to the parent.
await page.goto('https://outer.test/');
await sleep(500);
await page.frameLocator('#f').locator('#b').click();
await page.keyboard.press('PageDown');
await sleep(400);
{
  const r = await page.evaluate(() => ({ top: scrollY, expect: Math.round(Math.min(document.scrollingElement.clientHeight, innerHeight) * 0.5) }));
  log('frame hands key to parent', r.top === r.expect, r);
}

// 3. Obsidian help: the article is an inner box.
await page.goto('https://obsidian.md/help/syntax', { waitUntil: 'networkidle' }).catch(() => {});
await sleep(1500);
await page.mouse.click(500, 500);
await page.keyboard.press('PageDown');
await page.keyboard.press('PageDown');
await sleep(400);
{
  const r = await page.evaluate(() => { const v = document.querySelector('.markdown-preview-view'); return v ? { top: v.scrollTop, expect: 2 * Math.round(v.clientHeight * 0.5) } : { missing: true }; });
  log('obsidian help inner box', r.top === r.expect, r);
}
await page.keyboard.press('PageUp');
await sleep(300);
{
  const r = await page.evaluate(() => { const v = document.querySelector('.markdown-preview-view'); return { top: v.scrollTop, expect: Math.round(v.clientHeight * 0.5) }; });
  log('obsidian help page up', r.top === r.expect, r);
}

// 4. Google Docs (public doc): key lands in a hidden frame; Docs has its own Page Down.
await page.goto('https://docs.google.com/document/d/14YBYKgk-uSfjfwpKFlp_omgUq5hwMVazy_M965s_1KA/edit', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.kix-appview-editor', { timeout: 30000 });
await sleep(4000);
await page.mouse.click(700, 500);
await sleep(500);
const hashBefore = await page.evaluate(() => { document.querySelector('.kix-appview-editor').scrollTop = 0; return location.hash; });
await page.keyboard.press('PageDown');
await sleep(600);
{
  const r = await page.evaluate(() => { const ed = document.querySelector('.kix-appview-editor'); return { top: ed.scrollTop, expect: Math.round(ed.clientHeight * 0.5), active: document.activeElement.className.slice(0, 40), hash: location.hash }; });
  log('google docs editor box', Math.abs(r.top - r.expect) <= 1, { ...r, hashBefore });
}
await page.keyboard.press('PageDown');
await page.keyboard.press('PageUp');
await sleep(600);
{
  const r = await page.evaluate(() => { const ed = document.querySelector('.kix-appview-editor'); return { top: ed.scrollTop, expect: Math.round(ed.clientHeight * 0.5) }; });
  log('google docs down+up', Math.abs(r.top - r.expect) <= 1, r);
}

// 5. Ordinary page scrolled by the window.
await page.goto('https://en.wikipedia.org/wiki/Page_Up_and_Page_Down_keys', { waitUntil: 'domcontentloaded' }).catch(() => {});
await sleep(1500);
await page.mouse.click(600, 400);
await page.evaluate(() => scrollTo(0, 0));
await page.keyboard.press('PageDown');
await sleep(400);
{
  const r = await page.evaluate(() => ({ top: Math.round(scrollY), expect: Math.round(Math.min(document.scrollingElement.clientHeight, innerHeight) * 0.5) }));
  log('wikipedia window scroll', Math.abs(r.top - r.expect) <= 1, r);
}

await ctx.close();
fs.rmSync(userDir, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
