import { and, desc, eq, asc, like, or, sql } from "drizzle-orm";
import { db } from "./client";
import { products, actions, auditLog, settings, conversations, messages, stockMovements } from "./schema";
import { STAGNANT_DAYS } from "../domain/pricing";
import { LEAD_TIME_DAYS, VELOCITY_WINDOW_DAYS, recommendedThreshold } from "../domain/restock";

const stagnExpr = sql<number>`(julianday('now') - julianday(${products.lastSoldDate}))`;

export function searchStagnant(opts: { minDays?: number; category?: string; limit?: number } = {}) {
  const minDays = opts.minDays ?? STAGNANT_DAYS;
  const limit = opts.limit ?? 10;
  const conds = [sql`${stagnExpr} > ${minDays}`];
  if (opts.category) conds.push(eq(products.category, opts.category));
  return db
    .select()
    .from(products)
    .where(and(...conds))
    .orderBy(desc(stagnExpr))
    .limit(limit)
    .all();
}

export function getProduct(id: string) {
  return db.select().from(products).where(eq(products.id, id)).get();
}

export type ProductInput = {
  id?: string;
  barcode?: string | null;
  name: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold?: number;
  lastSoldDate: string;
  mediaAssetPath?: string | null;
};

// Generate a fresh synthetic EAN-13-style barcode for products created via the UI.
export function generateBarcode(): string {
  const base = "200" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  let sum = 0;
  for (let k = 0; k < 12; k++) sum += Number(base[k]) * (k % 2 === 0 ? 1 : 3);
  return base + ((10 - (sum % 10)) % 10);
}

export function nextSku(): string {
  const row = db
    .select({ max: sql<number>`max(cast(substr(id, 5) as integer))` })
    .from(products)
    .where(like(products.id, "SKU-%"))
    .get();
  const next = (row?.max ?? 0) + 1;
  return `SKU-${String(next).padStart(4, "0")}`;
}

export function createProduct(p: ProductInput) {
  const id = p.id?.trim() || nextSku();
  let barcode = p.barcode?.trim() || generateBarcode();
  while (getProductByBarcode(barcode)) barcode = generateBarcode();
  db.insert(products)
    .values({
      id,
      barcode,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold ?? 5,
      lastSoldDate: p.lastSoldDate,
      mediaAssetPath: p.mediaAssetPath ?? null,
      createdAt: new Date().toISOString(),
    })
    .run();
  return getProduct(id);
}

export function updateProduct(id: string, patch: Partial<ProductInput>) {
  const set: Record<string, unknown> = {};
  if (patch.barcode !== undefined) set.barcode = patch.barcode;
  if (patch.lowStockThreshold !== undefined) set.lowStockThreshold = patch.lowStockThreshold;
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.category !== undefined) set.category = patch.category;
  if (patch.costPrice !== undefined) set.costPrice = patch.costPrice;
  if (patch.sellingPrice !== undefined) set.sellingPrice = patch.sellingPrice;
  if (patch.stockQty !== undefined) set.stockQty = patch.stockQty;
  if (patch.lastSoldDate !== undefined) set.lastSoldDate = patch.lastSoldDate;
  if (patch.mediaAssetPath !== undefined) set.mediaAssetPath = patch.mediaAssetPath;
  if (Object.keys(set).length) {
    db.update(products).set(set).where(eq(products.id, id)).run();
  }
  return getProduct(id);
}

export function deleteProduct(id: string) {
  db.delete(products).where(eq(products.id, id)).run();
  return { ok: true };
}

export function adjustStock(id: string, delta: number) {
  const p = getProduct(id);
  if (!p) return undefined;
  const next = Math.max(0, (p.stockQty ?? 0) + delta);
  db.update(products).set({ stockQty: next }).where(eq(products.id, id)).run();
  return getProduct(id);
}

export type ProductListOptions = {
  q?: string;
  category?: string;
  stagnantOnly?: boolean;
  minDays?: number;
  sort?: "stagnant" | "price_asc" | "price_desc" | "qty_desc" | "newest";
  limit?: number;
  offset?: number;
};

