import { describe, expect, it } from "vitest";
import {
  cleanExchange,
  orderToRow,
  parseLegacyPosition,
  positionFromRow,
  positionToRow,
} from "./demo-store";

describe("demo-store", () => {
  it("reads numeric strings from the database", () => {
    expect(positionFromRow({ quantity: 5, avg_cost: "15.5000", realized_pnl: "12.50" })).toEqual({
      quantity: 5,
      avgCost: 15.5,
      realizedPnl: 12.5,
    });
    expect(positionFromRow(null)).toBeNull();
    expect(positionFromRow({ quantity: "x", avg_cost: 1, realized_pnl: 0 })).toBeNull();
  });
  it("normalises symbol and exchange when writing", () => {
    const row = positionToRow("u1", " scom ", "", { quantity: 1, avgCost: 2, realizedPnl: 0 });
    expect(row.symbol).toBe("SCOM");
    expect(row.exchange).toBe("GLOBAL");
    expect(cleanExchange("nse")).toBe("NSE");
  });
  it("stores a limit price only for limit orders", () => {
    const market = orderToRow(
      "u1",
      "scom",
      "NSE",
      { side: "buy", type: "market", quantity: 3 },
      10,
    );
    expect(market.limit_price).toBeNull();
    const limit = orderToRow(
      "u1",
      "scom",
      "NSE",
      { side: "sell", type: "limit", quantity: 3, limitPrice: 12 },
      12.5,
    );
    expect(limit.limit_price).toBe(12);
    expect(limit.fill_price).toBe(12.5);
    expect(limit.order_type).toBe("limit");
  });
  it("parses and rejects legacy local positions", () => {
    expect(parseLegacyPosition('{"quantity":2,"avgCost":5,"realizedPnl":1}')).toEqual({
      quantity: 2,
      avgCost: 5,
      realizedPnl: 1,
    });
    expect(parseLegacyPosition("not json")).toBeNull();
    expect(parseLegacyPosition('{"quantity":"2"}')).toBeNull();
    expect(parseLegacyPosition(null)).toBeNull();
  });
});
