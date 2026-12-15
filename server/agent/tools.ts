import { tool } from "ai";
import { z } from "zod";
import { generateText } from "ai";
import { getModel } from "../../lib/model";
import {
  searchStagnant,
  getProduct,
  createAction,
  audit,
  listProducts,
  getProductByBarcode,
  recordSale,
  receiveStock,
  listLowStock,
  salesVelocityByProduct,
} from "../db/queries";
import { daysSince, proposePrice } from "../domain/pricing";
import { LEAD_TIME_DAYS, VELOCITY_WINDOW_DAYS, round2 } from "../domain/restock";
import { toDataUrl } from "../media";
import { searchMarket, researchProduct, toCleanResult } from "../search/webSearch";
import { webSearch, fetchUrl, searchImages } from "../search/web";
import { imageForSubtype, inferSubtype } from "../domain/catalog";
import { clampText, limitFor } from "../domain/platforms";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { downloadImage } from "../search/webSearch";

function newId(prefix: string) {
  return (
    prefix +
    "-" +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 6)
  ).toUpperCase();
}

const find_tool = tool({
  description:
    "Find the most stagnant products (not sold for more than N days). Returns a list ordered by how long they've been stagnant.",
  inputSchema: z.object({
    minDays: z.number().int().min(1).max(365).optional(),
    category: z.string().optional(),
    limit: z.number().int().min(1).max(50).optional(),
  }),
  execute: async ({ minDays, category, limit }) => {
    const rows = searchStagnant({ minDays: minDays ?? 45, category, limit: limit ?? 10 });
    return rows.map((p) => ({
      productId: p.id,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      daysStagnant: daysSince(p.lastSoldDate),
    }));
  },
});

const get_tool = tool({
  description: "Get full details for one product by its id.",
  inputSchema: z.object({ productId: z.string() }),
  execute: async ({ productId }) => {
    const p = getProduct(productId);
    if (!p) return { error: "product_not_found", productId };
    return {
      productId: p.id,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      daysStagnant: daysSince(p.lastSoldDate),
      mediaAssetPath: p.mediaAssetPath,
    };
  },
});