export function listProducts(opts: ProductListOptions = {}) {
  const conds = [];
  if (opts.q) {
    const term = `%${opts.q}%`;
    conds.push(or(like(products.name, term), like(products.id, term)));
  }
  if (opts.category) conds.push(eq(products.category, opts.category));
  if (opts.stagnantOnly !== false) {
    const minDays = opts.minDays ?? STAGNANT_DAYS;
    conds.push(sql`${stagnExpr} > ${minDays}`);
  }
  const where = conds.length ? and(...conds) : undefined;

  let order;
  switch (opts.sort) {
    case "price_asc":
      order = asc(products.sellingPrice);
      break;
    case "price_desc":
      order = desc(products.sellingPrice);
      break;
    case "qty_desc":
      order = desc(products.stockQty);
      break;
    case "newest":
      order = desc(products.createdAt);
      break;
    default:
      order = desc(stagnExpr);
  }

  const base = db.select().from(products);
  const q = where ? base.where(where) : base;
  return q.orderBy(order).limit(opts.limit ?? 200).offset(opts.offset ?? 0).all();
}

export function countProductsFiltered(opts: ProductListOptions = {}): number {
  const conds = [];
  if (opts.q) {
    const term = `%${opts.q}%`;
    conds.push(or(like(products.name, term), like(products.id, term)));
  }
  if (opts.category) conds.push(eq(products.category, opts.category));
  if (opts.stagnantOnly !== false) {
    const minDays = opts.minDays ?? STAGNANT_DAYS;
    conds.push(sql`${stagnExpr} > ${minDays}`);
  }
  const where = conds.length ? and(...conds) : undefined;
  const base = db.select({ c: sql<number>`count(*)` }).from(products);
  const q = where ? base.where(where) : base;
  return (q.get()?.c as number) ?? 0;
}

export function categoryBreakdown() {
  return db
    .select({
      category: products.category,
      total: sql<number>`count(*)`,
      stagnant: sql<number>`sum(case when ${stagnExpr} > ${STAGNANT_DAYS} then 1 else 0 end)`,
      frozen: sql<number>`sum(case when ${stagnExpr} > ${STAGNANT_DAYS} then ${products.costPrice} * ${products.stockQty} else 0 end)`,
    })
    .from(products)
    .groupBy(products.category)
    .all();
}

export function getSetting(key: string): string | null {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value ?? null;
}

export function getAllSettings(): Record<string, string> {
  const rows = db.select().from(settings).all();
  const out: Record<string, string> = {};
  for (const r of rows) if (r.value != null) out[r.key] = r.value;
  return out;
}

export function setSetting(key: string, value: string | null) {
  if (value == null || value === "") {
    db.delete(settings).where(eq(settings.key, key)).run();
  } else {
    db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } })
      .run();
  }
  return getSetting(key);
}

export function updatePrice(id: string, newPrice: number) {
  db.update(products).set({ sellingPrice: newPrice }).where(eq(products.id, id)).run();
  return getProduct(id);
}

export type NewAction = {
  id: string;
  kind?: "discount" | "sourcing" | "post";
  productId: string;
  oldPrice?: number | null;
  newPrice?: number | null;
  discountPct?: number | null;
  platform: string;
  postText: string;
  mediaPath: string | null;
  payloadJson?: string | null;
  validUntil?: string | null;
  status?: string;
};

export function createAction(a: NewAction) {
  const row = {
    id: a.id,
    kind: a.kind ?? "discount",
    productId: a.productId,
    oldPrice: a.oldPrice ?? null,
    newPrice: a.newPrice ?? null,
    discountPct: a.discountPct ?? null,
    platform: a.platform,
    postText: a.postText,
    mediaPath: a.mediaPath,
    payloadJson: a.payloadJson ?? null,
    status: a.status ?? "pending",
    createdAt: new Date().toISOString(),
    decidedAt: null,
    publishedUrl: null,
    artifactPath: null,
    validUntil: a.validUntil ?? null,
  };
  db.insert(actions).values(row).run();
  return getAction(a.id);
}

export function listActions(status?: string) {
  const q = db.select().from(actions);
  const rows = status ? q.where(eq(actions.status, status)) : q;
  return rows.orderBy(desc(actions.createdAt)).all();
}

