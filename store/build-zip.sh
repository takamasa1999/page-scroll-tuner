#!/bin/sh
# Builds the zip to upload to the Chrome Web Store: only the files the
# extension needs (no tests, README or store material).
# Output: dist/page-scroll-tuner-<version>.zip
set -eu
cd "$(dirname "$0")/.."
version=$(node -p 'require("./manifest.json").version')
out="dist/page-scroll-tuner-$version.zip"
mkdir -p dist
rm -f "$out"
zip -X -q "$out" manifest.json scroll.js popup.html popup.js \
  icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png \
  _locales/en/messages.json _locales/ja/messages.json
unzip -l "$out"
echo "$out"
