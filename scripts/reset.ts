import Database from "better-sqlite3";
import { spawnSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

const file = process.env.DB_FILE || path.join(process.cwd(), "data", "app.db");
fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new Database(file);
db.exec("DELETE FROM stock_movements; DELETE FROM actions; DELETE FROM audit_log; DELETE FROM products;");
db.close();
console.log("Cleared actions, audit_log, products.");

const tsx = path.join(process.cwd(), "node_modules", ".bin", "tsx");
const r = spawnSync(tsx, ["server/db/seed.ts"], { stdio: "inherit" });
process.exit(r.status ?? 0);