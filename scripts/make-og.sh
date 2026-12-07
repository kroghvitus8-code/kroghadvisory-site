#!/bin/sh
# Laver et delingsbillede (1200x630) med sidens Archivo-font.
# Brug fra repoets rod:
#   sh scripts/make-og.sh                                  -> og-image.png (forsiden)
#   sh scripts/make-og.sh ud.png "Titel" "Undertekst" "Etiket"
# Kræver python3 og Google Chrome/Chromium (sæt CHROME=... ved behov).
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="${1:-og-image.png}"
TMP="$(mktemp -d)"
shift 2>/dev/null || true
python3 scripts/og-template.py fonts/archivo.woff2 "$TMP/og.html" "$@"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --user-data-dir="$TMP/profile" --window-size=1200,630 --screenshot="$PWD/$OUT" "file://$TMP/og.html" 2>/dev/null
rm -rf "$TMP"
