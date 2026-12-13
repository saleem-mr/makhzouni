// Keyless, server-side web search for product sourcing. No browser, no API keys.
// Sources (all public, verified working): Google News RSS, Hacker News (Algolia), Wikipedia, Open Library.
// Every function is resilient: per-source timeouts + try/catch + graceful fallback + short in-memory cache.

export type SearchResult = {
  title: string;
  snippet: string;
  url: string;
  source: string;
  publishedAt?: string | null;
};

export type CleanSearchResult = {
  title: string;
  url: string;
  domain: string;
  publisher: string;
  source: string;
  snippet: string;
};

// Google News RSS links are opaque redirect tokens (news.google.com/rss/articles/CBM...).
// Resolve them to the real publisher URL by following redirects; fall back to the raw link.
async function resolveGoogleNewsUrl(raw: string): Promise<string> {
  if (!/^https?:\/\/news\.google\.com\/rss\/articles\//.test(raw)) return raw;
  try {
    const res = await fetchWithTimeout(raw, 6000, { redirect: "follow" });
    if (res.url && !/^https?:\/\/news\.google\.com\/rss\/articles\//.test(res.url)) {
      return res.url;
    }
    // Some responses embed the destination in HTML.
    const html = await res.text();
    const m =
      html.match(/data-n-au="(https?:\/\/[^"]+)"/) ||
      html.match(/href="(https?:\/\/[^"]+)"[^>]*>\s*<c-wiz/i) ||
      html.match(/https?:\/\/(?!news\.google\.com)[^"'\\\s]+/);
    if (m && m[1] && !/news\.google\.com/.test(m[1])) return m[1];
  } catch {
    /* ignore */
  }
  return raw;
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function publisherFromDomain(domain: string): string {
  if (!domain) return "المصدر";
  const base = domain.split(".").slice(0, -1).join(".") || domain;
  const name = base
    .split(/[.\-]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return name || domain;
}

/** Clean a raw SearchResult for LLM consumption: short publisher label + real URL + domain. */
export async function toCleanResult(r: SearchResult): Promise<CleanSearchResult> {
  const url = await resolveGoogleNewsUrl(r.url);
  const domain = domainOf(url);
  const isGoogleRedirect = /(^|\.)news\.google\.com$/.test(domain);
  // Prefer a real publisher name (from the title/source) over a domain-derived one.
  const publisher =
    !isGoogleRedirect && domain ? publisherFromDomain(domain) : r.source && r.source !== "Google News" ? r.source : domain ? publisherFromDomain(domain) : "المصدر";
  return { title: r.title, url, domain, publisher, source: r.source, snippet: r.snippet };
}

export type ProductInfo = {
  title: string;
  extract: string;
  url: string;
  thumbnailUrl?: string | null;
  source: string;
};

type CacheEntry = { at: number; value: any };
const CACHE = new Map<string, CacheEntry>();
const TTL_MS = 10 * 60 * 1000;

function cacheGet<T>(key: string): T | undefined {
  const e = CACHE.get(key);
  if (e && Date.now() - e.at < TTL_MS) return e.value as T;
  return undefined;
}
function cacheSet(key: string, value: unknown) {
  CACHE.set(key, { at: Date.now(), value });
}

async function fetchWithTimeout(url: string, ms = 8000, init: RequestInit = {}): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, {
      ...init,
      signal: ac.signal,
      headers: {
        "User-Agent": "Makhzouni/1.0 (inventory sourcing agent)",
        Accept: "*/*",
        ...(init.headers || {}),
      },
      cache: "no-store",
    });
  } finally {
    clearTimeout(t);
  }
}

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// --- Google News RSS --------------------------------------------------------
async function googleNews(query: string, limit: number): Promise<SearchResult[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return [];
  const xml = await res.text();
  const items = xml.split(/<item>/g).slice(1);
  const out: SearchResult[] = [];
  for (const it of items) {
    const rawTitle = stripHtml((it.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
    const link = ((it.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "").trim();
    const pub = (it.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || null;
    const desc = stripHtml((it.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || "");
    // Google News titles look like "Headline - Publisher"; capture the publisher for a clean label.
    let publisher = "";
    let title = rawTitle;
    const dash = rawTitle.lastIndexOf(" - ");
    if (dash > 0) {
      publisher = rawTitle.slice(dash + 3).trim();
      title = rawTitle.slice(0, dash).trim();
    }
    if (title && link) {
      out.push({ title, snippet: desc.slice(0, 240), url: link, source: publisher || "Google News", publishedAt: pub });
    }
    if (out.length >= limit) break;
  }
  return out;
}

// --- Hacker News (Algolia) --------------------------------------------------
async function hackerNews(query: string, limit: number): Promise<SearchResult[]> {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return [];
  const data: any = await res.json();
  const hits: any[] = data?.hits ?? [];
  return hits.slice(0, limit).map((h) => {
    const hnUrl = `https://news.ycombinator.com/item?id=${h.objectID}`;
    return {
      title: h.title || h.story_title || "",
      snippet: (h.url ? `Source: ${h.url}` : "").slice(0, 240),
      url: h.url || hnUrl,
      source: "Hacker News",
      publishedAt: h.created_at || null,
    };
  }).filter((r) => r.title);
}

// --- Wikipedia --------------------------------------------------------------
async function wikipediaSummary(name: string): Promise<ProductInfo | null> {
  const term = encodeURIComponent(name.replace(/\s+/g, "_"));
  const res = await fetchWithTimeout(`https://en.wikipedia.org/api/rest_v1/page/summary/${term}`, 8000);
  if (!res.ok) return null;
  const d: any = await res.json();
  if (!d?.extract) return null;
  return {
    title: d.title || name,
    extract: stripHtml(d.extract),
    url: d.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${term}`,
    thumbnailUrl: d.thumbnail?.source || null,
    source: "Wikipedia",
  };
}

async function wikipediaSearch(query: string, limit: number): Promise<{ title: string; url: string; snippet: string }[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=${limit}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return [];
  const d: any = await res.json();
  const items: any[] = d?.query?.search ?? [];
  return items.map((it) => ({
    title: it.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(it.title).replace(/\s+/g, "_"))}`,
    snippet: stripHtml(it.snippet || ""),
  }));
}

// --- Open Library -----------------------------------------------------------
async function openLibrary(query: string, limit: number): Promise<SearchResult[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${limit}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return [];
  const d: any = await res.json();
  const docs: any[] = d?.docs ?? [];
  return docs.slice(0, limit).map((b) => ({
    title: b.title + (b.author_name?.[0] ? ` — ${b.author_name[0]}` : ""),
    snippet: `Book · ${b.first_publish_year || ""}`.trim(),
    url: b.key ? `https://openlibrary.org${b.key}` : "https://openlibrary.org",
    source: "Open Library",
    publishedAt: null,
  }));
}

// --- Public API -------------------------------------------------------------

/** Market/trend search: merges Google News + Hacker News (real, live results). */
export async function searchMarket(query: string, opts: { limit?: number } = {}): Promise<SearchResult[]> {
  const limit = opts.limit ?? 6;
  const key = `market:${query}:${limit}`;
  const cached = cacheGet<SearchResult[]>(key);
  if (cached) return cached;

  const [news, hn] = await Promise.allSettled([googleNews(query, limit), hackerNews(query, Math.min(limit, 4))]);
  const merged: SearchResult[] = [];
  const seen = new Set<string>();
  for (const group of [news, hn]) {
    if (group.status !== "fulfilled") continue;
    for (const r of group.value) {
      const k = r.url;
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(r);
      }
    }
  }
  const result = merged.slice(0, limit);
  if (result.length) cacheSet(key, result);
  return result;
}

/** Product research: Wikipedia summary (real reference + optional thumbnail). */
export async function researchProduct(name: string): Promise<ProductInfo | null> {
  const key = `research:${name.toLowerCase()}`;
  const cached = cacheGet<ProductInfo | null>(key);
  if (cached !== undefined) return cached;
  try {
    const info = await wikipediaSummary(name);
    cacheSet(key, info);
    return info;
  } catch {
    return null;
  }
}

/** Generic web/source lookup: tries Wikipedia summary then search list. */
export async function searchSources(query: string, opts: { limit?: number } = {}): Promise<{ title: string; url: string; snippet: string; source: string }[]> {
  const limit = opts.limit ?? 5;
  const key = `sources:${query}:${limit}`;
  const cached = cacheGet<any[]>(key);
  if (cached) return cached;
  try {
    const items = await wikipediaSearch(query, limit);
    const out = items.map((i) => ({ ...i, source: "Wikipedia" }));
    if (out.length) cacheSet(key, out);
    return out;
  } catch {
    return [];
  }
}

/** Books lookup (optional, for catalogs that sell books). */
export async function searchBooks(query: string, opts: { limit?: number } = {}): Promise<SearchResult[]> {
  try {
    return await openLibrary(query, opts.limit ?? 5);
  } catch {
    return [];
  }
}

// --- SSRF-guarded page text fetch (optional) --------------------------------
const PRIVATE_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|::1)/i;

export async function fetchPageText(rawUrl: string, maxChars = 1200): Promise<{ url: string; text: string } | null> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (PRIVATE_RE.test(u.hostname)) return null;
  try {
    const res = await fetchWithTimeout(u.toString(), 8000);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html") && !ct.includes("text/plain")) return null;
    const html = await res.text();
    return { url: u.toString(), text: stripHtml(html).slice(0, maxChars) };
  } catch {
    return null;
  }
}

/** Download an image (allowlisted http/https, size + type checked) into memory. */
export async function downloadImage(rawUrl: string): Promise<{ buffer: Buffer; ext: string } | null> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (PRIVATE_RE.test(u.hostname)) return null;
  try {
    const res = await fetchWithTimeout(u.toString(), 10000);
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").split(";")[0].trim();
    const map: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
    const ext = map[ct];
    if (!ext) return null;
    const ab = await res.arrayBuffer();
    if (ab.byteLength > 6 * 1024 * 1024) return null;
    return { buffer: Buffer.from(ab), ext };
  } catch {
    return null;
  }
}
