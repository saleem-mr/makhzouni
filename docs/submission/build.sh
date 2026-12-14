#!/usr/bin/env bash
# Build the 2-page submission technical description PDF from tech-description.html.
# Fully self-contained HTML + inline SVG (no external fonts/CDN/Mermaid).
# Requires google-chrome (or chromium) for the HTML->PDF step.
set -euo pipefail
cd "$(dirname "$0")"

CHROME="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
if [ -z "$CHROME" ]; then echo "Need google-chrome/chromium to render the PDF."; exit 1; fi

OUT="Makhzouni-Technical-Description.pdf"
"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=8000 \
  --print-to-pdf="$OUT" "file://$PWD/tech-description.html" >/dev/null 2>&1

echo "Wrote $OUT ($(du -h "$OUT" | cut -f1)) — pages: $(pdfinfo "$OUT" 2>/dev/null | awk '/^Pages:/{print $2}')"
