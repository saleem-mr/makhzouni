# Technical Description — مخزوني (Inventory & Sourcing Agent)

**Team:** Ultimate Team · **Track 04 — Small & Medium Businesses** · RoboCraft 2.0.0 (Phase 2)

## 1. Problem & goal
Small retailers tie up cash in **dead / slow-moving stock** and lack the time/skill to run the promotions
that clear it — and to decide **what to buy next**. **مخزوني** is an autonomous agent with two jobs:
(A) **liquidate** stagnant products with a **safe** discount (never below cost), a promo generated from the
product image, then — after owner approval — **update the price and publish**; (B) **source** new products
by searching the **live web**, proposing items **with real source links**, and — after approval — **add
them to inventory**.

## 2. Architecture
- **App:** Next.js 16 (App Router, TypeScript), Tailwind CSS (RTL, Arabic). Screens: Dashboard, Inventory,
  **Sourced**, Agent Run, **Approvals** (the human gate), Published, Settings.
- **Agent loop:** Vercel AI SDK v7 `generateText` with tool calling, multi-step (`stepCountIs(10)`).
- **Model:** provider is **switchable in Settings** — default **AMD GPU Cloud `DeepSeek-V4.1-Flash`**
  (`developer.amd.com.cn/radeon/api/v1`) or **TokenHarbor `deepseek-v4.1-flash:free`**, plus any custom
  OpenAI-compatible endpoint. *Why:* all natively support **image input + tool calling**; the agent picks
  tools at run time regardless of the provider.
- **Liquidation tools:** `find_stagnant_products`, `get_product`, `generate_campaign` (vision), `propose_discount`.
- **Sourcing tools (real, keyless web):** `search_market` (Google News + Hacker News), `research_product`
  (Wikipedia), `suggest_products`, `draft_product`. `server/search/webSearch.ts` does live HTTP with per-source
  timeouts, fallbacks, caching, and an SSRF guard — **no hard-coded results**.
- **Data:** SQLite + Drizzle (`products`, `actions(kind: discount|sourcing)`, `audit_log`, `settings`).
- **Publishing:** a verifiable `/published/<id>` page is always created; an **optional real Bluesky** post
  (AT Protocol) is made when credentials are present.

```
Liquidate: goal ─► find_stagnant_products ─► get_product ─► generate_campaign (vision)
               ─► propose_discount ─► [pending discount] ──► approve ─► updatePrice + publish
Source:    goal ─► search_market / research_product ─► (reason) ─► draft_product
               ─► [pending sourcing] ──► approve ─► download image + insert real product
```

## 3. Agent autonomy & tools (what makes it an agent)
The model **receives a goal, decomposes it into steps itself**, and chooses tools at run time. It calls
**≥2 real external tools** (database read/write, vision model, live web search, publisher). The final
effect is **outside the chat**: a changed price + served offer page, or a product really added to inventory.

## 4. Human-in-the-loop (implemented, not described)
The agent **cannot** change a price, publish, or add a product. It can only insert a **`pending` action**
(kind = `discount` **or** `sourcing`). The **Approval Inbox** shows the matching card:
- *discount*: product, old→new price, discount, platform, post text;
- *sourcing*: name, category, price/cost, rationale, **source link**.

Both use **Approve / Reject**. Execution happens **only** in `POST /api/actions/[id]/approve`:
- discount → re-check **cost floor** (`newPrice > cost`) → write new price → `/published/<id>` artifact (+ optional Bluesky);
- sourcing → validate `selling ≥ cost` → download image (allowlist + type/size) → **insert real product**;
all steps logged to `audit_log`.

**Cost-floor guard** (anti-loss) is enforced in the tools *and* again at approval, so no path can price ≤ cost.

## 5. Data (safety)
**Synthetic, team-generated** (200 products + Unsplash per-type images). **Zero PII.** Live sourcing reads
only **public** sources (Google News, Hacker News, Wikipedia). No real keys in code; secrets come from `.env`
(or the DB set from the UI). See `docs/data-source.md`.

## 6. What we did NOT do (honesty)
- No Instagram/Facebook/X posting (Meta needs app review; X has no free tier; Telegram is blocked here).
  The real external effect in the demo is the **DB price change + the served offer page** (and optional Bluesky).
- No paid ads, no customer messaging, no autonomous spending — out of scope by design (agent boundaries).
- Inventory data is synthetic, not a live POS integration.

## 7. Cost
- **Very low** in the demo: DeepSeek-V4.1-Flash on AMD is ~**0.14 / 0.28 pts per 1M tokens** (in/out);
  TokenHarbor's `:free` tier is $0. Bluesky + SQLite are free.
- Typical run ≈ a few thousand tokens; ~200 runs/month stays in the **cents-to-~$1** range on AMD.

## 8. How to run (short)
`nvm use` → `npm install` → set `TOKENHARBOR_API_KEY` in `.env` → `npm run seed` → `npm run dev`.
Try the default goal, then approve the card in **Approvals**. (Full steps: project README.)
