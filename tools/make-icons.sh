#!/usr/bin/env bash
# Renders assets/icons/icon.svg to the PNG app icons (512 and 180 px) with headless Edge.
# Usage: bash tools/make-icons.sh        (override the browser with BROWSER=/path/to/chrome)
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BROWSER="${BROWSER:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
winpath() { cygpath -m "$1" 2>/dev/null || echo "$1"; }
TMP="$(mktemp -d)"
for SIZE in 512 180; do
  printf '<!DOCTYPE html><html><body style="margin:0"><img src="file:///%s/assets/icons/icon.svg" width="%s" height="%s" style="display:block"></body></html>' \
    "$(winpath "$ROOT")" "$SIZE" "$SIZE" > "$TMP/icon.html"
  "$BROWSER" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$TMP/prof" \
    --window-size=$SIZE,$SIZE --screenshot="$(winpath "$ROOT")/assets/icons/icon-$SIZE.png" \
    "file:///$(winpath "$TMP")/icon.html" >/dev/null 2>&1
done
echo "wrote assets/icons/icon-512.png and icon-180.png"
