import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const file = process.env.DB_FILE || path.join(process.cwd(), "data", "app.db");
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);

function hasColumn(table: string, col: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return rows.some((r) => r.name === col);
}

function addColumn(table: string, col: string, ddl: string) {
  if (!hasColumn(table, col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    console.log(`+ ${table}.${col}`);
  }
}

// Ensure base tables exist (no-op if already there).
db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
  cost_price REAL NOT NULL, selling_price REAL NOT NULL, stock_qty INTEGER NOT NULL,
  last_sold_date TEXT NOT NULL, media_asset_path TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS actions (
  id TEXT PRIMARY KEY, product_id TEXT NOT NULL, old_price REAL, new_price REAL, discount_pct REAL,
  platform TEXT, post_text TEXT, media_path TEXT, status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL, decided_at TEXT, published_url TEXT, artifact_path TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, action_id TEXT, event TEXT NOT NULL, payload_json TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
`);

addColumn("actions", "kind", "kind TEXT NOT NULL DEFAULT 'discount'");
addColumn("actions", "payload_json", "payload_json TEXT");
addColumn("actions", "valid_until", "valid_until TEXT");

// Products: barcode + low-stock threshold.
addColumn("products", "barcode", "barcode TEXT");
addColumn("products", "low_stock_threshold", "low_stock_threshold INTEGER NOT NULL DEFAULT 5");

db.exec(`
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY, product_id TEXT NOT NULL, type TEXT NOT NULL,
  qty INTEGER NOT NULL, note TEXT, source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL
);
`);

// Backfill a synthetic barcode for any product missing one.
{
  const rows = db.prepare("SELECT id FROM products WHERE barcode IS NULL OR barcode = ''").all() as { id: string }[];
  const upd = db.prepare("UPDATE products SET barcode = ? WHERE id = ?");
  for (const r of rows) {
    let base = "200" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
    let sum = 0;
    for (let k = 0; k < 12; k++) sum += Number(base[k]) * (k % 2 === 0 ? 1 : 3);
    upd.run(base + ((10 - (sum % 10)) % 10), r.id);
  }
  if (rows.length) console.log(`backfilled ${rows.length} barcode(s)`);
}
try {
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode)");
} catch {}

db.exec(`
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
`);

console.log("Migration complete:", file);
