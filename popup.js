const DEFAULTS = { customScrollEnabled: true, distancePercent: 50, smooth: false };

document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = chrome.i18n.getMessage(el.dataset.i18n);
  }

  const enabled = document.getElementById('toggleScroll');
  const smooth = document.getElementById('toggleSmooth');
  const range = document.getElementById('distance');
  const value = document.getElementById('distanceValue');

  chrome.storage.sync.get(DEFAULTS, (d) => {
    enabled.checked = d.customScrollEnabled;
    smooth.checked = d.smooth;
    range.value = d.distancePercent;
    value.textContent = d.distancePercent + '%';
  });

  enabled.addEventListener('change', () => chrome.storage.sync.set({ customScrollEnabled: enabled.checked }));
  smooth.addEventListener('change', () => chrome.storage.sync.set({ smooth: smooth.checked }));
  range.addEventListener('input', () => { value.textContent = range.value + '%'; });
  range.addEventListener('change', () => chrome.storage.sync.set({ distancePercent: Number(range.value) }));
});
