// Changes the settings through the real popup page, then checks the scroll.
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
const ctx = await chromium.launchPersistentContext(userDir, { executablePath: exe, headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--headless=new'], viewport: { width: 1200, height: 800 } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let extId;
// MV3 without a service worker: find the id from the extensions list page instead.
const p0 = await ctx.newPage();
await p0.goto('chrome://extensions');
extId = await p0.evaluate(async () => (await chrome.management.getAll()).find((x) => x.name === 'Page Scroll Tuner').id);
const popup = await ctx.newPage();
await popup.goto(`chrome-extension://${extId}/popup.html`);
await sleep(300);
await popup.evaluate(() => {
  const r = document.getElementById('distance'); r.value = '80'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change'));
  const s = document.getElementById('toggleSmooth'); s.checked = true; s.dispatchEvent(new Event('change'));
});
await sleep(300);
const shown = await popup.evaluate(() => document.getElementById('distanceValue').textContent);
const labels = await popup.evaluate(() => [...document.querySelectorAll('[data-i18n]')].map((el) => el.textContent.trim()));
console.log(labels.every(Boolean) ? 'PASS' : 'FAIL', 'popup text comes from _locales', JSON.stringify(labels.slice(0, 3)));

const page = await ctx.newPage();
await page.goto('https://en.wikipedia.org/wiki/Page_Up_and_Page_Down_keys', { waitUntil: 'domcontentloaded' });
await sleep(1500);
await page.mouse.click(600, 400);
await page.evaluate(() => scrollTo(0, 0));
await page.keyboard.press('PageDown');
await sleep(60);
const mid = await page.evaluate(() => Math.round(scrollY));
await sleep(1200);
const end = await page.evaluate(() => ({ top: Math.round(scrollY), expect: Math.round(Math.min(document.scrollingElement.clientHeight, innerHeight) * 0.8) }));
const ok = end.top === end.expect && mid > 0 && mid < end.expect;
console.log(ok ? 'PASS' : 'FAIL', 'popup 80% + smooth', JSON.stringify({ shown, mid, ...end }));

// turning the extension off gives the key back to the browser
await popup.evaluate(() => { const t = document.getElementById('toggleScroll'); t.checked = false; t.dispatchEvent(new Event('change')); });
await sleep(300);
await page.bringToFront();
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
await page.keyboard.press('PageDown');
await sleep(1200);
const off = await page.evaluate(() => Math.round(scrollY));
console.log(off > end.expect ? 'PASS' : 'FAIL', 'turned off: native page down', JSON.stringify({ off }));
await ctx.close();
fs.rmSync(userDir, { recursive: true, force: true });
