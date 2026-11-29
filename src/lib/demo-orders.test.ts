import { describe, expect, it } from "vitest";
import {
  DEMO_LABEL,
  EMPTY_DEMO_POSITION,
  applyDemoFill,
  deriveDemoPnl,
  fillDemoOrder,
  validateDemoOrder,
} from "./demo-orders";

describe("validateDemoOrder", () => {
  it("requires whole positive shares", () => {
    expect(validateDemoOrder({ side: "buy", type: "market", quantity: 1.5 })).not.toBeNull();
    expect(validateDemoOrder({ side: "buy", type: "market", quantity: 0 })).not.toBeNull();
    expect(validateDemoOrder({ side: "buy", type: "market", quantity: -2 })).not.toBeNull();
    expect(validateDemoOrder({ side: "buy", type: "market", quantity: 10 })).toBeNull();
  });
  it("requires a limit price on limit orders", () => {
    expect(validateDemoOrder({ side: "buy", type: "limit", quantity: 1 })).not.toBeNull();
    expect(
      validateDemoOrder({ side: "buy", type: "limit", quantity: 1, limitPrice: 0 }),
    ).not.toBeNull();
    expect(
      validateDemoOrder({ side: "buy", type: "limit", quantity: 1, limitPrice: 5 }),
    ).toBeNull();
  });
});

describe("fillDemoOrder", () => {
  it("fills market orders at the price", () => {
    const f = fillDemoOrder({ side: "buy", type: "market", quantity: 10 }, 20);
    expect(f).toMatchObject({ status: "filled", price: 20, quantity: 10, label: DEMO_LABEL });
  });
  it("fills a marketable buy limit at market price, else pends", () => {
    const o = { side: "buy", type: "limit", quantity: 5, limitPrice: 20 } as const;
    expect(fillDemoOrder(o, 19)).toMatchObject({ status: "filled", price: 19 });
    expect(fillDemoOrder(o, 20)).toMatchObject({ status: "filled", price: 20 });
    expect(fillDemoOrder(o, 21)).toMatchObject({ status: "pending", label: DEMO_LABEL });
  });
  it("fills a marketable sell limit, else pends", () => {
    const o = { side: "sell", type: "limit", quantity: 5, limitPrice: 20 } as const;
    expect(fillDemoOrder(o, 21)).toMatchObject({ status: "filled", price: 21 });
    expect(fillDemoOrder(o, 19)).toMatchObject({ status: "pending" });
  });
  it("rejects bad input and bad prices", () => {
    expect(fillDemoOrder({ side: "buy", type: "market", quantity: 1.2 }, 10).status).toBe(
      "rejected",
    );
    expect(fillDemoOrder({ side: "buy", type: "market", quantity: 1 }, 0).status).toBe("rejected");
    expect(fillDemoOrder({ side: "buy", type: "market", quantity: 1 }, NaN).status).toBe(
      "rejected",
    );
  });
});

describe("applyDemoFill and deriveDemoPnl", () => {
  it("computes weighted average cost across buys", () => {
    const a = applyDemoFill(EMPTY_DEMO_POSITION, "buy", { price: 10, quantity: 10 });
    if (!a.ok) throw new Error("expected ok");
    const b = applyDemoFill(a.position, "buy", { price: 20, quantity: 10 });
    if (!b.ok) throw new Error("expected ok");
    expect(b.position).toEqual({ quantity: 20, avgCost: 15, realizedPnl: 0 });
    expect(b.label).toBe(DEMO_LABEL);
  });
  it("realises P&L on sells and keeps average cost", () => {
    const s = applyDemoFill({ quantity: 20, avgCost: 15, realizedPnl: 0 }, "sell", {
      price: 18,
      quantity: 5,
    });
    if (!s.ok) throw new Error("expected ok");
    expect(s.realizedDelta).toBe(15);
    expect(s.position).toEqual({ quantity: 15, avgCost: 15, realizedPnl: 15 });
  });
  it("resets average cost when fully sold", () => {
    const s = applyDemoFill({ quantity: 2, avgCost: 10, realizedPnl: 0 }, "sell", {
      price: 8,
      quantity: 2,
    });
    if (!s.ok) throw new Error("expected ok");
    expect(s.position).toEqual({ quantity: 0, avgCost: 0, realizedPnl: -4 });
  });
  it("rejects overselling and invalid fills", () => {
    const over = applyDemoFill({ quantity: 1, avgCost: 10, realizedPnl: 0 }, "sell", {
      price: 10,
      quantity: 2,
    });
    expect(over.ok).toBe(false);
    expect(applyDemoFill(EMPTY_DEMO_POSITION, "buy", { price: 10, quantity: 0.5 }).ok).toBe(false);
  });
  it("derives P&L", () => {
    const p = deriveDemoPnl({ quantity: 10, avgCost: 10, realizedPnl: 5 }, 12);
    expect(p).toMatchObject({
      marketValue: 120,
      costBasis: 100,
      unrealizedPnl: 20,
      unrealizedPct: 20,
      realizedPnl: 5,
      totalPnl: 25,
      label: DEMO_LABEL,
    });
  });
  it("handles an empty position", () => {
    const p = deriveDemoPnl(EMPTY_DEMO_POSITION, 12);
    expect(p.unrealizedPct).toBeNull();
    expect(p.totalPnl).toBe(0);
  });
});
