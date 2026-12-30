<div align="center">

<img src="store/assets/icon.svg" width="88" height="88" alt="">

# Page Scroll Tuner

**Page Down, without losing your place.**

[Get it from the Chrome Web Store](https://chromewebstore.google.com/detail/page-scroll-tuner/hnldijeejfiddglaidakhadihpcaalaj)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/hero-dark.svg">
  <img src="docs/hero-light.svg" width="840" alt="Two pages after one press of Page Down. On the left, the usual jump of almost a full screen: the highlighted line is gone. On the right, Page Scroll Tuner at 50%: the page moves half a screen and the highlighted line is still there.">
</picture>

</div>

In Chrome, Page Down jumps almost a full screen, and the line you were reading disappears.
This extension lets you choose how far Page Up and Page Down move.

## What you can do

- **Set the distance.** Pick anything from 10% to 150% of the visible height. The default is 50%.
- **Turn the animation on or off.** The default is off, so the page moves at once.
- **Use the same distance everywhere.** It also works on sites with their own Page Down, such as Google Docs.
- **Scroll the part you are reading.** That can be a side panel, a text box or an embedded page.

Click the toolbar icon to change the settings. Open tabs pick up the change right away.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/page-scroll-tuner/hnldijeejfiddglaidakhadihpcaalaj).

To run it from source instead:

1. Clone or download this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the repository folder.

Either way, reload the tabs that were already open.

## Where it doesn't work

- Chrome doesn't let extensions run on `chrome://` pages, in the Chrome Web Store or in its PDF viewer.
- Local files need one more step. Open the extension's details page and turn on **Allow access to file URLs**.
- The extension leaves drop-down lists alone. It also ignores the keys while you hold Shift, Ctrl, Alt or Cmd.
- In Google Docs, the view moves but the text cursor stays. When you type, the view goes back to the cursor.

## Privacy

Page Scroll Tuner collects nothing and makes no network requests.
All it saves is your three settings, in Chrome's own storage.

When you install it, Chrome warns that it can read and change your data on all sites. It needs that access to catch the keys on whatever page you are reading.
The [privacy policy](store/privacy-policy.md) has the details.

## Development

The extension is plain JavaScript with no build step.

- `scroll.js` runs on every page. It catches the keys and decides what to scroll.
- `popup.html` and `popup.js` are the settings.
- `_locales/` has the English and Japanese text.

After a change, click the reload button on `chrome://extensions`, then reload the tab you are testing.

The tests load the extension into Chromium and press real keys. Some of them open real sites, so you need to be online.

```bash
npm install --no-save playwright-core
npx playwright-core install chromium
export PW_CORE="$PWD/node_modules/playwright-core"
node tests/e2e.mjs "$PWD"
node tests/settings.mjs "$PWD"
```

The tests find Chromium by themselves on a Mac with Apple silicon. On other machines, set `PW_CHROME` to the path of the Chromium program.

## Contributing

Pull requests are welcome, and small ones are too. Fix a typo, tidy a sentence, or add your language to `_locales/`.

Is there a site where Page Down does the wrong thing? Please [open an issue](https://github.com/takamasa1999/page-scroll-tuner/issues). The address and what you expected to happen are enough to start.

If you have a bigger change in mind, open an issue first so we can talk it over.

## Thanks

The idea came from [ScrollHero](https://chromewebstore.google.com/detail/scrollhero/opfldlakdchejpgfnnobnfpakecpiken), which halves the Page Up and Page Down distance. Page Scroll Tuner is a rewrite that adds settings and works out which part of the page to scroll.

## License

[MIT](LICENSE)
