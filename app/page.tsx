import { searchStagnant, listActions, countProducts, countStagnant, frozenCash, categoryBreakdown, listAudit, countLowStock, salesToday, listLowStock } from "@/server/db/queries";
import { DashboardView } from "@/components/DashboardView";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const total = countProducts();
  const stagnant = countStagnant(45);
  const frozen = frozenCash(45);
  const pending = listActions("pending");
  const published = listActions("published");
  const top = searchStagnant({ minDays: 45, limit: 6 });
  const cats = categoryBreakdown();
  const activity = listAudit().slice(0, 8);
  const lowStock = countLowStock();
  const sales = salesToday();
  const low = listLowStock().slice(0, 5);

  return (
    <DashboardView
      total={total}
      stagnant={stagnant}
      frozen={frozen}
      pendingCount={pending.length}
      publishedCount={published.length}
      lowStockCount={lowStock}
      salesUnits={sales.units}
      lowStockItems={low.map((p) => ({ id: p.id, name: p.name, stockQty: p.stockQty, lowStockThreshold: p.lowStockThreshold }))}
      top={top.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        costPrice: p.costPrice,
        sellingPrice: p.sellingPrice,
        stockQty: p.stockQty,
        lastSoldDate: p.lastSoldDate,
        mediaAssetPath: p.mediaAssetPath,
      }))}
      cats={cats.map((c) => ({ category: c.category, total: c.total, stagnant: c.stagnant, frozen: c.frozen }))}
      activity={activity.map((a) => ({ id: a.id, event: a.event, createdAt: a.createdAt }))}
    />
  );
}
