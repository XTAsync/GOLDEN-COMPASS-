import type { DemoOrder, DemoPosition } from "./demo-orders";

/** Row shapes as PostgREST returns them: numeric columns can arrive as strings. */
export type DemoPositionRow = {
  quantity: number | string;
  avg_cost: number | string;
  realized_pnl: number | string;
};

export type DemoOrderRow = {
  id: string;
  symbol: string;
  exchange: string;
  side: "buy" | "sell";
  order_type: "market" | "limit";
  quantity: number;
  limit_price: number | string | null;
  fill_price: number | string;
  created_at: string;
};

export const cleanSymbol = (s: string) => s.trim().toUpperCase();
export const cleanExchange = (e: string | null | undefined) =>
  (e?.trim() || "GLOBAL").toUpperCase();

export function positionFromRow(row: DemoPositionRow | null | undefined): DemoPosition | null {
  if (!row) return null;
  const quantity = Number(row.quantity);
  const avgCost = Number(row.avg_cost);
  const realizedPnl = Number(row.realized_pnl);
  if (![quantity, avgCost, realizedPnl].every(Number.isFinite)) return null;
  return { quantity, avgCost, realizedPnl };
}

export function positionToRow(userId: string, symbol: string, exchange: string, p: DemoPosition) {
  return {
    user_id: userId,
    symbol: cleanSymbol(symbol),
    exchange: cleanExchange(exchange),
    quantity: p.quantity,
    avg_cost: p.avgCost,
    realized_pnl: p.realizedPnl,
    updated_at: new Date().toISOString(),
  };
}

export function orderToRow(
  userId: string,
  symbol: string,
  exchange: string,
  order: DemoOrder,
  fillPrice: number,
) {
  return {
    user_id: userId,
    symbol: cleanSymbol(symbol),
    exchange: cleanExchange(exchange),
    side: order.side,
    order_type: order.type,
    quantity: order.quantity,
    limit_price: order.type === "limit" ? (order.limitPrice ?? null) : null,
    fill_price: fillPrice,
  };
}

/** Local-storage position written by the first version of the panel (before T31). */
export function parseLegacyPosition(raw: string | null): DemoPosition | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<DemoPosition>;
    const ok = [p.quantity, p.avgCost, p.realizedPnl].every(
      (n) => typeof n === "number" && Number.isFinite(n),
    );
    return ok ? (p as DemoPosition) : null;
  } catch {
    return null;
  }
}
