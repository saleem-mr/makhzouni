// General-purpose, keyless web toolkit for the agent: search the web, read pages, find images.
// No browser required. Sources: DuckDuckGo (lite), Openverse, Wikimedia Commons.

export type WebResult = { title: string; url: string; snippet: string; domain: string };
export type ImageResult = { title: string; imageUrl: string; thumbnailUrl: string; source: string; pageUrl: string };

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

const CACHE = new Map<string, { at: number; v: any }>();
const TTL = 10 * 60 * 1000;
function cacheGet<T>(k: string): T | undefined {
  const e = CACHE.get(k);
  return e && Date.now() - e.at < TTL ? (e.v as T) : undefined;
}
function cacheSet(k: string, v: unknown) {
  CACHE.set(k, { at: Date.now(), v });
}

async function fetchTimeout(url: string, ms = 9000, init: RequestInit = {}): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, {
      ...init,
      signal: ac.signal,
      headers: { "User-Agent": UA, ...(init.headers || {}) },
    });
  } finally {
    clearTimeout(t);
  }
}

function stripHtml(s: string): string {
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Decode a DuckDuckGo redirect link (…/l/?uddg=<encoded-real-url>) to its destination.
function decodeDdg(url: string): string {
  try {
    const m = url.match(/[?&]uddg=([^&]+)/);
    if (m) return decodeURIComponent(m[1]);
  } catch {}
  return url;
}

// Use r.jina.ai (free reader) to render a search page as clean Markdown.
// NOTE: Jina returns 403 if a browser User-Agent is sent — do NOT set one here.
async function readViaJina(target: string): Promise<string | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 18000);
  try {
    const res = await fetch(`https://r.jina.ai/${target}`, { signal: ac.signal, headers: { Accept: "text/plain" } });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseSearchMarkdown(md: string, limit: number): WebResult[] {
  const out: WebResult[] = [];
  const seen = new Set<string>();
  const re = /\[([^\]]{3,160})\]\((https?:\/\/[^\s)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) && out.length < limit) {
    let title = m[1].replace(/\*\*/g, "").trim();
    let url = m[2];
    if (/duckduckgo\.com\/l\/|bing\.com\/aclick|y\.js|ad_domain|ad_provider/i.test(url)) {
      url = decodeDdg(url);
    }
    if (/duckduckgo\.com|bing\.com\/(ck|aclick)|y\.js|ad_/i.test(url)) continue; // skip ads / internal
    if (!/^https?:\/\//i.test(url)) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ title, url, snippet: "", domain: domainOf(url) });
  }
  return out;
}

// ---- General web search ----------------------------------------------------
export async function webSearch(query: string, limit = 6): Promise<WebResult[]> {
  const key = `ws:${query}:${limit}`;
  const cached = cacheGet<WebResult[]>(key);
  if (cached) return cached;

  // Primary: DuckDuckGo HTML rendered via the Jina reader (clean Markdown), decoded links.
  let out = parseSearchMarkdown(
    (await readViaJina(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`)) || "",
    limit,
  );
  // Fallback: Bing rendered via Jina.
  if (out.length === 0) {
    out = parseSearchMarkdown((await readViaJina(`https://www.bing.com/search?q=${encodeURIComponent(query)}`)) || "", limit);
  }
  if (out.length) cacheSet(key, out);
  return out;
}

// ---- Read a page as text (SSRF-guarded) ------------------------------------
const PRIVATE_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|::1)/i;

export async function fetchUrl(rawUrl: string, maxChars = 3000): Promise<{ url: string; title: string; text: string } | null> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (PRIVATE_RE.test(u.hostname)) return null;
  // Primary: direct fetch.
  try {
    const res = await fetchTimeout(u.toString(), 10000);
    if (res.ok) {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("text/html") || ct.includes("text/plain") || ct.includes("application/json")) {
        const body = await res.text();
        const title = (body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
        const text = ct.includes("json") ? body.slice(0, maxChars) : stripHtml(body).slice(0, maxChars);
        if (text.trim().length > 40) return { url: u.toString(), title: stripHtml(title), text };
      }
    }
  } catch {
    /* fall through to reader */
  }
  // Fallback: Jina reader → clean markdown.
  const md = await readViaJina(u.toString());
  if (md) {
    const title = (md.match(/^Title:\s*(.+)$/m) || [])[1] || "";
    const clean = md.replace(/^(Title|URL Source|Published Time|Final URL|Markdown Content):.*$/gm, "").trim();
    return { url: u.toString(), title: title.trim(), text: clean.slice(0, maxChars) };
  }
  return null;
}

// ---- Image search (Openverse, open aggregator; Wikimedia fallback) ---------
export async function searchImages(query: string, limit = 6): Promise<ImageResult[]> {
  const key = `img:${query}:${limit}`;
  const cached = cacheGet<ImageResult[]>(key);
  if (cached) return cached;
  const out: ImageResult[] = [];

  try {
    const res = await fetchTimeout(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${limit}&license_type=all`, 9000, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const d: any = await res.json();
      for (const it of d?.results ?? []) {
        const imageUrl = it.url || it.thumbnail;
        if (!imageUrl) continue;
        out.push({
          title: (it.title || query).slice(0, 80),
          imageUrl,
          thumbnailUrl: it.thumbnail || imageUrl,
          source: it.source || it.provider || "Openverse",
          pageUrl: it.foreign_landing_url || it.url || "",
        });
        if (out.length >= limit) break;
      }
    }
  } catch {
    /* fall through */
  }

  if (out.length === 0) {
    try {
      const res = await fetchTimeout(
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${limit}&gsrnamespace=6&prop=imageinfo&iiprop=url&iiurlwidth=600&format=json`,
        9000,
      );
      if (res.ok) {
        const d: any = await res.json();
        const pages = d?.query?.pages ?? {};
        for (const p of Object.values<any>(pages)) {
          const ii = p.imageinfo?.[0];
          if (!ii?.url) continue;
          out.push({
            title: (p.title || query).replace(/^File:/, "").slice(0, 80),
            imageUrl: ii.url,
            thumbnailUrl: ii.thumburl || ii.url,
            source: "Wikimedia Commons",
            pageUrl: ii.descriptionurl || "",
          });
          if (out.length >= limit) break;
        }
      }
    } catch {
      /* ignore */
    }
  }

  if (out.length) cacheSet(key, out);
  return out;
}
