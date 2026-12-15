// Velocity-based restock model.
//
// A product is "low stock" when stockQty <= lowStockThreshold, but the threshold is
// no longer a flat number: it is derived from how fast the item actually sells.
//
//   threshold = max( categoryMin, ceil(avgDailySales × LEAD_TIME_DAYS) )   (capped)
//
// avgDailySales is measured from real sale movements over a rolling window, so a
// fast mover keeps more safety stock than a slow one, and categories that matter
// (e.g. cosmetics) keep a higher floor than others.

export const LEAD_TIME_DAYS = 14; // days to replenish from a supplier (reorder lead time)
export const VELOCITY_WINDOW_DAYS = 60; // rolling window used to measure sales speed
export const MAX_THRESHOLD = 60; // never demand more than this many units as safety stock

// Per-category minimum safety stock (used when there is little/no sales history).
const CATEGORY_MIN: Record<string, number> = {
  "ملابس": 5,
  "إلكترونيات": 3,
  "تجميل": 6,
  clothing: 5,
  electronics: 3,
  cosmetics: 6,
  beauty: 6,
};
const DEFAULT_MIN = 5;

export function categoryMinThreshold(category: string): number {
  return CATEGORY_MIN[category] ?? DEFAULT_MIN;
}

export function recommendedThreshold(category: string, avgDailySales: number): number {
  const min = categoryMinThreshold(category);
  const demand = Math.ceil(Math.max(0, avgDailySales) * LEAD_TIME_DAYS);
  return Math.min(MAX_THRESHOLD, Math.max(min, demand));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}