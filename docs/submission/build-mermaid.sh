#!/usr/bin/env bash
# Build the Mermaid variant of the 2-page submission technical description.
# Uses a local mermaid.min.js (no CDN). Requires google-chrome for HTML->PDF.
set -euo pipefail
cd "$(dirname "$0")"
CHROME="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
[ -z "$CHROME" ] && { echo "Need google-chrome/chromium."; exit 1; }
[ -f mermaid.min.js ] || { echo "mermaid.min.js not found (copy from docs/manual)."; exit 1; }
OUT="Makhzouni-Technical-Description-Mermaid.pdf"
"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=15000 --run-all-compositor-stages-before-draw \
  --print-to-pdf="$OUT" "file://$PWD/tech-description-mermaid.html" >/dev/null 2>&1
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1)) — pages: $(pdfinfo "$OUT" 2>/dev/null | awk '/^Pages:/{print $2}')"
