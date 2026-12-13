# PLAN — RoboCraft SME Dead-Stock Agent (Website + Build)

> **Living document (dynamic).** Update it as we build; keep a Changelog at the bottom.
> Last updated: 2026-12-04
> Companion file: [`context.md`](./context.md) = the *why* + challenge rules/decisions.
> Deadline reminder: **Phase 2 submission 15 Dec 2026, 23:59 (Amman)**.

---

## 1. Product vision & design principle
A **web app for a small retailer** that clears dead stock automatically and safely.

- **Design for the purpose, not the competition's game theme.** The user is a non-technical shop owner.
- Feel: **trustworthy, calm, obvious.** One accent color, clear type, plain Arabic, RTL-native.
- The rubric rewards **fit to the target user** and **real usability** → merchant-friendly wins.
- Judges only see ~6 screens; make those excellent, keep the rest minimal.

**Chosen direction: Option C — "Merchant-Friendly" (Shopify-admin feel).**
- Light-first theme, dark sidebar, rounded cards, big obvious buttons, guided "do this next".
- Arabic (Cairo/Tajawal), full RTL.
- References for inspiration (not copied): Shopify Admin, Stripe Dashboard, Linear, Vercel dashboards.

---

## 2. Screens (the 6 that matter)
1. **Overview** — KPI cards: frozen cash, #stagnant SKUs, promos published, expected recovery. A "Start liquidation" CTA.
2. **Inventory** — table with filters (category, stagnant > N days, margin), row actions ("Plan a promo"). Shows cost/selling price safely.
3. **Agent Run** — chat with **live tool-call rendering**; shows the agent's plan, tool calls, and reasoning summary.
4. **Approval Inbox** — **the money screen**: pending action card = product + old→new price + chosen platform + post preview + **Approve / Edit / Reject**. Nothing executes before Approve.
5. **Published** — list of completed actions with **verifiable effects**: link to the real post + a served `/published/<id>` storefront page + the DB price change + audit log.
6. **Settings** — connect platforms (Bluesky app-password, optional FB/IG/Discord), model/key status, demo reset.

---

## 3. Build approach — template vs custom (hybrid)
**Ratio ≈ 40% template / 60% custom.** The custom part is what the judges score; the template part
cuts errors and time. Document this split in the README (transparency + "substantial development").

| Template / library (reuse) | Custom (our graded work) |
|---|---|
| Next.js (App Router, TS) + Tailwind | **Domain model + synthetic data generator** |
| shadcn/ui components + a shadcn admin shell (re-themed) | **MCP tools** (inventory, pricing w/ cost-floor, updatePrice, campaign.generate, campaign.publish) |
| **assistant-ui** + **Vercel AI SDK** (chat + tool approval) | **Agent orchestration** (plan→act→observe→re-plan, HITL gating, retries, idempotency) |
| TanStack Table | **Approval Inbox logic** (pending queue, approve/edit/reject, audit) |
| Recharts / Tremor (few charts) | **Merchant-friendly UX copy (Arabic/RTL), guided flow, demo scenario** |
| Drizzle ORM + SQLite/libSQL | **Publisher adapters** (Bluesky default, optional FB/IG/Discord) + `/published` |
| MCP TypeScript SDK | **README, 2-page tech doc, data-source statement, video script** |
| lucide-react, Cairo/Tajawal, Docker | — |

> ⚠️ Do **not** reuse a complete ready-made app (e.g. `projects/LiquidityApp` = unrelated e-commerce; also a plagiarism risk). Start from permissive-licensed components and build the domain ourselves.

---

## 4. Architecture (text diagram)
```
[ Next.js App (UI + API routes) ]
   ├─ Screens: Overview · Inventory · Agent Run · Approval Inbox · Published · Settings
   ├─ Chat UI: assistant-ui  ──(streaming + tool events)──►  Vercel AI SDK
   │                                                            │
   │                                        OpenAI-compatible baseURL → TokenHarbor
   │                                        model: deepseek-v4.1-flash:free  (vision + tools)
   │                                                            │
   │                                        Agent loop (plan→act→observe→re-plan)
   │                                                            │  tool calls (MCP)
   │                                                            ▼
   ├──────────────── OUR MCP SERVER (TypeScript SDK) ───────────────────────┐
   │   inventory.search / inventory.read                                     │
   │   pricing.compute            (age × qty discount bands + COST FLOOR)    │
   │   inventory.updatePrice      (writes SQLite — real)                     │
   │   campaign.generate          (vision → post text/media choice)          │
   │   campaign.publish           (Bluesky post + /published artifact)       │
   └───────────────────────────────────────────────────────────────────────┘
                 │                                        │
         SQLite (Drizzle)                          External publish:
         products, actions, audit_log              Bluesky (real, free)
                                                   optional: FB / IG / Discord
```

