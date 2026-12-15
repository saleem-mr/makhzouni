#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
CHROME="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
[ -z "$CHROME" ] && { echo "Need google-chrome/chromium."; exit 1; }
OUT="Makhzouni-Presentation-AR.pdf"
"$CHROME" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=12000 --run-all-compositor-stages-before-draw \
  --print-to-pdf="$OUT" "file://$PWD/presentation-ar.html" >/dev/null 2>&1
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1)) — pages: $(pdfinfo "$OUT" 2>/dev/null | awk '/^Pages:/{print $2}')"
