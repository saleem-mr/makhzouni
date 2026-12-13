# CONTEXT — RoboCraft SME Dead-Stock Agent

> **Living document (persist across sessions/compaction).**
> Last updated: 2026-12-04
> Purpose: This file holds the **why**, the **challenge rules**, and all **decisions**. If a chat is
> compacted or restarted, READ THIS FIRST to reload full context. Keep it updated as things change.
>
> Companion file: [`plan.md`](./plan.md) = the *how* (website + build plan).

---

## 0. TL;DR
We are **Ultimate Team**, finalists in **RoboCraft 2.0.0** (IEEE RAS Jadara, Jordan).
We build an **AI agent that liquidates a small retailer's dead/slow-moving stock**: it finds stagnant
items, proposes an optimized discount (never below cost), generates campaign content from the
product's images, **asks the merchant to approve**, then **actually updates the price and publishes
the promo** outside the chat. We are in **Phase 2 (build a working prototype)**.

- Model: **TokenHarbor → `deepseek-v4.1-flash:free`** (OpenAI-compatible, native image input + tool calling).
- Stack: **Next.js (TS) + Tailwind + shadcn/ui + assistant-ui + MCP server + SQLite/Drizzle**.
- Real publish channel: **Bluesky** (free, no app review) + a served `/published` storefront artifact.
- Deadline: **15 Dec 2026, 23:59 (Amman)**. Quick-check **16–17 Dec**. Demo day **3 Jan 2027**.

---

## 1. What is RoboCraft 2.0.0
A student competition by the **IEEE RAS Jadara Student Chapter**, part of the **Ibtikar Jadara** conference.
Teams pick **one of 5 tracks** and must build an **AI agent** (not a chatbot) that takes a **goal**,
plans its own steps, uses **real external tools**, performs a **real action outside the chat**, and has a
**human-approval point** before sensitive decisions.

**Tracks (pick one):** 01 Pharmacy & Medicine · 02 Green Economy & Energy · 03 Finance & Microfinance ·
**04 Small & Medium Businesses** ← **ours** · 05 Emergency & Crisis Management.

### Official links
- Home (AR): https://robocraft.ras-ju.com/ar
- Phase-2 guide (AR): https://robocraft.ras-ju.com/ar/guide
- Submit portal: https://robocraft.ras-ju.com/ar/submit
- Team status: https://robocraft.ras-ju.com/ar/status
- English mirror: https://robocraft.ras-ju.com/en  ·  Guide: https://robocraft.ras-ju.com/en/guide
- Terms: https://robocraft.ras-ju.com/ar/terms  ·  Privacy: https://robocraft.ras-ju.com/ar/privacy
- Instagram: https://www.instagram.com/robocraft2.0.0  ·  IEEE RAS Jadara: https://www.instagram.com/ieee_ras_ju
- Email: ieeerasjadara@gmail.com

---

## 2. Key dates (Amman time)
| Phase | Date |
|---|---|
| Phase 1 results announced | 1–2 Dec 2026 |
| Phase 2 build window | 1–15 Dec 2026 |
| **Phase 2 submission deadline** | **15 Dec 2026, 23:59** (no late submissions) |
| Material evaluation + quick-check sessions (top ~30 teams, 10 min each) | 16–17 Dec 2026 |
| **15 finalists announced** | 17 Dec 2026 |
| Live demo video + intro clip due | by 26 Dec 2026 |
| Conference / expo / live judging | 3 Jan 2027 |

---

## 3. The problem (the idea and why)
**Problem:** Small/medium retailers bleed cash from **dead & slow-moving stock**, and they lack the
**time/skill/budget** to run the marketing needed to clear it — so stock rots while margins erode.

