// Minimal Code128-B barcode encoder → SVG. No dependencies.
// Code128-B covers printable ASCII (digits, letters, symbols) — enough for our EAN-style codes.

const CODE128_PATTERNS: string[] = [
  "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
  "11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
  "11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
  "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
  "11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
  "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
  "10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
  "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
  "10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","1100011101011",
];
const START_B = 104;
const STOP = 106;

/** Encode a string into a Code128-B module string of 1s (bar) and 0s (space). */
export function code128Modules(data: string): string {
  const codes: number[] = [START_B];
  for (const ch of data) {
    const code = ch.charCodeAt(0);
    if (code < 32 || code > 126) continue;
    codes.push(code - 32);
  }
  let checksum = START_B;
  for (let i = 1; i < codes.length; i++) checksum += codes[i] * i;
  codes.push(checksum % 103);
  codes.push(STOP);
  return codes.map((c) => CODE128_PATTERNS[c] ?? "").join("");
}

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]!));
}

/** Render a Code128 barcode as an SVG string. */
export function code128Svg(data: string, opts: { height?: number; moduleWidth?: number; showText?: boolean } = {}): string {
  const height = opts.height ?? 60;
  const mw = opts.moduleWidth ?? 2;
  const showText = opts.showText ?? true;
  const modules = code128Modules(data);
  const width = modules.length * mw;
  const textH = showText ? 18 : 0;
  let x = 0;
  let bars = "";
  for (const bit of modules) {
    if (bit === "1") bars += `<rect x="${x}" y="0" width="${mw}" height="${height}" fill="#0b1526"/>`;
    x += mw;
  }
  const label = showText
    ? `<text x="${width / 2}" y="${height + 13}" text-anchor="middle" font-family="monospace" font-size="12" fill="#0b1526">${escapeXml(data)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + textH}" width="${width}" height="${height + textH}" role="img" aria-label="barcode ${escapeXml(data)}">${bars}${label}</svg>`;
}