const campaign_tool = tool({
  description:
    "Generate a short marketing post (Arabic) for a product using its image. Uses vision on the product's media. Respects the target platform's character limit (default: bluesky 300).",
  inputSchema: z.object({
    productId: z.string(),
    tone: z.string().optional(),
    platform: z.string().optional().describe("Target platform, e.g. bluesky (default)"),
  }),
  execute: async ({ productId, tone, platform }) => {
    const p = getProduct(productId);
    if (!p) return { error: "product_not_found", productId };
    const dataUrl = toDataUrl(p.mediaAssetPath);
    const cleanName = p.name.replace(/\s*#\d+\s*$/, "").trim(); // strip internal SKU suffix (e.g. "#124")
    const max = limitFor(platform);
    const prompt =
      `أنت خبير تسويق تجزئة محترف. اكتب نصاً إعلانياً قصيراً جداً بالعربية الفصحى يبيع المنتج ويُلهم العميل.` +
      `\nالمنتج: ${cleanName}` +
      (tone ? `\nالأسلوب المطلوب: ${tone}` : "") +
      `\nشاهد صورة المنتج إن وُجدت واستلهم منها المزايا الحسّية (الملمس، اللون، الإطلالة).` +
      `\nقواعد صارمة:` +
      `\n- الحد الأقصى لطول النص ${max} حرفًا INCLUDING المسافات — لا تتجاوزه إطلاقًا. اجعله أقصر من ذلك بقليل إن أمكن.` +
      `\n- لا تذكر الفئة ولا رقم المنتج ولا أي رمز داخلي أو SKU.` +
      `\n- لا تذكر سعراً محدداً ولا نسبة خصم — فقط أَمِح إلى أن العرض لفترة محدودة.` +
      `\n- ركّز على الفائدة والرغبة والإلحاح، بلا تفاصيل غير مهمة.` +
      `\n- لغة جذابة وواثقة، كأنك تكتب لعلامة تجارية أنيقة.`;

    const content: any[] = [{ type: "text", text: prompt }];
    if (dataUrl) content.push({ type: "image", image: dataUrl });

    try {
      const r = await generateText({
        model: getModel(),
        messages: [{ role: "user", content }],
      });
      return { productId, maxChars: max, postText: clampText(r.text, max), usedImage: Boolean(dataUrl) };
    } catch (e: any) {
      return {
        productId,
        postText: `فرصة لا تفوّت: ${p.name} بسعر مميز لفترة محدودة!`,
        usedImage: false,
        warning: "vision_failed_fallback_text",
        error: e?.message ?? String(e),
      };
    }
  },
});

const DURATION_DEFAULT = 14;
function clampDuration(d?: number): number {
  const n = Math.round(Number(d ?? DURATION_DEFAULT));
  return Math.min(90, Math.max(1, Number.isFinite(n) ? n : DURATION_DEFAULT));
}
function validUntilFor(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString();
}

const propose_tool = tool({
  description:
    "Propose a discount (offer) for a product. Computes a safe price (never below cost) and creates a PENDING action. On approval it ALWAYS publishes (price change + post/offer) — there is no price-only mode. Choose how long the offer stays valid via durationDays (1–90; default 14). Does NOT change or publish anything yet.",
  inputSchema: z.object({
    productId: z.string(),
    postText: z.string().optional(),
    platform: z.string().optional(),
    durationDays: z.number().int().min(1).max(90).optional(),
  }),
  execute: async ({ productId, postText, platform, durationDays }) => {
    const p = getProduct(productId);
    if (!p) return { error: "product_not_found", productId };

    const days = daysSince(p.lastSoldDate);
    const proposal = proposePrice(p.costPrice, p.sellingPrice, days);
    if (!proposal.aboveCost) {
      audit(null, "proposal_blocked", { productId, reason: "below_or_at_cost", proposal });
      return { error: "below_cost_blocked", productId, proposal };
    }

    const id = newId("ACT");
    const rawText =
      postText?.trim() ||
      `تخفيض ${proposal.discountPct}% على ${p.name.replace(/\s*#\d+\s*$/, "").trim()} — الآن ${proposal.newPrice} د.أ بدلاً من ${p.sellingPrice} د.أ!`;

    const ALLOWED = ["bluesky", "discord", "local"];
    const chosenPlatform = platform && ALLOWED.includes(platform) ? platform : "bluesky";
    const text = clampText(rawText, limitFor(chosenPlatform));
    const dur = clampDuration(durationDays);
    const validUntil = validUntilFor(dur);

    const action = createAction({
      id,
      kind: "discount",
      productId: p.id,
      oldPrice: p.sellingPrice,
      newPrice: proposal.newPrice,
      discountPct: proposal.discountPct,
      platform: chosenPlatform,
      postText: text,
      mediaPath: p.mediaAssetPath,
      payloadJson: JSON.stringify({ durationDays: dur }),
      validUntil,
      status: "pending",
    });
    audit(id, "proposed", { productId: p.id, days, proposal, durationDays: dur });

    return {
      actionId: id,
      productId: p.id,
      productName: p.name,
      oldPrice: p.sellingPrice,
      newPrice: proposal.newPrice,
      discountPct: proposal.discountPct,
      durationDays: dur,
      validUntil,
      platform: action?.platform,
      postText: text,
      status: "pending",
      note: "Pending human approval. On approval this ALWAYS publishes (price + offer/post). Nothing has changed yet.",
    };
  },
});

const propose_batch_tool = tool({
  description:
    "Propose discounts (offers) for MULTIPLE products in one call. Computes safe prices (never below cost) and creates a PENDING action per product. Each offer, on approval, ALWAYS publishes. Set durationDays once for all items (1–90; default 14). Does NOT change or publish anything yet.",
  inputSchema: z.object({
    items: z
      .array(
        z.object({
          productId: z.string(),
          postText: z.string().optional(),
        }),
      )
      .min(1)
      .max(20),
    platform: z.string().optional(),
    durationDays: z.number().int().min(1).max(90).optional(),
  }),
  execute: async ({ items, platform, durationDays }) => {
    const ALLOWED = ["bluesky", "discord", "local"];
    const chosenPlatform = platform && ALLOWED.includes(platform) ? platform : "bluesky";
    const dur = clampDuration(durationDays);
    const validUntil = validUntilFor(dur);
    const results: any[] = [];
    for (const it of items) {
      const p = getProduct(it.productId);
      if (!p) {
        results.push({ productId: it.productId, error: "product_not_found" });
        continue;
      }
      const days = daysSince(p.lastSoldDate);
      const proposal = proposePrice(p.costPrice, p.sellingPrice, days);
      if (!proposal.aboveCost) {
        audit(null, "proposal_blocked", { productId: it.productId, reason: "below_or_at_cost", proposal });
        results.push({ productId: it.productId, productName: p.name, error: "below_cost_blocked", proposal });
        continue;
      }
      const id = newId("ACT");
      const rawText =
        it.postText?.trim() ||
        `تخفيض ${proposal.discountPct}% على ${p.name.replace(/\s*#\d+\s*$/, "").trim()} — الآن ${proposal.newPrice} د.أ بدلاً من ${p.sellingPrice} د.أ!`;
      const text = clampText(rawText, limitFor(chosenPlatform));
      const action = createAction({
        id,
        kind: "discount",
        productId: p.id,
        oldPrice: p.sellingPrice,
        newPrice: proposal.newPrice,
        discountPct: proposal.discountPct,
        platform: chosenPlatform,
        postText: text,
        mediaPath: p.mediaAssetPath,
        payloadJson: JSON.stringify({ durationDays: dur }),
        validUntil,
        status: "pending",
      });
      audit(id, "proposed", { productId: p.id, days, proposal, durationDays: dur });
      results.push({
        actionId: id,
        productId: p.id,
        productName: p.name,
        oldPrice: p.sellingPrice,
        newPrice: proposal.newPrice,
        discountPct: proposal.discountPct,
        durationDays: dur,
        validUntil,
        platform: action?.platform,
        status: "pending",
      });
    }
    return {
      created: results.filter((r) => r.actionId).length,
      failed: results.filter((r) => r.error).length,
      durationDays: dur,
      results,
      note: "All offers are PENDING approval. On approval each ALWAYS publishes (price + offer/post). Nothing has changed yet.",
    };
  },
});

const propose_post_tool = tool({
  description:
    "Propose a marketing POST for a product WITHOUT any price change (no offer/discount). Creates a PENDING action the owner approves before it is published. Use this when the owner wants to promote products but keep prices unchanged.",
  inputSchema: z.object({
    productId: z.string(),
    postText: z.string(),
    platform: z.string().optional(),
  }),
  execute: async ({ productId, postText, platform }) => {
    const p = getProduct(productId);
    if (!p) return { error: "product_not_found", productId };
    const ALLOWED = ["bluesky", "discord", "local"];
    const chosenPlatform = platform && ALLOWED.includes(platform) ? platform : "bluesky";
    const text = clampText(postText, limitFor(chosenPlatform));
    const id = newId("ACT");
    const action = createAction({
      id,
      kind: "post",
      productId: p.id,
      platform: chosenPlatform,
      postText: text,
      mediaPath: p.mediaAssetPath,
      status: "pending",
    });
    audit(id, "post_proposed", { productId: p.id });
    return {
      actionId: id,
      productId: p.id,
      productName: p.name,
      platform: action?.platform,
      postText: text,
      status: "pending",
      note: "Pending approval — publish only, NO price change. Nothing has been published yet.",
    };
  },
});

const list_tool = tool({
  description:
    "List all products in the store (not just stagnant). Optional category filter and free-text query. Use this to answer questions about the inventory.",
  inputSchema: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    limit: z.number().int().min(1).max(200).optional(),
  }),
  execute: async ({ q, category, limit }) => {
    const rows = listProducts({ q, category, stagnantOnly: false, limit: limit ?? 50 });
    return rows.map((p) => ({
      productId: p.id,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      daysStagnant: daysSince(p.lastSoldDate),
    }));
  },
});

