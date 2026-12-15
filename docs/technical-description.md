# Technical Description — مخزوني (Inventory & Sourcing Agent)

**Team:** Ultimate Team · **Track 04 — Small & Medium Businesses** · RoboCraft 2.0.0 (Phase 2)
**Live:** https://makhzouni.mawqi3k.com · **Code:** https://github.com/saleem-mr/makhzouni

> The submission artifact is the two-page PDF: [`docs/submission/Makhzouni-Technical-Description.pdf`](submission/Makhzouni-Technical-Description.pdf)
> (built from [`docs/submission/tech-description.html`](submission/tech-description.html) with `docs/submission/build.sh`).
> This file is the working text version of the same content.

## 1. Problem & goal
Small and medium retailers bleed cash from **dead / slow-moving stock** and lack the time or skills to
run the promotions that clear it — or to decide **what to buy next**. **مخزوني** is an autonomous agent
that does the work: it receives a goal, plans its own steps, calls real tools and proposes a concrete
action. Nothing irreversible happens until the owner approves; after approval the agent **really**
updates the price, publishes the promo, or adds the product to inventory.

## 2. Architecture
- **App:** Next.js 16 (App Router, TypeScript) + Tailwind CSS, bilingual (Arabic RTL / English LTR).
  Eight screens: Dashboard, Scanner, Inventory, Agent, Approvals, Posts, Labels, Settings.
- **Agent loop:** Vercel AI SDK v7 `streamText` with tool calling, multi-step (`stepCountIs(20)`),
  streamed to the UI as NDJSON (steps, tool calls, answer).
- **Model:** OpenAI-compatible endpoint, **switchable in Settings** — default **TokenHarbor
  `deepseek-v4.1-flash:free`**, spare **AMD GPU Cloud `DeepSeek-V4.1-Flash`**, plus any custom endpoint.
  *Why:* native **tool calling + image input**, long context, streaming; the agent is model-agnostic.
  The system prompt defines a **toolbox**, not a fixed script — the model decides what to do and when.
- **21 real tools:**
  - Inventory: `find_stagnant_products`, `list_inventory`, `get_product`, `find_by_barcode`, `low_stock_report`, `export_inventory`
  - Sales / stock (real DB writes): `record_sale`, `receive_stock`
  - Web (keyless, "like a browser"): `web_search`, `fetch_url`, `search_images`, `download_image`
  - Marketing: `generate_campaign` (vision), `propose_discount`, `propose_discounts`, `propose_post` (no price change)
  - Sourcing: `suggest_products`, `research_product`, `search_market`, `draft_product`, `draft_products`
- **Data:** SQLite + Drizzle — `products`, `stock_movements`, `actions(kind: discount|sourcing)`,
- **Offers & posts:** a discount ALWAYS publishes on approval (price change + real offer/post) with an agent-chosen validity `durationDays` (1–90, default 14 → `validUntil`); `propose_post` publishes a post with **no price change**.
- **Restock (velocity-based):** a product is low-stock when `stockQty ≤ threshold`, where `threshold = max(categoryMin, ceil(avgDailySales × 14-day lead time))`, capped; `avgDailySales` comes from real sale movements over a rolling 60-day window, floored per category (ملابس 5 · إلكترونيات 3 · تجميل 6). Recomputed on every sale (`server/domain/restock.ts`).
  `audit_log`, `settings`, `conversations`, `messages`.
- **Publishing:** a verifiable `/published/<id>` offer page is always created; a **real Bluesky**
  post (AT Protocol, with image) is made when credentials are present.
- `server/search/web.ts` + `server/search/webSearch.ts` do live HTTP with per-source timeouts,
  fallbacks, caching and an SSRF guard — **no hard-coded results**.

```
Owner ─► Next.js app ─► /api/agent ─► Agent loop (streamText, ≤20 steps) ─► LLM (tools + vision)
                                                         │ 18 tools
                                                         ▼
                         SQLite/Drizzle  ◄──── Approve endpoint (ONLY writer) ────► Bluesky + /published/<id>
```

## 3. Agent autonomy & tools (what makes it an agent)
The model **receives a goal and decomposes it into steps at run time**, choosing tools itself. It calls
**≥2 real external tools** (database read/write, vision model, live web search/page reader/images,
publisher). The final effect is **outside the chat**: a changed price + served offer page, a product
really inserted, a post really published.

## 4. Human-in-the-loop (implemented, not described)
The agent **cannot** change a price, publish or add a product. It can only insert a **`pending` action**
(kind = `discount` **or** `sourcing`). **Approvals** / **Posts** show the matching card:
- *discount*: product, old→new price, discount, platform, post text, image;
- *sourcing*: name, category, price/cost, rationale, **source link**, image (uploadable).

Both have **Approve / Reject**. Execution happens **only** in `POST /api/actions/[id]/approve`:
- discount → re-check **cost floor** (`newPrice > cost`) → write new price → `/published/<id>` (+ optional Bluesky);
- sourcing → validate `selling ≥ cost` → download image (allowlist + type/size) → **insert real product**;
all steps logged to `audit_log`; a non-pending action is refused (409), so approval is idempotent.

**Cost-floor guard:** never price ≤ cost — enforced in the tool *and* re-checked at approval.
**Bands:** 10% ≥45 days, 20% ≥76, 30% ≥121. **Post length:** clamped per platform (Bluesky 300 graphemes, word boundary).

## 5. Data (safety)
**Synthetic, team-generated** (`server/db/seed.ts`): 200 products across 3 categories, 18 product types,
per-type **Unsplash** photos, synthetic EAN-13-style barcodes, a real `stock_movements` ledger.
**Zero PII.** Live sourcing reads **public** sources only. No real keys in code; secrets come from a
git-ignored `.env` (or the Settings UI). See [`docs/data-source.md`](data-source.md).

## 6. What we did NOT do (honesty)
- No Instagram/Facebook/X posting (Meta needs app review; X has no free tier; Telegram is blocked here).
  The connected channel is **Bluesky**; the app also serves a verifiable `/published/<id>` offer page.
- No paid ads, no customer messaging, no autonomous spending — out of scope by design.
- Not a full POS: single-item sale by scan (no cart, customers, suppliers, returns, CSV import yet).
- Single store, single user; no shell/code execution exposed.
- Inventory data is synthetic, not a live POS integration.

## 7. Cost
- **Default:** TokenHarbor `deepseek-v4.1-flash:free` — **$0** within the free tier (rate-limited).
- **Spare:** AMD `DeepSeek-V4.1-Flash` ≈ **$0.14 / $0.28 per 1M in/out tokens** → cents to ~$1 at ~200 runs/month.
- Bluesky, SQLite and self-hosted Next.js are free (SQLite + uploads need persistent disk; HTTPS for the phone camera).

## 8. How to run (short)
`nvm use` → `npm install` → set a model key in `.env` → `npm run migrate` → `npm run seed` →
`npm run build && npm start`. Full steps, demo cases and the first case to try are in the **README**.
