/**
 * Demo order engine. Pure functions only: no DB, no network, no clock.
 * Everything here is SIMULATED practice trading with no real money, no broker
 * and no market access. Every result carries `label: DEMO_LABEL`.
 */

export const DEMO_LABEL = "Demo / simulated" as const;

export type DemoSide = "buy" | "sell";
export type DemoOrderType = "market" | "limit";

export type DemoOrder = {
  side: DemoSide;
  type: DemoOrderType;
  /** Whole shares only. */
  quantity: number;
  /** Required for limit orders. */
  limitPrice?: number;
};

export type DemoPosition = {
  quantity: number;
  /** Weighted average cost per share of the open quantity. */
  avgCost: number;
  /** Cumulative realised P&L from sells on this position. */
  realizedPnl: number;
};

export const EMPTY_DEMO_POSITION: DemoPosition = { quantity: 0, avgCost: 0, realizedPnl: 0 };

export type DemoFill =
  | { status: "filled"; price: number; quantity: number; label: typeof DEMO_LABEL }
  | { status: "pending"; reason: string; label: typeof DEMO_LABEL }
  | { status: "rejected"; reason: string; label: typeof DEMO_LABEL };

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const isPrice = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** Validate an order shape. Returns an error message, or null when valid. */
export function validateDemoOrder(order: DemoOrder): string | null {
  if (order.side !== "buy" && order.side !== "sell") return "Invalid side.";
  if (order.type !== "market" && order.type !== "limit") return "Invalid order type.";
  if (!Number.isInteger(order.quantity) || order.quantity <= 0) {
    return "Quantity must be a whole number of shares, at least 1.";
  }
  if (order.type === "limit" && !isPrice(order.limitPrice)) {
    return "A limit order needs a positive limit price.";
  }
  return null;
}

/**
 * Decide whether a demo order fills against the current simulated price.
 * Market orders fill at the price. Limit orders fill only when marketable
 * (buy: price <= limit, sell: price >= limit) and fill at the market price
 * (price improvement), otherwise stay pending.
 */
export function fillDemoOrder(order: DemoOrder, marketPrice: number): DemoFill {
  const label = DEMO_LABEL;
  const invalid = validateDemoOrder(order);
  if (invalid) return { status: "rejected", reason: invalid, label };
  if (!isPrice(marketPrice)) {
    return { status: "rejected", reason: "No valid simulated price available.", label };
  }
  if (order.type === "limit") {
    const limit = order.limitPrice as number;
    const marketable = order.side === "buy" ? marketPrice <= limit : marketPrice >= limit;
    if (!marketable) return { status: "pending", reason: "Limit price not reached.", label };
  }
  return { status: "filled", price: round2(marketPrice), quantity: order.quantity, label };
}

export type ApplyResult =
  | { ok: true; position: DemoPosition; realizedDelta: number; label: typeof DEMO_LABEL }
  | { ok: false; reason: string; label: typeof DEMO_LABEL };

/**
 * Apply a filled demo order to a position. Buys update the weighted average
 * cost; sells realise P&L against it. Selling more than held is rejected
 * (no shorting).
 */
export function applyDemoFill(
  position: DemoPosition,
  side: DemoSide,
  fill: { price: number; quantity: number },
): ApplyResult {
  const label = DEMO_LABEL;
  if (!Number.isInteger(fill.quantity) || fill.quantity <= 0 || !isPrice(fill.price)) {
    return { ok: false, reason: "Invalid fill.", label };
  }
  if (side === "buy") {
    const qty = position.quantity + fill.quantity;
    const avgCost = (position.quantity * position.avgCost + fill.quantity * fill.price) / qty;
    return {
      ok: true,
      position: { quantity: qty, avgCost: round2(avgCost), realizedPnl: position.realizedPnl },
      realizedDelta: 0,
      label,
    };
  }
  if (fill.quantity > position.quantity) {
    return { ok: false, reason: "Cannot sell more shares than held.", label };
  }
  const realizedDelta = round2((fill.price - position.avgCost) * fill.quantity);
  const qty = position.quantity - fill.quantity;
  return {
    ok: true,
    position: {
      quantity: qty,
      avgCost: qty === 0 ? 0 : position.avgCost,
      realizedPnl: round2(position.realizedPnl + realizedDelta),
    },
    realizedDelta,
    label,
  };
}

export type DemoPnl = {
  marketValue: number;
  costBasis: number;
  unrealizedPnl: number;
  /** Percent of cost basis; null when there is no open position. */
  unrealizedPct: number | null;
  realizedPnl: number;
  totalPnl: number;
  label: typeof DEMO_LABEL;
};

/** Derive P&L for a position at a simulated price. */
export function deriveDemoPnl(position: DemoPosition, marketPrice: number): DemoPnl {
  const price = isPrice(marketPrice) ? marketPrice : 0;
  const marketValue = round2(position.quantity * price);
  const costBasis = round2(position.quantity * position.avgCost);
  const unrealizedPnl = round2(marketValue - costBasis);
  return {
    marketValue,
    costBasis,
    unrealizedPnl,
    unrealizedPct: costBasis > 0 ? round2((unrealizedPnl / costBasis) * 100) : null,
    realizedPnl: position.realizedPnl,
    totalPnl: round2(unrealizedPnl + position.realizedPnl),
    label: DEMO_LABEL,
  };
}