const search_market_tool = tool({
  description:
    "Search the live web for market trends, popular products, or demand signals for a category/query. Returns REAL headlines and links (Google News + Hacker News). Use this to ground product suggestions in real sources.",
  inputSchema: z.object({
    query: z.string().describe("Search query, e.g. 'trending electronics 2026' or 'budget bluetooth headphones'"),
    limit: z.number().int().min(1).max(8).optional(),
  }),
  execute: async ({ query, limit }) => {
    const raw = await searchMarket(query, { limit: limit ?? 6 });
    if (!raw.length) {
      return { query, results: [], note: "No live results found; suggest ideas from the existing catalog only." };
    }
    const results = await Promise.all(raw.map(toCleanResult));
    return { query, results };
  },
});

const research_product_tool = tool({
  description:
    "Research a specific product by name to get a factual summary and a reference URL (Wikipedia). Use this to describe/verify a candidate product before suggesting it.",
  inputSchema: z.object({ name: z.string() }),
  execute: async ({ name }) => {
    const info = await researchProduct(name);
    if (!info) return { name, found: false };
    return { name, found: true, ...info };
  },
});

const suggest_tool = tool({
  description:
    "Suggest candidate products to stock. Uses real web search; returns grounded suggestions with source links. READ-ONLY: creates nothing. Present them to the merchant, then queue the concrete ones with draft_products (or draft_product) so they appear in Approvals.",
  inputSchema: z.object({
    category: z.string().optional().describe("One of: ملابس, إلكترونيات, تجميل"),
    budgetJod: z.number().optional(),
    count: z.number().int().min(1).max(12).optional(),
  }),
  execute: async ({ category, budgetJod, count }) => {
    const n = count ?? 4;
    const baseQuery = category ? `${category} trending products 2026` : "trending retail products 2026";
    const raw = await searchMarket(baseQuery, { limit: 6 });
    const results = await Promise.all(raw.map(toCleanResult));
    return {
      category: category ?? "عام",
      budgetJod: budgetJod ?? null,
      results,
      guidance:
        "Based on these REAL results, propose up to " +
        n +
        " concrete products to stock with a suggested cost and selling price in JOD. " +
        "Each result has { title, url, domain, publisher }. When citing, use the 'publisher' as the link label " +
        "e.g. [Publisher](url). Inside Markdown tables NEVER paste raw long URLs — only short label links.",
    };
  },
});