**Evidence (Phase 1, official/primary sources — keep for the 2-page tech doc):**
- **38%** of an SMB's inventory is **excess stock**; **~80%** suffer overstock + poor forward planning — *Netstock, Inventory Management Benchmark (2024)*.
- Share of SMBs with **>10% dead stock doubled from 12% (2024) to 24% (2026)**; **1 in 4** in the "danger zone"; **77%** rely on manual promotions to clear it — *Netstock, Supply Chain Planning Benchmark (2026)*.
- **56%** of owners have **≤1 hour/day for marketing**; **52%** defer it; **73%** lack confidence — *Constant Contact / Ascend2 (2024)*; **74%** expect more marketing time in 2026 — *Constant Contact Q1 2026*.
- **24%** of MENA MSMEs cite **lack of digital skills** as the top barrier — *WTO MSME Research Note #5 (2023)*.
- Global overstock waste **$562B** — *IHL Group / Blue Yonder (2023)*.

**Why an agent (not another dashboard):** the bottleneck is **doing the work** (price + content + publish),
not seeing it. The agent removes the time/skill barrier while keeping the owner in control (approval gate).

**Our solution:** a multimodal agent that (1) finds stagnant SKUs, (2) computes a safe discount
(**never below cost**), (3) generates an on-brand promo from the product's own images, (4) **pauses for a
1-tap human approval**, then (5) **really** updates the price in the DB and **really** publishes the promo.

---

## 4. Phase 1 outcome
- We submitted the **Phase-1 proposal** (PDF) for **Track 04** and **qualified** to Phase 2.
- ⚠️ **Rule:** we must **not change the problem or the track** from Phase 1 without written approval.
  Tool/vendor choices may change; the *problem and track stay the same*.

---

## 5. Phase 2 — required deliverables ("6 components, all mandatory")
1. **Working prototype** — live run link, **or** a local run package with clear instructions.
2. **Code / workflow** — repo link (public, or private with judge access).
3. **README** — prerequisites, run steps, ready demo inputs, and the case the judge should try first.
4. **Technical description** — **≤2 pages**: architecture, tools, LLM + why, approval point, what we did/did not do, monthly cost.
5. **Data-source statement** — open official, **or synthetic**, **or** real with written consent after anonymization. **No real personal data.**
6. **Short video** — **≤10 min**, **real screen recording** of a full case, showing the **human-approval gate** clearly.

### What counts as "working" (4 conditions, must be *implemented*)
1. Receives a **goal** and **decomposes it into steps itself** at run time.
2. Makes **real calls to ≥2 external tools** (not simulated/hard-coded).
3. Performs a **real action whose effect is visible outside the chat and verifiable**.
4. **Stops at a human-approval point** before a sensitive/irreversible decision.

### Direct-exclusion reasons (must avoid)
- Missing any of the 6 components · late submission.
- **Non-working model, or fake tools returning fixed hard-coded results.**
- Real personal data, or **real API keys in the code**.
- **Plagiarism / reusing a ready-made project without substantial team development.**
- Changing the problem/track from Phase 1 without written approval.

---

## 6. Phase 2 scoring (100 pts)
| Weight | Criterion | Sub-items |
|---|---|---|
| **30** | Working & stability | runs by instructions w/o team (10) · complete path input→action (10) · stability across repeats + slight input change (6) · error handling (4) |
| **25** | Agent depth | self-decomposition (8) · ≥2 real external tools (7) · verifiable real action (6) · **HITL implemented, not described** (4) |
| **25** | Live quick-check | run chosen case (6) · handle a **new untried input** (10) · technical Q&A quality (6) · member participation (3) |
| **10** | Code/docs/data | code clarity (3) · README accuracy (3) · honest tech doc (2) · data safety + no real keys (2) |
| **10** | Impact | clarity & measurability (4) · fit to target user/realism (3) · real usability post-competition (3) |

> Quick-check detail: **5 min** team runs its case · **4 min** judge gives a **new input** · **4 min** technical Q&A.
> Non-invited teams are scored out of 75 and normalized. Final = average of judges.

---

## 7. Team
- **Ultimate Team** (Track 04).
- **Member 1 (tech lead):** agent architecture, MCP server, backend, and (given the teammate is a beginner) **frontend too**.
- **Member 2 (beginner, no design background):** synthetic data generation, manual testing/QA, README/screenshots, demo-video support. Must **understand and defend** their part.
- IEEE membership: one member (recorded at registration).

---