**Human-in-the-loop:** the agent **must not** call `inventory.updatePrice` or `campaign.publish`
directly. Instead it proposes an **Action** (`pending`) → UI Approval Inbox → on **Approve**, the
write/publish tools execute (server-side) → result recorded in `audit_log` + shown in **Published**.

---

## 5. Tech stack & packages (baseline)
- **App:** `next` (App Router) + `typescript` + `tailwindcss` + `shadcn/ui`
- **Chat/agent:** `@assistant-ui/react` + `ai` (Vercel AI SDK) + `@ai-sdk/openai` (OpenAI-compatible provider with custom `baseURL`)
- **Tools:** `@modelcontextprotocol/sdk`
- **DB:** `drizzle-orm` + `better-sqlite3` (or `@libsql/client`) + `drizzle-kit`
- **Tables:** `@tanstack/react-table`  ·  **Charts:** `recharts`
- **Icons/fonts:** `lucide-react`, Google Fonts Cairo/Tajawal
- **Run:** `Dockerfile` (node:20-alpine) + `docker-compose.yml` + `.env.example`

> Pin exact versions when scaffolding (record them in Changelog).

---

## 6. Data model (SQLite) + synthetic data
Tables (Drizzle):
- **products**: `id, name, category, cost_price, selling_price, stock_qty, last_sold_date, media_asset_path, created_at`
- **actions** (proposed/executed liquidations): `id, product_id, old_price, new_price, discount_pct, platform, post_text, status(pending|approved|rejected|published), created_at, decided_at`
- **audit_log**: `id, action_id, event, payload_json, created_at`
- **settings**: `key, value` (platform tokens stored in `.env`, not DB)

**Synthetic generator (our code):**
- 200 SKUs across 3 categories (clothing / electronics / cosmetics).
- Realistic price spread, some with `last_sold_date > 45 days` (stagnant), media files in `/public/media`.
- **Zero PII.** Deterministic seed option so the demo is reproducible.
- Provide a **"Try this first"** demo scenario in the README.

---

## 7. MCP tools (contracts to implement)
| Tool | Input | Returns | On failure |
|---|---|---|---|
| `inventory.search` | `{category?, stagnantDays?, limit?}` | list of SKUs (+stagnant flag) | return empty list + warning |
| `inventory.read` | `{productId}` | full product record + media path | typed error, no crash |
| `pricing.compute` | `{productId, discountBand}` | `{newPrice, discountPct, aboveCost:true}` | refuse if ≤ cost (guard) |
| `campaign.generate` | `{productId, tone?}` | `{postText, mediaChoice}` (uses vision) | fall back to text-only |
| `inventory.updatePrice` | `{productId, newPrice}` | updated row (real DB write) | retry once, then error |
| `campaign.publish` | `{actionId}` | `{channel, postUrl, artifactUrl}` | alternate channel / log failure |

**Pricing (basis):** discount band from `age × quantity`; **hard rule: newPrice > cost_price** (guard everywhere).

---

## 8. Agent loop & HITL flow
1. **Goal in:** e.g. *"Clear my dead stock this week without losing money."*
2. **Plan (self):** the agent decides steps (search → prioritize → price → generate → propose).
3. **Act:** calls MCP tools; renders calls in the chat.
4. **Propose:** creates a **pending Action** (never writes/publishes directly).
5. **Approve (human):** Approval Inbox → Approve / Edit / Reject.
6. **Execute (real):** `updatePrice` + `publish` run; results appear in **Published** + audit log.
7. **Observe → Re-plan:** on tool error (bad key, API down, missing media) it retries/falls back.

**System prompt (draft intent):** "You are a retail liquidation agent. Find stagnant inventory, propose
the smallest discount that clears it, never price below cost, always request human approval before
any DB write or publish, and verify the result."

---

## 9. Publisher adapters
- **Default (guaranteed):** **Bluesky** — app password → `com.atproto.server.createSession` →
  `com.atproto.repo.createRecord` (`app.bsky.feed.post`). Free, no app review, verifiable URL.
- **Also:** write a real `/published/<id>` storefront artifact (always works, no secrets).
- **Optional:** Facebook Page / Instagram (Meta Graph) if app review completes; **Discord webhook** as backup.
- **Excluded:** **X/Twitter** (no free tier), **Telegram** (blocked in Jordan).

---

## 10. Config & secrets
- `.env` (never committed): `TOKENHARBOR_API_KEY`, `BLSKY_HANDLE`, `BLSKY_APP_PASSWORD`, optional `FB_*`/`IG_*`/`DISCORD_WEBHOOK`.
- `.env.example` committed (placeholders only). `.gitignore` must exclude `.env`, `*.db`, `node_modules`.
- **Rule reminder:** no real keys in code (exclusion).

---