export function listActionsByKind(kind: "discount" | "sourcing", status?: string) {
  const base = db.select().from(actions);
  const conds = [eq(actions.kind, kind)];
  if (status) conds.push(eq(actions.status, status));
  return base.where(and(...conds)).orderBy(desc(actions.createdAt)).all();
}

export function getAction(id: string) {
  return db.select().from(actions).where(eq(actions.id, id)).get();
}

export function setActionStatus(id: string, status: string, patch: Partial<{ publishedUrl: string; artifactPath: string }> = {}) {
  db.update(actions)
    .set({ status, decidedAt: new Date().toISOString(), ...patch })
    .where(eq(actions.id, id))
    .run();
  return getAction(id);
}

export function audit(actionId: string | null, event: string, payload: unknown) {
  db.insert(auditLog)
    .values({
      actionId,
      event,
      payloadJson: safeJson(payload),
      createdAt: new Date().toISOString(),
    })
    .run();
}

export function listAudit(actionId?: string) {
  const q = db.select().from(auditLog);
  const rows = actionId ? q.where(eq(auditLog.actionId, actionId)) : q;
  return rows.orderBy(desc(auditLog.id)).limit(100).all();
}

export function countProducts(): number {
  return (db.select({ c: sql<number>`count(*)` }).from(products).get()?.c as number) ?? 0;
}

export function countStagnant(minDays = STAGNANT_DAYS): number {
  return (
    (db
      .select({ c: sql<number>`count(*)` })
      .from(products)
      .where(sql`${stagnExpr} > ${minDays}`)
      .get()?.c as number) ?? 0
  );
}

export function frozenCash(minDays = STAGNANT_DAYS): number {
  const r = db
    .select({ v: sql<number>`sum(${products.costPrice} * ${products.stockQty})` })
    .from(products)
    .where(sql`${stagnExpr} > ${minDays}`)
    .get();
  return (r?.v as number) ?? 0;
}

function safeJson(v: unknown) {
  try {
    return JSON.stringify(v);
  } catch {
    return "{}";
  }
}

// ---- Conversations & messages ---------------------------------------------

export function listConversations() {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.status, "active"))
    .orderBy(desc(conversations.updatedAt))
    .all();
}

export function getConversation(id: string) {
  return db.select().from(conversations).where(eq(conversations.id, id)).get();
}

export function createConversation(id: string, title: string | null = null) {
  const now = new Date().toISOString();
  db.insert(conversations)
    .values({ id, title, preview: null, messageCount: 0, status: "active", createdAt: now, updatedAt: now })
    .run();
  return getConversation(id);
}

export function deleteConversation(id: string) {
  db.delete(messages).where(eq(messages.conversationId, id)).run();
  db.delete(conversations).where(eq(conversations.id, id)).run();
  return { ok: true };
}

export function getMessageById(id: string) {
  return db.select().from(messages).where(eq(messages.id, id)).get();
}

export function updateMessageText(id: string, text: string) {
  return db.update(messages).set({ text }).where(eq(messages.id, id)).run().changes;
}

export function deleteMessageIds(ids: string[]) {
  let n = 0;
  for (const id of ids) n += db.delete(messages).where(eq(messages.id, id)).run().changes;
  return n;
}

// Remove a single action plus its audit trail (used when deleting a chat turn
// must also drop any still-unapproved proposals created in that turn).
export function deleteActionCascade(id: string) {
  db.delete(actions).where(eq(actions.id, id)).run();
  db.delete(auditLog).where(eq(auditLog.actionId, id)).run();
}

export function listMessages(conversationId: string) {
  return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.seq)).all();
}

export type NewMessage = {
  id: string;
  conversationId: string;
  type: string;
  role?: string | null;
  text?: string | null;
  detail?: unknown;
  toolName?: string | null;
  status?: string;
};

