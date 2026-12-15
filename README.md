# مخزوني · Makhzouni

**An autonomous AI agent that keeps a small shop's inventory healthy** — it clears dead stock, restocks smartly, keeps stock counts accurate, and does the marketing, always stopping at a human-approval gate before anything irreversible.

> Built for **RoboCraft 2.0.0 · Phase 2 (working prototype)** — **Track 04: Small & Medium Businesses**.

`Next.js 16` · `TypeScript` · `Vercel AI SDK` · `SQLite + Drizzle` · `OpenAI-compatible LLM (vision + tools)`

---

## What it does

| Capability | What the agent actually does |
|---|---|
| **Liquidate dead stock** | Finds stagnant SKUs, computes a discount that **never goes below cost**, writes the promo from the product's own image, gets approval, then **really** updates the price and **publishes** it. |
| **Source new products** | Searches the **live web** and **reads pages**, proposes concrete products **with real source links and photos**, and — after approval — **really adds them** to inventory. |
| **Operate the store** | Looks up items by **barcode**, records **real sales** (stock drops, item leaves the stale list), receives deliveries, and reports **low stock**. |
| **Market like a pro** | Writes enticing, expert-grade promo copy (no SKU/category clutter), attaches a real product image, and posts to **Bluesky** — respecting each platform's character limit. |
| **Offers always publish** | Every discount becomes a live offer: price change **and** a real post, with an agent-chosen validity (1–90 days). Prefer no discount? The agent can publish a **post-only** (no price change). |
| **Export to Excel** | Download the full catalog — prices, margin, stock, barcode and days-stagnant — as a real **.xlsx** file, ready for accounting / inventory tools. |
| **Smart restock** | Low-stock thresholds are **velocity-based**: average daily sales over 60 days × a 14-day lead time, floored per category (clothing 5 · electronics 3 · cosmetics 6) — not a flat number. Recomputed on every sale. |

Everything is **traceable** and **reversible only by the owner** — the agent can only create *pending* actions.

---

## Quick start

```bash
nvm use                 # Node 24 (see .nvmrc)
npm install
cp .env.example .env     # add your model key (or set it later in the Settings UI)
npm run migrate          # create/upgrade the SQLite schema (idempotent)
npm run seed             # 200 synthetic products (≈102 stagnant) + product images
npm run dev              # http://localhost:3000
```

Open **http://localhost:3000**. Production: `npm run build && npm run start`.

### Requirements
- **Node.js 20–24** (Node 25 breaks Next 16's native SWC → use Node 24).
- An **OpenAI-compatible model key** with **tool calling + image input**.
  Two presets ship in the app (switch in **Settings**): **TokenHarbor `deepseek-v4.1-flash:free`** (default)
  and **AMD GPU Cloud `DeepSeek-V4.1-Flash`** (spare), plus **Custom**.

---

## Try this first (the demo case)

**1 · Liquidate (the core loop).** In **الوكيل / Agent**, ask:
> «اعرض لي أكثر المنتجات ركوداً واقترح عرضاً للمنتج الأول.»

The agent finds stale items, reads one, writes copy from its image, and queues a **pending** discount.
Open **المنشورات / Posts** → a post preview (text + image + price). Press **اعتماد ونشر** → the DB price
changes and the promo is published (with the image) to Bluesky. *Nothing happens before you approve.*

**2 · Source new products.** Ask:
> «ابحث في الويب عن مجموعة إكسسوارات إلكترونيات رائجة واقترح منتجاً واحداً مع صورته.»

The agent searches the web, reads pages, finds a **real product photo**, and queues a **pending sourcing
card**. Open **الموافقات / Approvals** → review the item, keep the AI's image or **upload your own**, then
**إضافة للمخزون**.

**3 · Live stock via barcode (your phone as the scanner).** Open **الماسح / Scanner** on a phone whose
browser reaches the server over **HTTPS**, scan a product, then press **Sell** → stock drops and the item
leaves the stale list instantly. **الملصقات / Labels** prints scannable **Code128** labels to stick on real
products for the live demo.

---

## How it works

```
Next.js (App Router, TS)  ── Dashboard · Scanner · Inventory · Agent · Approvals · Posts · Labels · Settings
│
├─ /api/agent            → streams the agent loop (Vercel AI SDK v7), tool-by-tool
│      model: OpenAI-compatible (TokenHarbor / AMD) — vision + tool calling
│
├─ Agent tools (server/agent/tools.ts) — 21 real tools
│      Inventory  find_stagnant_products · list_inventory · get_product · find_by_barcode · low_stock_report · export_inventory
│      Sales      record_sale · receive_stock
│      Web        web_search · fetch_url · search_images · download_image
│      Marketing  generate_campaign (vision) · propose_discount · propose_discounts · propose_post
│      Sourcing   suggest_products · draft_product · draft_products · research_product · search_market
│
├─ /api/actions/[id]/approve → the ONLY path that performs real writes:
│      discount → updatePrice + publish  ·  sourcing → download image + insert real product
│
├─ SQLite + Drizzle      → products · stock_movements · actions(kind) · audit_log · settings · conversations
│
└─ Publish               → /published/<id> artifact (+ real Bluesky post, with image)
```

**Human-in-the-loop by design.** The agent can only create a **`pending` action** (a discount *or* a
sourcing proposal). Price changes, publishing, and adding products happen **only** in the approve endpoint.
A **cost-floor guard** is enforced in the tool *and* re-checked at approval, so a price can never be ≤ cost.

**Per-platform limits.** Posts are clamped to each channel's limit (Bluesky 300 graphemes, X 280,
Instagram 2200, …) at the word boundary — never truncated mid-sentence.