const draft_product_tool = tool({
  description:
    "Queue a NEW product for the merchant to review in the Approvals inbox. Creates a PENDING sourcing action only — does NOT add it to the catalog and does NOT change any price. After approval the product is really added.",
  inputSchema: z.object({
    name: z.string(),
    category: z.string(),
    costPrice: z.number().nonnegative(),
    sellingPrice: z.number().nonnegative(),
    stockQty: z.number().int().nonnegative().optional(),
    lastSoldDate: z.string().optional(),
    sourceUrl: z.string().optional(),
    imageUrl: z.string().optional().describe("A real product image URL (from search_images) to fetch automatically"),
    rationale: z.string().optional(),
  }),
  execute: async ({ name, category, costPrice, sellingPrice, stockQty, lastSoldDate, sourceUrl, imageUrl, rationale }) => {
    if (sellingPrice < costPrice) {
      audit(null, "sourcing_blocked", { name, reason: "below_cost", costPrice, sellingPrice });
      return { error: "selling_below_cost", name, costPrice, sellingPrice };
    }
    const id = newId("SRC");
    const subtype = inferSubtype(name);
    const imagePath = imageForSubtype(subtype ?? name, category);
    // Try to fetch a real product image now so the approval card shows the right photo.
    let downloadedPath: string | null = null;
    if (imageUrl) {
      const dl = await downloadImage(imageUrl);
      if (dl) {
        try {
          const dir = path.join(process.cwd(), "public", "uploads");
          fs.mkdirSync(dir, { recursive: true });
          const fname = `src-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}.${dl.ext}`;
          fs.writeFileSync(path.join(dir, fname), dl.buffer);
          downloadedPath = `/uploads/${fname}`;
        } catch {}
      }
    }
    const finalImage = downloadedPath || imagePath;
    const payload = { name, category, costPrice, sellingPrice, stockQty: stockQty ?? 10, lastSoldDate, sourceUrl, imageUrl, rationale, imagePath: finalImage };
    createAction({
      id,
      kind: "sourcing",
      productId: "-",
      oldPrice: 0,
      newPrice: sellingPrice,
      discountPct: 0,
      platform: "catalog",
      postText: rationale ?? `اقتراح توريد: ${name}`,
      mediaPath: finalImage,
      payloadJson: JSON.stringify(payload),
      status: "pending",
    });
    audit(id, "sourcing_proposed", payload);
    return { actionId: id, ...payload, status: "pending", note: "Pending approval. Not added to inventory yet." };
  },
});

