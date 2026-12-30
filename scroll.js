// Page Scroll Tuner: Page Up / Page Down scroll a fixed share of the visible
// area on every site, overriding the site's own Page Up / Page Down handling.
//
// How it wins over the site:
// - Runs at document_start in every frame, so its window capture listener is
//   registered before any page script and fires first.
// - Calls preventDefault + stopImmediatePropagation, so neither the browser's
//   default scroll nor the site's handlers (e.g. Google Docs) run.
//
// How it finds what to scroll:
// - Walks up from the focused element, the last clicked element, then the
//   element at the centre of the view, and takes the first box that scrolls.
// - Falls back to the largest scrollable box, then the page itself.
// - A frame with nothing to scroll (e.g. Google Docs' hidden typing frame)
//   hands the key to its parent frame.
// - If nothing anywhere can scroll, the key is left alone.

(() => {
  if (window.__pageScrollTunerLoaded) return;
  window.__pageScrollTunerLoaded = true;

  const DEFAULTS = { customScrollEnabled: true, distancePercent: 50, smooth: false };
  const MESSAGE_TYPE = 'page-scroll-tuner:scroll';
  // Boxes (and frames) shorter than this are not worth scrolling: e.g. the
  // hidden 1px typing frame of Google Docs. The key goes to the parent instead.
  const MIN_VISIBLE_HEIGHT = 40;
  let settings = { ...DEFAULTS };

  chrome.storage.sync.get(DEFAULTS, (data) => { settings = data; });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [key, change] of Object.entries(changes)) settings[key] = change.newValue;
  });

  let lastClicked = null;
  window.addEventListener('pointerdown', (e) => { lastClicked = e.composedPath()[0] || e.target; }, true);

  // ---- finding the box to scroll -------------------------------------------

  const root = () => document.scrollingElement || document.documentElement;

  function parentAcrossShadow(el) {
    if (el.parentElement) return el.parentElement;
    const host = el.getRootNode && el.getRootNode().host;
    return host || null;
  }

  function isScrollableBox(el) {
    if (!(el instanceof Element)) return false;
    if (el === document.documentElement || el === document.body) return false; // the page itself is handled separately
    if (el.clientHeight < MIN_VISIBLE_HEIGHT || el.scrollHeight <= el.clientHeight + 1) return false;
    const overflowY = getComputedStyle(el).overflowY;
    return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
  }

  function pageScrolls() {
    if (innerHeight < MIN_VISIBLE_HEIGHT || innerWidth < MIN_VISIBLE_HEIGHT) return false;
    const r = root();
    if (r.scrollHeight <= r.clientHeight + 1) return false;
    const htmlY = getComputedStyle(document.documentElement).overflowY;
    const bodyY = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    return htmlY !== 'hidden' && htmlY !== 'clip' && !(bodyY === 'hidden' && htmlY === 'visible');
  }

  function canMove(el, direction) {
    const max = el.scrollHeight - el.clientHeight;
    return direction > 0 ? el.scrollTop < max - 1 : el.scrollTop > 1;
  }

  // First scrollable ancestor that can still move this way; else the first
  // scrollable ancestor at all (so the key is swallowed at the end of a box).
  function scrollableAncestor(start, direction) {
    let first = null;
    for (let el = start; el; el = parentAcrossShadow(el)) {
      if (el === document.documentElement || el === document.body) break;
      if (!isScrollableBox(el)) continue;
      if (canMove(el, direction)) return el;
      if (!first) first = el;
    }
    if (pageScrolls() && (canMove(root(), direction) || !first)) return root();
    return first;
  }

  function largestScrollableBox() {
    let best = null;
    let bestArea = 0;
    for (const el of document.querySelectorAll('*')) {
      if (!isScrollableBox(el)) continue;
      const r = el.getBoundingClientRect();
      const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (w * h > bestArea) { best = el; bestArea = w * h; }
    }
    return best;
  }

  function usable(el) {
    return el instanceof Element && el.isConnected && el !== document.body && el !== document.documentElement;
  }

  function findTarget(direction, startPoints) {
    if (innerHeight < MIN_VISIBLE_HEIGHT || innerWidth < MIN_VISIBLE_HEIGHT) return null; // a tiny or hidden frame
    for (const start of startPoints) {
      if (!usable(start)) continue;
      const found = scrollableAncestor(start, direction);
      if (found) return found;
    }
    if (pageScrolls()) return root();
    return largestScrollableBox();
  }

  function defaultStartPoints(extra = []) {
    let active = document.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) active = active.shadowRoot.activeElement;
    const center = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return [...extra, active, lastClicked, center];
  }

  // ---- scrolling -----------------------------------------------------------

  function scrollBox(el, direction) {
    const visible = el === root() ? Math.min(el.clientHeight, innerHeight) : el.clientHeight;
    const distance = Math.round(visible * (settings.distancePercent / 100)) * direction;
    // 'instant' also overrides a site's CSS scroll-behavior: smooth.
    el.scrollBy({ top: distance, behavior: settings.smooth ? 'smooth' : 'instant' });
  }

  function handOffToParent(direction) {
    if (window.parent === window) return false;
    window.parent.postMessage({ type: MESSAGE_TYPE, direction }, '*');
    return true;
  }

  function scrollFrom(direction, startPoints) {
    const target = findTarget(direction, startPoints);
    if (target) { scrollBox(target, direction); return true; }
    return handOffToParent(direction);
  }

  // ---- keys ----------------------------------------------------------------

  function skipFor(el) {
    // A <select> uses Page Up / Down to change its value.
    return el instanceof HTMLSelectElement;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'PageDown' && e.code !== 'PageUp') return;
    if (!settings.customScrollEnabled) return;
    if (e.defaultPrevented || e.isComposing) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (skipFor(e.composedPath()[0] || e.target)) return;

    const direction = e.code === 'PageUp' ? -1 : 1;
    if (!scrollFrom(direction, defaultStartPoints())) return; // nothing scrolls anywhere: leave the key alone

    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // A child frame with nothing to scroll asks this frame to scroll instead.
  window.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== MESSAGE_TYPE || !settings.customScrollEnabled) return;
    const direction = e.data.direction === -1 ? -1 : 1;
    const frameEl = [...document.querySelectorAll('iframe, frame')].find((f) => f.contentWindow === e.source);
    scrollFrom(direction, defaultStartPoints(frameEl ? [frameEl] : []));
  });
})();
