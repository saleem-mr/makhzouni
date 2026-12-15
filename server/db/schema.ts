import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  barcode: text("barcode").unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  costPrice: real("cost_price").notNull(),
  sellingPrice: real("selling_price").notNull(),
  stockQty: integer("stock_qty").notNull(),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
  lastSoldDate: text("last_sold_date").notNull(),
  mediaAssetPath: text("media_asset_path"),
  createdAt: text("created_at").notNull(),
});

export const stockMovements = sqliteTable("stock_movements", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  type: text("type").notNull(), // sale | receive | adjust | loss
  qty: integer("qty").notNull(), // signed: negative for sale/loss
  note: text("note"),
  source: text("source").notNull().default("manual"), // scan | manual | agent
  createdAt: text("created_at").notNull(),
});

export const actions = sqliteTable("actions", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull().default("discount"),
  productId: text("product_id").notNull(),
  oldPrice: real("old_price"),
  newPrice: real("new_price"),
  discountPct: real("discount_pct"),
  platform: text("platform"),
  postText: text("post_text"),
  mediaPath: text("media_path"),
  payloadJson: text("payload_json"),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
  decidedAt: text("decided_at"),
  publishedUrl: text("published_url"),
  artifactPath: text("artifact_path"),
  validUntil: text("valid_until"),
});

export const auditLog = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  actionId: text("action_id"),
  event: text("event").notNull(),
  payloadJson: text("payload_json"),
  createdAt: text("created_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  title: text("title"),
  preview: text("preview"),
  messageCount: integer("message_count").notNull().default(0),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull(),
  seq: integer("seq").notNull(),
  type: text("type").notNull(),
  role: text("role"),
  text: text("text"),
  detailJson: text("detail_json"),
  toolName: text("tool_name"),
  status: text("status").notNull().default("complete"),
  createdAt: text("created_at").notNull(),
});

export type Product = typeof products.$inferSelect;
export type Action = typeof actions.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
