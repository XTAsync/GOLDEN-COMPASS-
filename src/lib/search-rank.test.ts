import { describe, expect, it } from "vitest";
import { rankSymbol, rankSymbols } from "./search-rank";
import type { SymbolEntry } from "./symbols";

const e = (symbol: string, name: string): SymbolEntry => ({ symbol, name, exchange: "NSE" });
const data = [
  e("SAFARICOM", "Safaricom PLC"),
  e("KCB", "KCB Group"),
  e("CAR", "Car and General"),
  e("EQTY", "Equity Group"),
  e("SCAN", "Oscar Holdings"),
  e("ABC", "Absa Car Rentals"),
];

describe("rankSymbol", () => {
  it("scores tiers", () => {
    expect(rankSymbol(e("KCB", "x"), "kcb")).toBe(0);
    expect(rankSymbol(e("KCBX", "x"), "kcb")).toBe(1);
    expect(rankSymbol(e("ZZZ", "Big Kcb Corp"), "kcb")).toBe(2);
    expect(rankSymbol(e("ZZZ", "Bigkcb"), "kcb")).toBe(3);
    expect(rankSymbol(e("ZZZ", "Other"), "kcb")).toBeNull();
    expect(rankSymbol(e("KCB", "x"), "  ")).toBeNull();
  });
});

describe("rankSymbols", () => {
  it("orders exact > prefix > word prefix > substring", () => {
    expect(rankSymbols(data, "car").map((x) => x.symbol)).toEqual(["CAR", "ABC", "SCAN"]);
  });
  it("symbol prefix beats name word prefix", () => {
    expect(rankSymbols(data, "sa").map((x) => x.symbol)[0]).toBe("SAFARICOM");
  });
  it("empty query returns head, respects limit", () => {
    expect(rankSymbols(data, "", 2)).toHaveLength(2);
    expect(rankSymbols(data, "e", 1)).toHaveLength(1);
  });
  it("is stable within a tier", () => {
    const r = rankSymbols([e("AB1", "x"), e("AB2", "y")], "ab");
    expect(r.map((x) => x.symbol)).toEqual(["AB1", "AB2"]);
  });
});
