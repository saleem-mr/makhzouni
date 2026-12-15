import { recomputeLowStockThresholds, listLowStock } from "../server/db/queries";

const r = recomputeLowStockThresholds();
const low = listLowStock();
console.log("Recomputed low-stock thresholds:", JSON.stringify(r));
console.log(`Low-stock items now: ${low.length}`);