## 8. Locked technical decisions
| Topic | Decision | Notes |
|---|---|---|
| LLM | **TokenHarbor `deepseek-v4.1-flash:free`** | OpenAI-compatible `https://tokenharbor.ai/v1`; **image input + tool calls**; 1M ctx; free tier has rate limits |
| Vision | **Same model** (no separate vision API) | model reads images, answers text |
| Chat UI | **assistant-ui + Vercel AI SDK** (proposed) | built-in tool approval (Allow/Deny) |
| Tools | **Our own MCP server (TypeScript SDK)** | real tool calls; matches Phase-1 "unified MCP server" |
| DB | **SQLite / libSQL + Drizzle ORM** | zero-setup local; easy judge run |
| Publish channel | **Bluesky** (default, free, no review) + `/published` artifact | **X = paid (no free tier)**; **Telegram = blocked in Jordan**; **IG/FB = free but need Meta app review** (optional) |
| Design | **Option C — merchant-friendly (Shopify-admin feel)** | purpose-driven, not game-themed |
| Build approach | **Hybrid: ~40% templates + ~60% custom** | custom = agent/tools/HITL/domain (what's graded) |

---

## 9. Glossary
- **Dead stock / slow-moving:** inventory unsold for a long period (we use `> 45 days`).
- **HITL:** Human-in-the-loop — the agent pauses for human approval before a sensitive action.
- **MCP:** Model Context Protocol — standard way to expose tools to an agent.
- **Stagnant SKU:** a product not sold within the threshold window.
- **Cost floor:** hard rule that the new price must stay **above** cost (no selling at a loss).

---

## 10. Open questions
- [ ] Chat template final: `assistant-ui` vs OpenAI Agents SDK.
- [ ] How judges run locally without our personal key: their own free TokenHarbor key **and/or** an Ollama fallback.
- [ ] Repo visibility: public GitHub.
- [ ] Deploy: local package only **or** also a live link.
- [ ] Attempt Meta (FB/IG) app review in parallel, or skip and use Bluesky for the demo?

---

## 11. Changelog (append-only — keep this dynamic)
- **2026-12-04** — Created. Captured Phase-2 rules/scoring, locked model = TokenHarbor DeepSeek V4.1 Flash,
  design Option C, publish default = Bluesky, hybrid build approach. See `plan.md` for the build plan.
- **2026-12-04 (Day-0 spike)** — Verified `deepseek-v4.1-flash:free` on TokenHarbor:
  text ✅ · **tool calling ✅** (returns `tool_calls` with JSON args) · **vision ✅** (image URL + inline `data:` URL).
  - **Decision:** send product media to the model as **inline base64 `data:` URLs** (remote-URL fetching is flaky — a Wikimedia URL failed; picsum worked).
  - API base URL `https://tokenharbor.ai/v1`, OpenAI-compatible. Key stored ONLY in git-ignored `.env` (never in code).
- **2026-12-07 (Build milestone — prototype works end-to-end)** —
  - **Fixed Next 16 build blocker:** the native SWC binary `@next/swc-linux-x64-gnu` was truncated (4.5 MB vs 103.7 MB) →
    `SIGBUS`. Replaced from clean npm tarball; `require('@next/swc-linux-x64-gnu')` now loads. Pinned **Node 24** (`.nvmrc`, `engines >=20 <25`).
  - **Next 16 config:** scaffold had `cacheComponents: true` which forbids `export const dynamic`/`runtime` → set `cacheComponents: false` (request-time DB reads).
  - `next build --webpack` **succeeds**; `next start` serves all routes 200 (`/`, `/inventory`, `/run`, `/approvals`, `/published`, `/settings`, APIs).
  - **Full flow verified (CLI + HTTP):** agent → `pending` action → approve endpoint → **real DB price write** (e.g. SKU-0124 184.45 → 129.11) + `/published/<id>` artifact. **Cost-floor guard** demonstrated clamping to 107.92 (cost 107.91).
  - Constrained publish `platform` to `bluesky` (default) in prompt + tool.
  - Added `npm run reset`, `.nvmrc`, and docs: `README.md`, `docs/technical-description.md`, `docs/data-source.md`, `docs/video-script.md`.
  - Package.json pinned to exact installed versions; scripts use `--webpack`.
- **2026-12-07 (Major UI & functionality expansion per Saleem feedback)** —
  - **Dashboard-first:** `/` is now an agent-first dashboard with an **embedded chat panel** (`components/AgentChat.tsx`),
    KPI cards (links), a category stagnation **bar chart** (recharts), recent **activity feed** (from audit_log),
    and a "most stagnant" strip. `/run` reuses the same chat for free-form goals.
  - **Full product CRUD:** `createProduct/updateProduct/deleteProduct/adjustStock/listProducts/nextSku` in queries;
    `POST/PATCH/DELETE /api/products[/:id]`; **image upload** `/api/uploads` → `public/uploads/`.
    Inventory page rebuilt: **grid ⇄ list toggle (persisted)**, search, category filter, sort, stagnant-only, add/edit/delete modals.
  - **Editable Settings:** `/settings` now edits the model (key/Base URL/model id + **Test connection**),
    **Bluesky** credentials, store name/currency. New `server/config.ts` resolves **DB settings → env → default** so UI-saved keys apply per request; `lib/model.ts` + `bluesky.ts` use it.
  - **SVG icons everywhere:** removed all emojis; sidebar/nav/actions now use `lucide-react` line icons; mobile nav added.
  - **Real product images:** downloaded 18 real Unsplash photos → `public/products/*.jpg`; seed references them; removed old synthetic `public/media`.
  - **Agent errors surfaced:** quota/key failures now show a clear red bubble + "فتح الإعدادات" link (was silent).
  - Note: TokenHarbor `:free` allowance is exhausted until **2026-12-09 14:59 UTC**; paid variant needs balance.
    User can paste any OpenAI-compatible key (Groq/Gemini/Mistral) in Settings now. All non-agent features work without the model.
- **2026-12-07 (Rebrand → مخزوني + web-search sourcing + per-type images)** —
  - **Rebrand:** "Liquidity" → **مخزوني (Makhzouni)**, Warehouse logo, tagline "وكيل إدارة المخزون والتوريد". Updated metadata, sidebar, dashboard, README, docs.
  - **Web-search sourcing (new):** `server/search/webSearch.ts` — keyless live search (Google News RSS + Hacker News + Wikipedia), timeouts/fallback/cache/SSRF guard. New agent tools `search_market`, `research_product`, `suggest_products`, `draft_product` (5→9 tools).
  - **Sourcing approval:** `actions.kind` (`discount|sourcing`) + `payloadJson`; `scripts/migrate.ts` (idempotent). Approve branch: sourcing downloads image (allowlisted, type/size checked) and **inserts a real product**. Verified end-to-end (SRC → approve → SKU inserted with correct image).
  - **UI:** approvals render both card kinds; new **/sourced** page ("مقترحات التوريد") + sidebar link; dashboard has "اقتراح توريد" action; chat suggestions + tool labels updated.
  - **Per-type images:** `server/domain/catalog.ts` maps 18 subtypes → own Unsplash photo; seeded 18 subtypes (added لابتوب، ميكروفون; dropped webcam/powerbank). Verified 18 subtypes / 0 inconsistencies — fixes "keyboard shows headphones".
  - Deliberately NOT building a full storefront/login (keeps Track 04 problem unchanged; avoids "problem change" exclusion).
- **2026-12-07 (Provider switch: AMD MiMo default + TokenHarbor choice)** —
  - Default model switched to **AMD GPU Cloud `MiMo-V2.6-Flash`** (`https://developer.amd.com.cn/radeon/api/v1`). Verified live: text ✅, tool calling ✅, vision ✅; full agent run = 5 steps / 10 tool calls, 107s.
  - **Settings now has a provider dropdown** (AMD MiMo / TokenHarbor / Custom) that auto-fills Base URL + model; Custom exposes editable base/model. Per-provider API keys stored separately (amdApiKey / tokenharborApiKey2 / customApiKey) so switching keeps each key. `server/providers.ts` holds presets.
  - Config resolver: active preset → DB override → env → default. Test connection hits active provider `/models`.
  - Updated README / tech doc / video script / .env.example for dual provider. TokenHarbor kept as a selectable choice.
- **2026-12-07 (Agent chat: saved conversations + professional workspace)** —
  - New tables `conversations` + `messages` (ordered `seq`, `type`=user|step|tool|assistant). `scripts/migrate.ts` creates them idempotently.
  - `runAgent` now returns ordered `events` (step / tool / assistant) and accepts prior-turn history for multi-turn context.
  - `/api/agent` persists user msg + every event + final answer into the conversation (auto-creates thread, auto-titles from first msg).
  - New APIs: `/api/conversations` (GET list, POST create), `/api/conversations/[id]` (GET messages, DELETE).
  - New `ChatWorkspace`: threads sidebar (new/switch/delete), rich trace (tool chips with expandable JSON, step lines, assistant), no big header.
  - Page renamed **"تشغيل الوكيل" → "الوكيل"** (sidebar + run page). Dashboard compact chat now shares the same store (continues latest thread, "السجل" link, "محادثة جديدة"). Verified: create/switch/delete + persistence across reload (5–7 msg trace restored).
  - Provider stays AMD MiMo default with TokenHarbor selectable.
- **2026-12-07 (Fix: agent slow/unresponsive; switch model to DeepSeek-V4.1-Flash)** —
  - Root cause of "no response": MiMo-V2.6-Flash was slow/overloaded; multi-step reasoning runs exceeded the client/browser wait so the UI looked stuck (not a code bug).
  - Switched default AMD model to **DeepSeek-V4.1-Flash** (requestable API id; the `-1017` is only a catalog label). Verified live: ~1.6s simple reply, tool calling ✅, vision ✅ ("microphone"). Full sourcing run = 5 steps / 5 tools in ~70s.
  - Updated provider preset label ("AMD GPU Cloud · DeepSeek"), config defaults, .env, README/docs.
  - `maxDuration`=300; chat shows a live elapsed-seconds counter + "may take a minute" hint after 25s so slow runs read as alive, not dead.
- **2026-12-07 (Chat v2: live streaming + Markdown/LaTeX + modern design)** —
  - **Live streaming:** `runAgentStream` consumes `streamText().fullStream` (parts `start-step`, `text-delta`, `reasoning-delta`, `tool-call`, `tool-result`, `finish-step`, `error`). `/api/agent` streams **NDJSON** and persists events as they arrive. Client renders steps/tools **live** (not after completion). Verified: events arrive over ~12s, 2–8 tool chips.
  - **Markdown + LaTeX:** added `react-markdown` + `remark-gfm` (tables) + `remark-math` + `rehype-katex` + `rehype-highlight`; KaTeX CSS imported in globals.css. `components/chat/Markdown.tsx` with styled tables/lists/code/blockquotes/links. Verified a rendered `<table>`.
  - **No duplication:** intermediate step text → "reasoning" lines; only the final step text → single `assistant` Markdown bubble. (Earlier the same answer appeared as a small line AND the bubble.)
  - **Modern design:** gradient conversation pane, larger bubbles w/ shadow, tool chips with spinner→check + expandable JSON, clean composer with Stop button, elapsed-seconds counter.
  - Dashboard compact chat now also streams NDJSON.
- **2026-12-11 (Live Inventory: barcode scanning + sales/receiving loop)** —
  - **Schema:** `products.barcode` (synthetic EAN-13-style, unique) + `low_stock_threshold` (default 5); new `stock_movements` table (sale|receive|adjust|loss, signed qty, source scan|manual|agent). `scripts/migrate.ts` adds them idempotently + backfills barcodes.
  - **Core loop:** `recordSale/receiveStock/setStockQty` in queries → a real sale decrements stock, sets `lastSoldDate=today` (item leaves stagnant list), logs a movement. Verified: 6 → sale2 → receive5 → 9, lastSold → today.
  - **APIs:** `GET /api/scan/[code]`, `POST /api/sales`, `GET/POST /api/movements`, `GET /api/labels/[id]` (Code128 SVG).
  - **Scanner page `/scan`:** phone camera via BarcodeDetector (+ ZXing fallback), manual entry, virtual/laser-scanner input; Sell / Receive / Adjust actions + recent movements. Needs HTTPS (online server) or localhost.
  - **Labels page `/labels`:** printable Code128 barcode sheet (24 products) for scanning real printouts in the demo.
  - **Agent tools (13 total):** added `find_by_barcode`, `record_sale`, `receive_stock`, `low_stock_report` + a third "OPERATIONS" prompt branch (AR/EN).
  - **Dashboard:** new "Sales today" + "Low stock" KPIs and a low-stock restock strip; Inventory shows barcode + Scan shortcut.
  - **i18n:** EN/AR strings for scan/labels/movements/kpi/tools; sidebar adds Scanner + Labels nav.
  - Deployment note: SQLite + uploads live on server disk → requires a persistent host; camera needs HTTPS.
- **2026-12-13 (Agent toolbox: general web, images, Bluesky image posts, Posts page, Workspace)** —
  - Bluesky now posts **with images**: `postToBluesky` uploads the blob (uploadBlob) + embeds `app.bsky.embed.images`. Credentials set (ubcsz.bsky.social). Verified live: published URL + `withImage:true`.
  - **General web toolkit** (`server/search/web.ts`): `web_search` (DuckDuckGo via r.jina.ai reader, decoded links), `fetch_url` (direct + Jina fallback), `search_images` (Openverse→Wikimedia), `download_image` (saves to /uploads). Agent decides freely when/how to use them (no forced rules). Verified live run used web_search/fetch_url/search_images/download_image and produced a grounded sourcing action.
  - **Autonomy:** rewrote prompt as a toolbox (Inventory, Sales, Web, Marketing, Sourcing); agent decides if a post needs an image; light efficiency nudge only.
  - **Posts page** (`/posts`): social-style post preview (image + text + price) with Approve&publish / Reject. **Chat marker** (`buildPendingNotice`) links to Posts (discounts) or Approvals (sourcing).
  - **Workspace page** (`/workspace`): lists the agent's full toolbox by category (judge-facing).
  - Env: added BLSKY_* and the two TokenHarbor keys (TokenHarbor default, AMD spare).
- **2026-12-13 (Consolidation: fewer pages, image choice, expert copy, print fix)** —
  - **Merged duplicate pages:** `/sourced` → redirects to `/approvals` (approvals now shows sourcing proposals); `/published` list → redirects to `/posts` (posts has Pending/Published tabs); `/workspace` → redirects to `/settings` (agent tools list moved into Settings as an info section). Sidebar now: Dashboard, Scanner, Inventory, Agent, Approvals, Posts, Labels, Settings.
  - **Button label:** "وكيل جديد" → "محادثة جديدة" (one agent, many conversations).
  - **Sourcing image choice:** approvals card shows the product image + a "change image" uploader (PATCH /api/actions/[id] updates mediaPath+payload). `draft_product` now accepts `imageUrl` and downloads it immediately so the card shows a real photo; prompt instructs the agent to fetch a real photo via search_images before drafting.
  - **Expert copy:** `generate_campaign` rewritten as a retail copywriter — no SKU/category/price/internal details, only desire + urgency. Verified output has no "#124"/category.
  - **Print fix:** global `@media print` hides sidebar/nav/header and unlocks the fixed-height layout, so `/labels` prints only barcodes.
  - Verified: search_images→draft_product→approve adds product with real `/uploads` image; copy quality improved; all pages 200; print CSS present.
- **2026-12-13 (Post length: per-platform limits)** — Bluesky truncated posts at 300 by naive code-unit slice. Added `server/domain/platforms.ts` (per-platform grapheme limits: bluesky 300, x 280, instagram 2200, facebook…, telegram…, etc.) with a grapheme-aware `clampText` (word-boundary + ellipsis). `generate_campaign` now receives the platform limit, instructs the model to stay within it, and clamps output; `propose_discount`/`propose_discounts` clamp too; `postToBluesky` clamps to `limitFor('bluesky')`. Prompt tells the agent "bluesky max 300 chars". Verified: 121-grapheme post published fully; a 510-grapheme input clamps to 299 with "…".
