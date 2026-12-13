// Per-platform character limits for social posts. The agent must write within these.
// Values are conservative grapheme counts (rounded down from each platform's published limit).

export const PLATFORM_LIMITS: Record<string, number> = {
  bluesky: 300,
  x: 280,
  twitter: 280,
  instagram: 2200,
  facebook: 63206,
  linkedin: 3000,
  discord: 2000,
  telegram: 4096,
  mastodon: 500,
  local: 5000,
};

export const DEFAULT_PLATFORM = "bluesky";

export function limitFor(platform?: string | null): number {
  const key = (platform || DEFAULT_PLATFORM).toLowerCase();
  return PLATFORM_LIMITS[key] ?? PLATFORM_LIMITS[DEFAULT_PLATFORM];
}

/** Split into user-perceived characters (graphemes) where supported. */
function graphemes(text: string): string[] {
  try {
    const seg = new (Intl as any).Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s: any) => s.segment as string);
  } catch {
    return Array.from(text);
  }
}

/**
 * Clamp text to `max` graphemes, cutting at the nearest word boundary and adding an ellipsis.
 * Guarantees the result never exceeds `max` graphemes.
 */
export function clampText(text: string | null | undefined, max: number): string {
  const t = (text || "").replace(/\r\n/g, "\n").trim();
  if (!t) return "";
  const segs = graphemes(t);
  if (segs.length <= max) return t;

  const budget = max - 1; // reserve one grapheme for the ellipsis
  let head = segs.slice(0, budget).join("");
  // Prefer cutting at the last whitespace (but keep most of the text).
  const lastBreak = Math.max(head.lastIndexOf(" "), head.lastIndexOf("\n"), head.lastIndexOf("،"));
  if (lastBreak > budget * 0.6) head = head.slice(0, lastBreak);
  return head.trimEnd() + "…";
}