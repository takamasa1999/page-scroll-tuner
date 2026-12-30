#!/bin/sh
# Renders the extension icons from the SVG artwork.
# Needs rsvg-convert and ImageMagick (brew install librsvg imagemagick).
# The 128px icon is the 96px artwork plus 16px transparent padding per side,
# as the Chrome Web Store asks.
set -eu
cd "$(dirname "$0")/../.."
A=store/assets
mkdir -p icons
pad() { # $1 artwork size, $2 canvas size, $3 output
  rsvg-convert -w "$1" -h "$1" "$A/icon.svg" | magick - -background none -gravity center -extent "$2x$2" "PNG32:$3"
}
rsvg-convert -w 16 -h 16 "$A/icon-small.svg" -o icons/icon16.png
pad 30 32 icons/icon32.png
pad 44 48 icons/icon48.png
pad 96 128 icons/icon128.png
file icons/*.png
