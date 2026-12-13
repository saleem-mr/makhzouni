import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { CATEGORIES, imageForSubtype } from "../domain/catalog";

const file = process.env.DB_FILE || path.join(process.cwd(), "data", "app.db");
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  barcode TEXT UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  cost_price REAL NOT NULL,
  selling_price REAL NOT NULL,
  stock_qty INTEGER NOT NULL,
  low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  last_sold_date TEXT NOT NULL,
  media_asset_path TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS actions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'discount',
  product_id TEXT NOT NULL,
  old_price REAL, new_price REAL, discount_pct REAL,
  platform TEXT, post_text TEXT, media_path TEXT, payload_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL, decided_at TEXT,
  published_url TEXT, artifact_path TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action_id TEXT, event TEXT NOT NULL, payload_json TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, title TEXT, preview TEXT,
  message_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, seq INTEGER NOT NULL,
  type TEXT NOT NULL, role TEXT, text TEXT, detail_json TEXT, tool_name TEXT,
  status TEXT NOT NULL DEFAULT 'complete', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY, product_id TEXT NOT NULL, type TEXT NOT NULL,
  qty INTEGER NOT NULL, note TEXT, source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL
);
`);

// deterministic RNG so the demo is reproducible
let seed = 424242;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function pick<T>(a: T[]): T {
  return a[Math.floor(rnd() * a.length)];
}

const CATS = CATEGORIES;
const catKeys = Object.keys(CATS) as (keyof typeof CATS)[];

const now = new Date();
function daysAgo(d: number) {
  const x = new Date(now.getTime() - d * 86400000);
  return x.toISOString().slice(0, 10);
}

const insert = db.prepare(
  `INSERT OR REPLACE INTO products
   (id,barcode,name,category,cost_price,selling_price,stock_qty,low_stock_threshold,last_sold_date,media_asset_path,created_at)
   VALUES (@id,@barcode,@name,@category,@costPrice,@sellingPrice,@stockQty,@lowStockThreshold,@lastSoldDate,@mediaAssetPath,@createdAt)`
);

// Deterministic synthetic EAN-13-style barcode (numeric, 13 digits, unique per SKU).
function barcodeFor(i: number): string {
  const base = "200" + String(i).padStart(9, "0"); // 12 digits
  let sum = 0;
  for (let k = 0; k < 12; k++) sum += Number(base[k]) * (k % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return base + check;
}

const tx = db.transaction(() => {
  for (let i = 1; i <= 200; i++) {
    const category = catKeys[Math.floor(rnd() * catKeys.length)];
    const base = pick([...CATS[category]] as unknown as string[]);
    const cost = Math.round((5 + rnd() * 120) * 100) / 100;
    const margin = 0.25 + rnd() * 0.6;
    const selling = Math.round(cost * (1 + margin) * 100) / 100;
    const stock = 1 + Math.floor(rnd() * 60);
    // ~45% of items are stagnant (>45 days)
    const stagnant = rnd() < 0.45;
    const lastSold = stagnant ? 46 + Math.floor(rnd() * 220) : Math.floor(rnd() * 40);
    insert.run({
      id: `SKU-${String(i).padStart(4, "0")}`,
      barcode: barcodeFor(i),
      name: `${base} #${i}`,
      category,
      costPrice: cost,
      sellingPrice: selling,
      stockQty: stock,
      lowStockThreshold: 5,
      lastSoldDate: daysAgo(lastSold),
      mediaAssetPath: imageForSubtype(base, category),
      createdAt: now.toISOString(),
    });
  }
});
tx();

const total = (db.prepare("SELECT COUNT(*) c FROM products").get() as { c: number }).c;
const stagn = (
  db.prepare("SELECT COUNT(*) c FROM products WHERE julianday('now') - julianday(last_sold_date) > 45").get() as { c: number }
).c;
console.log(`Seed done: ${total} products, ${stagn} stagnant (>45d). DB: ${file}`);
