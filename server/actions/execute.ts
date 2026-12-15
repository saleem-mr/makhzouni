import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getAction, getProduct, updatePrice, setActionStatus, audit, createProduct } from "../db/queries";
import { postToBluesky } from "../publish/bluesky";
import { downloadImage } from "../search/webSearch";

export type ExecResult =
  | { ok: true; kind: string; action: any; priceChanged: boolean; published?: boolean; publishedUrl: string | null; artifactUrl: string; productId?: string }
  | { ok: false; error: string; status?: number };

// Approve = the ONLY path that performs real writes/publish. Enforces the cost floor again.
// opts.publish lets the owner decide AT APPROVAL TIME whether to also publish a post:
//   - true  → update price AND publish (artifact + real Bluesky post)
//   - false → update price ONLY (no post, no offer page)
//   - undefined → fall back to the agent's proposed intent (stored in payload.publish)
export async function approveAction(id: string, opts: { publish?: boolean } = {}): Promise<ExecResult> {
  const action = getAction(id);
  if (!action) return { ok: false, error: "not_found", status: 404 };
  if (action.status !== "pending") return { ok: false, error: `not_pending:${action.status}`, status: 409 };

  if (action.kind === "sourcing") {
    return approveSourcing(action);
  }

  const product = getProduct(action.productId);
  if (!product) return { ok: false, error: "product_not_found", status: 404 };

  // Hard guard: never allow a price at or below cost, even if tampered with.
  if (typeof action.newPrice !== "number" || action.newPrice <= product.costPrice) {
    audit(id, "approve_blocked", { reason: "below_or_at_cost", newPrice: action.newPrice, cost: product.costPrice });
    return { ok: false, error: "below_cost_blocked", status: 422 };
  }

  // 1) Real price change in the database (always happens on approval).
  const before = product.sellingPrice;
  updatePrice(product.id, action.newPrice);
  audit(id, "price_updated", { productId: product.id, from: before, to: action.newPrice });

  // Decide whether to ALSO publish a post — the owner can override the agent's intent here.
  let intentPayload: any = {};
  try {
    intentPayload = action.payloadJson ? JSON.parse(action.payloadJson) : {};
  } catch {
    intentPayload = {};
  }
  const intent = typeof intentPayload.publish === "boolean" ? intentPayload.publish : true;
  const shouldPublish = typeof opts.publish === "boolean" ? opts.publish : intent;

  // Price-only: no artifact, no post. The price change above is the whole effect.
  if (!shouldPublish) {
    const updated = setActionStatus(id, "applied");
    audit(id, "applied", { priceOnly: true, productId: product.id, from: before, to: action.newPrice });
    return { ok: true, kind: "discount", action: updated, priceChanged: true, published: false, publishedUrl: null, artifactUrl: "" };
  }

  // 2) Real effect outside the app: a served artifact page + optional real Bluesky post (with the product image).
  const artifactUrl = `/published/${id}`;
  let publishedUrl: string | null = null;
  let publishedImage = false;
  try {
    const post = await postToBluesky(action.postText || "", action.mediaPath, product?.name);
    if (post?.url) {
      publishedUrl = post.url;
      publishedImage = post.hasImage;
    }
  } catch (e: any) {
    audit(id, "publish_failed", { channel: "bluesky", error: e?.message ?? String(e) });
  }

  const updated = setActionStatus(id, "published", {
    ...(publishedUrl ? { publishedUrl } : {}),
    artifactPath: artifactUrl,
  });
  audit(id, "published", { artifactUrl, publishedUrl, withImage: publishedImage });

  return { ok: true, kind: "discount", action: updated, priceChanged: true, published: true, publishedUrl, artifactUrl };
}

// Sourcing approval: really ADD the proposed product to the catalog.
async function approveSourcing(action: any): Promise<ExecResult> {
  let payload: any = {};
  try {
    payload = action.payloadJson ? JSON.parse(action.payloadJson) : {};
  } catch {
    payload = {};
  }
  const { name, category, costPrice, sellingPrice, stockQty, lastSoldDate, sourceUrl, imagePath } = payload;

  if (!name || !category || typeof costPrice !== "number" || typeof sellingPrice !== "number") {
    return { ok: false, error: "invalid_payload", status: 422 };
  }
  if (sellingPrice < costPrice) {
    audit(action.id, "approve_blocked", { reason: "below_cost", costPrice, sellingPrice });
    return { ok: false, error: "selling_below_cost", status: 422 };
  }

  // Resolve a local image: prefer downloading the reference/source image, else the mapped subtype image.
  let mediaAssetPath = imagePath || null;
  if (sourceUrl) {
    const dl = await downloadImage(sourceUrl);
    if (dl) {
      const dir = path.join(process.cwd(), "public", "uploads");
      fs.mkdirSync(dir, { recursive: true });
      const fname = `src-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}.${dl.ext}`;
      fs.writeFileSync(path.join(dir, fname), dl.buffer);
      mediaAssetPath = `/uploads/${fname}`;
    }
  }

  const created = createProduct({
    name,
    category,
    costPrice,
    sellingPrice,
    stockQty: Number.isInteger(stockQty) ? stockQty : 10,
    lastSoldDate: lastSoldDate || new Date().toISOString().slice(0, 10),
    mediaAssetPath,
  });

  setActionStatus(action.id, "published", { artifactPath: `/published/${action.id}` });
  audit(action.id, "sourcing_approved", { productId: created?.id, name, sourceUrl });

  return {
    ok: true,
    kind: "sourcing",
    action: getAction(action.id),
    priceChanged: false,
    publishedUrl: null,
    artifactUrl: `/published/${action.id}`,
    productId: created?.id,
  };
}

export function rejectAction(id: string): ExecResult {
  const action = getAction(id);
  if (!action) return { ok: false, error: "not_found", status: 404 };
  if (action.status !== "pending") return { ok: false, error: `not_pending:${action.status}`, status: 409 };
  const updated = setActionStatus(id, "rejected");
  audit(id, "rejected", { kind: action.kind });
  return { ok: true, kind: action.kind ?? "discount", action: updated, priceChanged: false, publishedUrl: null, artifactUrl: "" };
}