export function appendMessage(m: NewMessage) {
  const row = db
    .select({ max: sql<number>`coalesce(max(seq),0)` })
    .from(messages)
    .where(eq(messages.conversationId, m.conversationId))
    .get();
  const seq = (row?.max ?? 0) + 1;
  const now = new Date().toISOString();
  db.insert(messages)
    .values({
      id: m.id,
      conversationId: m.conversationId,
      seq,
      type: m.type,
      role: m.role ?? null,
      text: m.text ?? null,
      detailJson: m.detail == null ? null : safeJson(m.detail),
      toolName: m.toolName ?? null,
      status: m.status ?? "complete",
      createdAt: now,
    })
    .run();
  touchConversation(m.conversationId, m.text ?? null);
  return seq;
}

// Update an existing tool message (by its stored id) with the tool result — avoids
// creating a duplicate "running" + "done" row for the same tool call.
export function updateToolMessage(id: string, detail: unknown, status = "complete") {
  db.update(messages)
    .set({ detailJson: safeJson(detail), status })
    .where(eq(messages.id, id))
    .run();
}

// On read, collapse any duplicate tool rows that share the same toolCallId/name so the
// UI never shows a stale spinner (e.g. legacy data with separate running+done rows).
export function listMessagesClean(conversationId: string) {
  const rows = listMessages(conversationId);
  const toolIndex = new Map<string, number>();
  const out: typeof rows = [];
  for (const m of rows) {
    if (m.type === "tool") {
      let key = "";
      try {
        const d = m.detailJson ? JSON.parse(m.detailJson) : null;
        key = d?.toolCallId || `${m.toolName}-${m.seq}`;
      } catch {
        key = `${m.toolName}-${m.seq}`;
      }
      const existing = toolIndex.get(key);
      if (existing === undefined) {
        toolIndex.set(key, out.length);
        out.push(m);
      } else {
        // Prefer the completed row (with output) over the running one.
        const prev = out[existing];
        let next = m;
        try {
          const prevD = prev.detailJson ? JSON.parse(prev.detailJson) : {};
          const nextD = m.detailJson ? JSON.parse(m.detailJson) : {};
          if ((prevD?.output != null) && (nextD?.output == null)) next = prev;
        } catch {}
        out[existing] = next;
      }
    } else {
      out.push(m);
    }
  }
  return out;
}

export function touchConversation(id: string, previewText: string | null) {
  const conv = getConversation(id);
  if (!conv) return;
  const countRow = db
    .select({ c: sql<number>`count(*)` })
    .from(messages)
    .where(eq(messages.conversationId, id))
    .get();
  db.update(conversations)
    .set({
      messageCount: (countRow?.c as number) ?? 0,
      preview: previewText ? previewText.slice(0, 120) : conv.preview,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(conversations.id, id))
    .run();
}

export function setConversationTitle(id: string, title: string, onlyIfEmpty = true) {
  const conv = getConversation(id);
  if (!conv) return;
  if (onlyIfEmpty && conv.title) return;
  db.update(conversations).set({ title: title.slice(0, 60) }).where(eq(conversations.id, id)).run();
}
// ---- Barcode, stock movements, sales ---------------------------------------

export function getProductByBarcode(barcode: string) {
  return db.select().from(products).where(eq(products.barcode, barcode)).get();
}

export type MovementType = "sale" | "receive" | "adjust" | "loss";

function newMovementId() {
  return "MOV-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function listMovements(opts: { productId?: string; limit?: number } = {}) {
  const base = db.select().from(stockMovements);
  const q = opts.productId ? base.where(eq(stockMovements.productId, opts.productId)) : base;
  return q.orderBy(desc(stockMovements.createdAt)).limit(opts.limit ?? 100).all();
}

function insertMovement(productId: string, type: MovementType, qty: number, note: string | null, source: string) {
  db.insert(stockMovements)
    .values({ id: newMovementId(), productId, type, qty, note, source, createdAt: new Date().toISOString() })
    .run();
}

const today = () => new Date().toISOString().slice(0, 10);

export type StockActionResult =
  | { ok: true; product: NonNullable<ReturnType<typeof getProduct>>; movementQty: number }
  | { ok: false; error: string };

export function recordSale(barcode: string, qty = 1, source = "scan", note: string | null = null): StockActionResult {
  const p = getProductByBarcode(barcode);
  if (!p) return { ok: false, error: "product_not_found" };
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, error: "invalid_qty" };
  if ((p.stockQty ?? 0) < qty) return { ok: false, error: "insufficient_stock" };
  const next = p.stockQty - qty;
  db.update(products).set({ stockQty: next, lastSoldDate: today() }).where(eq(products.id, p.id)).run();
  insertMovement(p.id, "sale", -qty, note, source);
  recomputeLowStockThresholds(p.id);
  audit(null, "sale_recorded", { productId: p.id, qty, source, remaining: next });
  return { ok: true, product: getProduct(p.id)!, movementQty: -qty };
}