const draft_products_tool = tool({
  description:
    "Queue MULTIPLE new products for the merchant to review in the Approvals inbox in one call. Creates a PENDING sourcing action per product — does NOT add them to the catalog and does NOT change any price. After approval each product is really added. Prefer this over calling draft_product repeatedly.",
  inputSchema: z.object({
    items: z
      .array(
        z.object({
          name: z.string(),
          category: z.string(),
          costPrice: z.number().nonnegative(),
          sellingPrice: z.number().nonnegative(),
          stockQty: z.number().int().nonnegative().optional(),
          sourceUrl: z.string().optional(),
          rationale: z.string().optional(),
        }),
      )
      .min(1)
      .max(15),
  }),
  execute: async ({ items }) => {
    const results: any[] = [];
    for (const it of items) {
      if (it.sellingPrice < it.costPrice) {
        audit(null, "sourcing_blocked", { name: it.name, reason: "below_cost", costPrice: it.costPrice, sellingPrice: it.sellingPrice });
        results.push({ name: it.name, error: "selling_below_cost" });
        continue;
      }
      const id = newId("SRC");
      const subtype = inferSubtype(it.name);
      const imagePath = imageForSubtype(subtype ?? it.name, it.category);
      const payload = {
        name: it.name,
        category: it.category,
        costPrice: it.costPrice,
        sellingPrice: it.sellingPrice,
        stockQty: it.stockQty ?? 10,
        sourceUrl: it.sourceUrl,
        rationale: it.rationale,
        imagePath,
      };
      createAction({
        id,
        kind: "sourcing",
        productId: "-",
        oldPrice: 0,
        newPrice: it.sellingPrice,
        discountPct: 0,
        platform: "catalog",
        postText: it.rationale ?? `اقتراح توريد: ${it.name}`,
        mediaPath: imagePath,
        payloadJson: JSON.stringify(payload),
        status: "pending",
      });
      audit(id, "sourcing_proposed", payload);
      results.push({ actionId: id, name: it.name, category: it.category, costPrice: it.costPrice, sellingPrice: it.sellingPrice, status: "pending" });
    }
    return {
      created: results.filter((r) => r.actionId).length,
      failed: results.filter((r) => r.error).length,
      results,
      note: "All queued as PENDING sourcing actions — review them in Approvals. Nothing added to inventory yet.",
    };
  },
});

const find_by_barcode_tool = tool({
  description:
    "Look up a product by its barcode (the code scanned from a physical item). Returns the product and its current stock. Use when the owner mentions scanning or gives a barcode.",
  inputSchema: z.object({ barcode: z.string().describe("The barcode digits") }),
  execute: async ({ barcode }) => {
    const p = getProductByBarcode(barcode.trim());
    if (!p) return { error: "product_not_found", barcode };
    return {
      productId: p.id,
      barcode: p.barcode,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      daysStagnant: daysSince(p.lastSoldDate),
    };
  },
});

const record_sale_tool = tool({
  description:
    "Record a REAL sale for the product with this barcode. Decrements stock, sets last-sold to today (so it leaves the stagnant list), and logs a movement. This is a real, verifiable write.",
  inputSchema: z.object({
    barcode: z.string(),
    qty: z.number().int().positive().max(10000).optional(),
    note: z.string().optional(),
  }),
  execute: async ({ barcode, qty, note }) => {
    const res = recordSale(barcode.trim(), qty ?? 1, "agent", note ?? null);
    if (!res.ok) return { error: res.error, barcode };
    return {
      ok: true,
      productId: res.product.id,
      name: res.product.name,
      sold: qty ?? 1,
      remaining: res.product.stockQty,
      lastSoldDate: res.product.lastSoldDate,
      lowStock: res.product.stockQty <= res.product.lowStockThreshold,
    };
  },
});

const receive_stock_tool = tool({
  description:
    "Receive a new delivery for the product with this barcode: increments stock and logs a movement. Real, verifiable write.",
  inputSchema: z.object({
    barcode: z.string(),
    qty: z.number().int().positive().max(100000),
    note: z.string().optional(),
  }),
  execute: async ({ barcode, qty, note }) => {
    const res = receiveStock(barcode.trim(), qty, "agent", note ?? null);
    if (!res.ok) return { error: res.error, barcode };
    return { ok: true, productId: res.product.id, name: res.product.name, received: qty, remaining: res.product.stockQty };
  },
});

