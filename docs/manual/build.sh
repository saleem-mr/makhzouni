#!/usr/bin/env bash
# Build the Makhzouni technical documentation PDF from index.html.
# Requires google-chrome (or chromium) for the HTML→PDF step.
set -euo pipefail
cd "$(dirname "$0")"

# Vendor mermaid locally (used by index.html) if missing.
if [ ! -f mermaid.min.js ]; then
  echo "Downloading mermaid…"
  curl -fsSL "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js" -o mermaid.min.js
fi

CHROME="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
if [ -z "$CHROME" ]; then echo "Need google-chrome/chromium to render the PDF."; exit 1; fi

"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=30000 \
  --print-to-pdf=Makhzouni-Documentation.pdf "file://$PWD/index.html"

echo "Wrote Makhzouni-Documentation.pdf"