export function receiveStock(barcode: string, qty: number, source = "manual", note: string | null = null): StockActionResult {
  const p = getProductByBarcode(barcode);
  if (!p) return { ok: false, error: "product_not_found" };
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, error: "invalid_qty" };
  const next = (p.stockQty ?? 0) + qty;
  db.update(products).set({ stockQty: next }).where(eq(products.id, p.id)).run();
  insertMovement(p.id, "receive", qty, note, source);
  audit(null, "stock_received", { productId: p.id, qty, source, remaining: next });
  return { ok: true, product: getProduct(p.id)!, movementQty: qty };
}

export function setStockQty(barcode: string, qty: number, source = "manual", note: string | null = null): StockActionResult {
  const p = getProductByBarcode(barcode);
  if (!p) return { ok: false, error: "product_not_found" };
  if (!Number.isInteger(qty) || qty < 0) return { ok: false, error: "invalid_qty" };
  const delta = qty - (p.stockQty ?? 0);
  db.update(products).set({ stockQty: qty }).where(eq(products.id, p.id)).run();
  insertMovement(p.id, "adjust", delta, note, source);
  audit(null, "stock_adjusted", { productId: p.id, from: p.stockQty, to: qty, source });
  return { ok: true, product: getProduct(p.id)!, movementQty: delta };
}

export function salesVelocityByProduct(windowDays = VELOCITY_WINDOW_DAYS) {
  const since = new Date(Date.now() - windowDays * 86400000).toISOString();
  return db
    .select({ productId: stockMovements.productId, units: sql<number>`coalesce(sum(-${stockMovements.qty}),0)` })
    .from(stockMovements)
    .where(sql`${stockMovements.type} = 'sale' and ${stockMovements.createdAt} >= ${since}`)
    .groupBy(stockMovements.productId)
    .all();
}

// Recompute low-stock thresholds from sales velocity (all products, or just one).
export function recomputeLowStockThresholds(productId?: string) {
  const rows = salesVelocityByProduct(VELOCITY_WINDOW_DAYS);
  const vel = new Map<string, number>();
  for (const r of rows) vel.set(r.productId, (r.units as number) / VELOCITY_WINDOW_DAYS);
  const prods: any[] = productId
    ? ([getProduct(productId)].filter(Boolean) as any[])
    : (db.select().from(products).all() as any[]);
  let changed = 0;
  for (const p of prods) {
    const th = recommendedThreshold(p.category, vel.get(p.id) ?? 0);
    if (th !== p.lowStockThreshold) {
      db.update(products).set({ lowStockThreshold: th }).where(eq(products.id, p.id)).run();
      changed++;
    }
  }
  return { changed, products: prods.length, windowDays: VELOCITY_WINDOW_DAYS, leadTimeDays: LEAD_TIME_DAYS };
}

export function listLowStock() {
  return db
    .select()
    .from(products)
    .where(sql`${products.stockQty} <= ${products.lowStockThreshold}`)
    .orderBy(asc(products.stockQty))
    .all();
}

export function countLowStock(): number {
  const r = db
    .select({ c: sql<number>`count(*)` })
    .from(products)
    .where(sql`${products.stockQty} <= ${products.lowStockThreshold}`)
    .get();
  return (r?.c as number) ?? 0;
}

export function salesToday() {
  const r = db
    .select({ qty: sql<number>`coalesce(sum(-${stockMovements.qty}),0)`, count: sql<number>`count(*)` })
    .from(stockMovements)
    .where(sql`${stockMovements.type} = 'sale' and date(${stockMovements.createdAt}) = date('now')`)
    .get();
  return { units: (r?.qty as number) ?? 0, count: (r?.count as number) ?? 0 };
}