const low_stock_tool = tool({
  description: "List products at or below their low-stock threshold, so the owner knows what to restock.",
  inputSchema: z.object({ limit: z.number().int().min(1).max(50).optional() }),
  execute: async ({ limit }) => {
    const rows = listLowStock().slice(0, limit ?? 20);
    const velRows = salesVelocityByProduct(VELOCITY_WINDOW_DAYS);
    const vel = new Map<string, number>();
    for (const r of velRows) vel.set(r.productId, (r.units as number) / VELOCITY_WINDOW_DAYS);
    return rows.map((p) => ({
      productId: p.id,
      barcode: p.barcode,
      name: p.name,
      category: p.category,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      avgDailySales: round2(vel.get(p.id) ?? 0),
      leadTimeDays: LEAD_TIME_DAYS,
      note: "Threshold is velocity-based: ceil(avgDailySales × leadTime) floored by category.",
    }));
  },
});

// ---- General web toolbox (a real "browser" for the agent) ------------------

const web_search_tool = tool({
  description:
    "Search the general web (like a browser) for ANY reason — research a product, compare prices, find a supplier, learn about a trend, gather facts. Returns titles, URLs and domains. Use fetch_url to read a result.",
  inputSchema: z.object({ query: z.string(), limit: z.number().int().min(1).max(10).optional() }),
  execute: async ({ query, limit }) => {
    const results = await webSearch(query, limit ?? 6);
    return results.length ? { query, results } : { query, results: [], note: "No results; try a different query or fetch a known URL." };
  },
});

const fetch_url_tool = tool({
  description:
    "Open a web page and read its cleaned text content (like viewing a page in a browser). Use to read an article, a product page, docs, etc. Returns title + text.",
  inputSchema: z.object({ url: z.string(), maxChars: z.number().int().min(200).max(8000).optional() }),
  execute: async ({ url, maxChars }) => {
    const page = await fetchUrl(url, maxChars ?? 3000);
    if (!page) return { url, error: "fetch_failed" };
    return { url: page.url, title: page.title, text: page.text };
  },
});

const search_images_tool = tool({
  description:
    "Search the web for images of a product/object. Returns image URLs + thumbnails + source. Use when you need a photo for a product or a post. You decide if an image is needed.",
  inputSchema: z.object({ query: z.string(), limit: z.number().int().min(1).max(8).optional() }),
  execute: async ({ query, limit }) => {
    const results = await searchImages(query, limit ?? 6);
    return results.length ? { query, results } : { query, results: [], note: "No images found." };
  },
});

const download_image_tool = tool({
  description:
    "Download an image (from a URL you found via search_images or the web) into the store's media library and return a local path usable for products or posts. Use when you want to attach a specific image.",
  inputSchema: z.object({ url: z.string() }),
  execute: async ({ url }) => {
    const dl = await downloadImage(url);
    if (!dl) return { url, error: "download_failed" };
    try {
      const dir = path.join(process.cwd(), "public", "uploads");
      fs.mkdirSync(dir, { recursive: true });
      const fname = `img-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}.${dl.ext}`;
      fs.writeFileSync(path.join(dir, fname), dl.buffer);
      return { ok: true, path: `/uploads/${fname}` };
    } catch (e: any) {
      return { url, error: "save_failed", message: e?.message ?? String(e) };
    }
  },
});

const export_inventory_tool = tool({
  description:
    "Prepare an Excel (.xlsx) export of the ENTIRE inventory and return a download link the owner can open in Excel. Read-only and safe (no approval needed).",
  inputSchema: z.object({}),
  execute: async () => {
    const all = listProducts({ stagnantOnly: false, limit: 100000 });
    return {
      ok: true,
      filename: "makhzouni-inventory.xlsx",
      downloadUrl: "/api/export/inventory",
      rows: all.length,
      note: "Open downloadUrl in a browser to download the .xlsx file.",
    };
  },
});

export const agentTools = {
  find_stagnant_products: find_tool,
  get_product: get_tool,
  generate_campaign: campaign_tool,
  propose_discount: propose_tool,
  propose_discounts: propose_batch_tool,
  propose_post: propose_post_tool,
  list_inventory: list_tool,
  search_market: search_market_tool,
  research_product: research_product_tool,
  suggest_products: suggest_tool,
  draft_product: draft_product_tool,
  draft_products: draft_products_tool,
  find_by_barcode: find_by_barcode_tool,
  record_sale: record_sale_tool,
  receive_stock: receive_stock_tool,
  low_stock_report: low_stock_tool,
  export_inventory: export_inventory_tool,
  web_search: web_search_tool,
  fetch_url: fetch_url_tool,
  search_images: search_images_tool,
  download_image: download_image_tool,
};