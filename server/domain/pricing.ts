export const STAGNANT_DAYS = 45;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function daysSince(dateStr: string, now = new Date()): number {
  const d = new Date(dateStr + "T00:00:00Z");
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / 86400000));
}

// Discount band by stagnation age (basis for the agent's decision).
export function discountForDays(days: number): number {
  if (days >= 121) return 0.3;
  if (days >= 76) return 0.2;
  if (days >= 45) return 0.1;
  return 0.05;
}

export type PriceProposal = {
  newPrice: number;
  discountPct: number;
  aboveCost: boolean;
  floored: boolean;
};

// HARD RULE: never propose a price <= cost. If the band would breach cost, clamp just above cost.
export function proposePrice(cost: number, selling: number, days: number): PriceProposal {
  const bandPct = discountForDays(days);
  let newPrice = round2(selling * (1 - bandPct));
  const minAllowed = round2(cost + 0.01);
  let floored = false;
  if (newPrice < minAllowed) {
    newPrice = Math.min(selling, minAllowed);
    floored = true;
  }
  const aboveCost = newPrice > cost;
  const discountPct = round2((1 - newPrice / selling) * 100);
  return { newPrice: round2(newPrice), discountPct, aboveCost, floored };
}