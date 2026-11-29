import { describe, expect, it } from "vitest";
import type { ClientBar } from "@/lib/candles-client";
import {
  CHART_TYPES,
  mapCandlesToChartType,
  pointsToArea,
  pointsToPolyline,
  priceExtent,
} from "./chart-type";

const bars: ClientBar[] = [
  { t: 1, o: 10, h: 14, l: 9, c: 12, v: 100 },
  { t: 2, o: 12, h: 13, l: 8, c: 9, v: 200 },
  { t: 3, o: 9, h: 15, l: 9, c: 11, v: 300 },
];

describe("chart-type", () => {
  it("lists all three types", () => {
    expect(CHART_TYPES).toEqual(["candlestick", "line", "area"]);
  });

  it("passes candles through for candlestick", () => {
    const s = mapCandlesToChartType(bars, "candlestick");
    expect(s).toEqual({ type: "candlestick", bars });
  });

  it("maps to close-price points for line and area", () => {
    for (const type of ["line", "area"] as const) {
      const s = mapCandlesToChartType(bars, type);
      expect(s).toEqual({
        type,
        points: [
          { t: 1, v: 12 },
          { t: 2, v: 9 },
          { t: 3, v: 11 },
        ],
      });
    }
  });

  it("handles empty input", () => {
    expect(mapCandlesToChartType([], "line")).toEqual({ type: "line", points: [] });
    expect(
      pointsToArea(
        [],
        (i) => i,
        (v) => v,
        5,
      ),
    ).toBe("");
  });

  it("computes extents per type", () => {
    expect(priceExtent(bars, "candlestick")).toEqual({ min: 8, max: 15 });
    expect(priceExtent(bars, "line")).toEqual({ min: 9, max: 12 });
    expect(priceExtent(bars, "area")).toEqual({ min: 9, max: 12 });
  });

  it("builds polyline and closed area points", () => {
    const pts = [
      { t: 1, v: 2 },
      { t: 2, v: 4 },
    ];
    const x = (i: number) => i * 10;
    const y = (v: number) => 100 - v;
    expect(pointsToPolyline(pts, x, y)).toBe("0,98 10,96");
    expect(pointsToArea(pts, x, y, 100)).toBe("0,100 0,98 10,96 10,100");
  });
});