---

## Pages

| Route | Purpose |
|---|---|
| `/` | **Dashboard** — KPIs (frozen cash, stagnant, low stock, sales today), embedded agent chat, chart, activity |
| `/scan` | **Scanner** — phone-camera barcode → real Sell / Receive / Adjust + movement history |
| `/inventory` | **Inventory** — CRUD, image upload, grid⇄list, search/filter/sort, per-type photos, barcode |
| `/run` | **Agent** — the chat workspace with saved conversations and a live tool trace |
| `/approvals` | **Approvals** — sourcing proposals; review image/price, upload your own, add to inventory |
| `/posts` | **Posts** — pending post previews + published archive |
| `/labels` | **Labels** — printable Code128 barcode sheet (prints cleanly, no app chrome) |
| `/settings` | **Settings** — model provider, Bluesky, store profile, agent toolbox |

---

## Agent tools (real, not simulated)

- **Inventory** — `find_stagnant_products`, `list_inventory`, `get_product`, `find_by_barcode`, `low_stock_report`, `export_inventory`
- **Sales/stock** — `record_sale`, `receive_stock` *(real writes)*
- **Web "browser"** — `web_search` (general search), `fetch_url` (read any page), `search_images`, `download_image`
- **Marketing** — `generate_campaign` (vision copy), `propose_discount`, `propose_discounts` (batch), `propose_post` (no price change)
- **Sourcing** — `suggest_products`, `draft_product`, `draft_products`, `research_product`, `search_market`

**Pricing rule:** discount bands by stagnation age (10% ≥45d · 20% ≥76d · 30% ≥121d), then **clamp above cost**.

---

## Data source statement

- **Synthetic, team-generated** (`server/db/seed.ts`): 200 products across clothing / electronics /
  cosmetics with **real product photos** (`public/products/*.jpg`, Unsplash License) — **one image per
  product type** (laptop→laptop, keyboard→keyboard…). Merchant uploads go to `public/uploads/`.
- **Barcodes are synthetic** EAN-13-style codes; **stock movements** are a real ledger of every sale/receive/adjust.
- **Live sourcing** reads **public sources only** at request time — no login walls, no private data.
- **Zero PII.** No real API keys in the code; all secrets live in `.env` (git-ignored).

See [`docs/data-source.md`](docs/data-source.md).

---

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (webpack) on `:3000` |
| `npm run build` / `npm run start` | Production build / serve |
| `npm run seed` | Generate 200 synthetic products (+ images) |
| `npm run migrate` | Add/upgrade DB tables & columns in place (idempotent) |
| `npm run reset` | Clear movements/actions/audit and re-seed products |
| `npm run agent:check` | CLI: run the agent end-to-end (no UI) |
| `npm run approve:check` | CLI: approve the latest pending action (real write/publish) |

---

## Project layout

```
app/            pages + API routes
components/     UI (Sidebar, AgentChat, chat/*, ProductForm, CategoryChart, AgentToolsInfo, ui/*)
lib/            model client · i18n (AR/EN) · formatting
server/
  agent/        prompt, tools, streaming runner
  actions/      approve/reject execution (the only writer)
  db/           Drizzle schema, client, seed, queries
  domain/       pricing (cost floor) · catalog (subtype→image) · platforms (post limits)
  search/       keyless web toolkit (search, page reader, images) + news/wikipedia
  publish/      bluesky poster (text + image)
  barcode/      Code128 encoder (+ SVG)
scripts/        migrate · seed · reset · agent/approve checks · gen_media
public/products per-type product photos · public/uploads merchant uploads
```

---

## What we did **not** do (honesty)

- **No Instagram / Facebook / X** posting — Meta requires app review, X has no free tier, Telegram is
  blocked in the region. The connected channel is **Bluesky**; the app still serves a verifiable
  `/published/<id>` page. (WhatsApp/IG are on the roadmap.)
- **Not a full POS**: single-item sale by scan (no cart/checkout, customers, or suppliers yet) — these are
  intentionally out of scope for the prototype and listed as roadmap.
- **Single store, single user**; **no shell/code execution** exposed (security).

## Roadmap (post-competition)

Multi-item checkout & receipts · customers & loyalty · suppliers & purchase orders · returns · CSV
import/export · proactive notifications (low-stock/stagnation) · WhatsApp/Instagram adapters · multi-store & roles.

---

## Tech notes

- Scripts use **webpack** (`next dev --webpack`) because Next 16's Turbopack/native SWC is unstable on
  some Node builds; **Node 24** is recommended and enforced by `engines`.
- SQLite + uploads live on the server's disk → use a host with **persistent storage**; the phone-camera
  scanner requires **HTTPS**.
- The UI is **bilingual (Arabic RTL / English LTR)** with a language toggle.

## License

Released under the **MIT License** — see [LICENSE](LICENSE).
