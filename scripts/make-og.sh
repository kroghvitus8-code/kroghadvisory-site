#!/bin/sh
# Genskaber og-image.png (1200x630) med sidens indlejrede Archivo-font.
# Kræver python3 og Google Chrome/Chromium. Kør fra repoets rod: sh scripts/make-og.sh
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
python3 scripts/og-template.py index.html "$TMP/og.html"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --user-data-dir="$TMP/profile" --window-size=1200,630 --screenshot="$PWD/og-image.png" "file://$TMP/og.html"
rm -rf "$TMP"
