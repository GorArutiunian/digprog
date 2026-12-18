import { plans, type Plan, type PlanId } from "../data";

/** End of January 31, US Eastern time. */
export const SALE_ENDS_AT = Date.parse("2027-02-01T04:59:59Z");
export const SALE_ENDS_LABEL = "January 31";

export function saleActive(now = Date.now()) {
  return now <= SALE_ENDS_AT;
}

export function findPlan(id: string | null | undefined): Plan | undefined {
  return plans.find((p) => p.id === id);
}

export function planName(id: string | null | undefined) {
  return findPlan(id)?.name ?? null;
}

/** What the buyer pays today, and the regular price when a sale is on. */
export function planPricing(plan: Plan, now = Date.now()) {
  const sale = saleActive(now);
  const today = sale ? plan.salePrice : plan.price;
  return {
    sale,
    today,
    regular: plan.price,
    saved: sale ? plan.price - plan.salePrice : 0,
    savedPercent: sale ? Math.round(((plan.price - plan.salePrice) / plan.price) * 100) : 0,
  };
}

export const formatUsd = (dollars: number) => `$${dollars}`;

const PRICE_IDS: Record<PlanId, { regular?: string; sale?: string }> = {
  basic: { regular: import.meta.env.VITE_PADDLE_PRICE_BASIC, sale: import.meta.env.VITE_PADDLE_PRICE_BASIC_NY },
  pro: { regular: import.meta.env.VITE_PADDLE_PRICE_PRO, sale: import.meta.env.VITE_PADDLE_PRICE_PRO_NY },
  "pro-plus": {
    regular: import.meta.env.VITE_PADDLE_PRICE_PRO_PLUS,
    sale: import.meta.env.VITE_PADDLE_PRICE_PRO_PLUS_NY,
  },
};

/** The Paddle price to charge for a plan right now, or undefined when payments are not configured. */
export function paddlePriceId(id: PlanId, now = Date.now()) {
  const ids = PRICE_IDS[id];
  return saleActive(now) ? ids.sale : ids.regular;
}

const RANK: Record<PlanId, number> = { basic: 1, pro: 2, "pro-plus": 3 };

/** True when an account on `owned` already has everything `wanted` includes. */
export function ownsPlan(owned: string | null | undefined, wanted: PlanId) {
  const have = findPlan(owned);
  return Boolean(have && RANK[have.id] >= RANK[wanted]);
}
