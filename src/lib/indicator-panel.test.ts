import { describe, expect, it } from "vitest";
import { buildIndicatorData, maxAbs, NO_INDICATORS, seriesToSegments } from "./indicator-panel";

const closes = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 3) * 5 + i * 0.1);

describe("buildIndicatorData", () => {
  it("returns nothing when all toggles are off", () => {
    expect(buildIndicatorData(closes, NO_INDICATORS)).toEqual({
      overlays: [],
      rsi: null,
      macd: null,
    });
  });
  it("builds only the enabled indicators, aligned to input", () => {
    const d = buildIndicatorData(closes, { ...NO_INDICATORS, sma: true, rsi: true });
    expect(d.overlays.map((o) => o.id)).toEqual(["sma20"]);
    expect(d.overlays[0].series).toHaveLength(closes.length);
    expect(d.rsi).toHaveLength(closes.length);
    expect(d.macd).toBeNull();
  });
  it("bollinger adds three bands with upper above lower", () => {
    const d = buildIndicatorData(closes, { ...NO_INDICATORS, bollinger: true });
    expect(d.overlays).toHaveLength(3);
    const [u, , l] = d.overlays.map((o) => o.series);
    expect(u[40] as number).toBeGreaterThan(l[40] as number);
  });
  it("macd produces aligned series", () => {
    const d = buildIndicatorData(closes, { ...NO_INDICATORS, macd: true });
    expect(d.macd?.histogram).toHaveLength(closes.length);
  });
  it("handles empty input", () => {
    const all = { sma: true, ema: true, bollinger: true, rsi: true, macd: true };
    const d = buildIndicatorData([], all);
    expect(d.overlays.every((o) => o.series.length === 0)).toBe(true);
  });
});

describe("seriesToSegments", () => {
  const x = (i: number) => i * 10;
  const y = (v: number) => v;
  it("breaks runs at nulls and drops single points", () => {
    expect(seriesToSegments([null, 1, 2, null, 3, null, 4, 5], x, y)).toEqual([
      "10.00,1.00 20.00,2.00",
      "60.00,4.00 70.00,5.00",
    ]);
  });
  it("returns empty for all-null", () => {
    expect(seriesToSegments([null, null], x, y)).toEqual([]);
  });
});

describe("maxAbs", () => {
  it("ignores nulls and never returns zero", () => {
    expect(maxAbs([null, -3, 2], [1])).toBe(3);
    expect(maxAbs([null])).toBeGreaterThan(0);
  });
});