## 11. Run & packaging
- **Local:** `npm install && npm run seed && npm run dev` (SQLite auto-created).
- **Docker:** `docker compose up` (app + seeded DB). Test on a **clean machine** before submitting.
- README must state the **first case to try** and expected result.

---

## 12. Repo structure (target) dynamic (you can edit or change)
```
robocraft-sme-agent/
├─ app/                      # Next.js routes + screens
│   ├─ (dashboard)/overview | inventory | run | approvals | published | settings
│   └─ api/                  # stream (agent), actions, publish
├─ components/               # UI (shadcn + custom), chat (assistant-ui), tables
├─ server/
│   ├─ agent/                # prompt, loop, tool-calling wiring, HITL
│   ├─ mcp/                  # MCP server + tool implementations
│   ├─ db/                   # drizzle schema, client, seed
│   └─ publish/              # bluesky adapter, /published artifact, optional adapters
├─ public/media/             # product images (synthetic)
├─ docs/                     # technical-description.md (≤2p), data-source.md, video-script.md
├─ context.md  plan.md  README.md  Dockerfile  docker-compose.yml  .env.example
```

---

## 13. Delivery timeline (working back from 15 Dec)
- **Day 0 (now):** TokenHarbor spike (image input + tool call). Scaffold repo. Lock design tokens.
- **Day 1–2:** SQLite schema + synthetic seed (200 SKUs) + media; app shell + Overview/Inventory.
- **Day 3–4:** MCP server + `inventory.*` + `pricing.compute` (cost-floor).
- **Day 5–6:** Agent loop + chat (assistant-ui) + Run screen.
- **Day 7–8:** Approval Inbox + `updatePrice` + `publish` (Bluesky + `/published`) + Published screen.
- **Day 9:** Robustness (new untried input, missing media, API failure), repeat-run stability, idempotency.
- **Day 10:** README + 2-page tech doc + data-source statement + Docker; clean-machine dry run.
- **Day 11:** Record ≤10-min video (end-to-end + approval gate), final checks, **submit**.

---

## 14. Deliverables checklist (map to the 6 components)
- [ ] ① Working prototype (live link or local package)  → Docker + README
- [ ] ② Code/workflow repo (public or judge access)
- [ ] ③ README (prereqs, run steps, demo input, "try this first")
- [ ] ④ Technical description (≤2 pages: arch, tools, model+why, approval, did/didn't, cost)
- [ ] ⑤ Data-source statement (synthetic, no PII)
- [ ] ⑥ Video ≤10 min (real screen recording, shows the approval gate)
- [ ] Agent works when run by a non-builder; handles a brand-new input
- [ ] No real keys in code; no real personal data

---

## 15. Scoring alignment (how design choices earn points)
| Rubric item | What we do |
|---|---|
| Works by instructions (10) | Docker + `.env.example` + seed + README first-case |
| Complete path (10) | goal → tools → approval → real publish, all visible |
| Stability (6) | deterministic seed; retries; idempotent actions |
| Error handling (4) | typed failures, fallbacks (missing media, bad key, API down) |
| Self-decomposition (8) | agent writes its own plan; shown in chat |
| ≥2 real tools (7) | MCP DB tool + publisher (+ vision) |
| Verifiable real action (6) | DB price change + real Bluesky post + `/published` link |
| HITL implemented (4) | Approval Inbox blocks all writes/publishes until approved |
| New untried input (10) | any seed/new SKU handled generically; add-product flow |
| Code/docs/data (10) | clean structure, accurate README, honest doc, no keys/PII |
| Impact (10) | measurable KPIs (time saved, cash freed, zero sub-cost prices) |

---

## 16. Risks & mitigations
- **Fake-tool trap** → all tools hit real DB/MCP/HTTP; no hard-coded outputs.
- **Won't run off our machine** → Docker + `.env.example` + clean-machine dry run; Ollama fallback optional.
- **Real keys in code** → `.env` only, `.gitignore`; rotate before submit.
- **Plagiarism / ready-made** → our modules documented; permissive templates only; keep git history.
- **Problem/track drift** → unchanged from Phase 1.
- **TokenHarbor free rate limits / tool-calling quirks** → Day-0 spike; paid model fallback `deepseek-v4.1-flash`.
- **Social channel risk** → Bluesky default (no review); Meta adapters optional; never rely on X/Telegram.

---

## 17. Decisions log
- 2026-12-04 — Design **Option C** (merchant-friendly). Build = **hybrid** (templates + custom). Model = **TokenHarbor DeepSeek V4.1 Flash (free)**. Publish default = **Bluesky** + `/published`. DB = **SQLite/Drizzle**. Chat = **assistant-ui + AI SDK** *(pending final confirm)*.

## 18. Changelog (append-only)
- **2026-12-04** — Created `plan.md`. Recorded vision, screens, hybrid split, architecture, tools, HITL flow, timeline, checklists, risks.
