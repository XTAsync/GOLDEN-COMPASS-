import { describe, expect, it } from "vitest";
import { brokerChoices, brokerName } from "./choices";
import type { BrokerManifest } from "./registry";

const m = (o: Partial<BrokerManifest>): BrokerManifest => ({
  id: "x",
  name: "X",
  broker_type: "KE_stock",
  exchanges: ["NSE"],
  currency: "KES",
  supports_orders: true,
  simulated: false,
  status: "active",
  ...o,
});

describe("broker choices", () => {
  it("leaves out quote-only providers and lists active before planned", () => {
    const list = brokerChoices([
      m({ id: "plan", status: "planned" }),
      m({ id: "quotes", supports_orders: false }),
      m({ id: "live" }),
    ]);
    expect(list.map((b) => b.id)).toEqual(["live", "plan"]);
    expect(list[1].available).toBe(false);
    expect(list[1].note).toBe("Coming soon");
  });
  it("marks the sandbox as practice only", () => {
    const sandbox = brokerChoices().find((b) => b.id === "mock");
    expect(sandbox?.simulated).toBe(true);
    expect(sandbox?.note).toMatch(/no real money/i);
  });
  it("real registry: mystocks selectable, genghis coming soon, finnhub absent", () => {
    const list = brokerChoices();
    expect(list.find((b) => b.id === "mystocks")?.available).toBe(true);
    expect(list.find((b) => b.id === "genghis")?.available).toBe(false);
    expect(list.find((b) => b.id === "finnhub")).toBeUndefined();
  });
  it("lists Capital.com and Exness as not yet selectable, after the usable brokers", () => {
    const list = brokerChoices();
    for (const id of ["capital_com", "exness"]) {
      const b = list.find((x) => x.id === id);
      expect(b?.available).toBe(false);
      expect(b?.note).toBe("Coming soon");
    }
    const firstUnavailable = list.findIndex((b) => !b.available);
    expect(list.slice(firstUnavailable).every((b) => !b.available)).toBe(true);
  });
  it("names unknown ids as-is", () => {
    expect(brokerName("mystocks")).toBe("mystocks.africa");
    expect(brokerName("other")).toBe("other");
    expect(brokerName(null)).toBe("Broker");
  });
});
