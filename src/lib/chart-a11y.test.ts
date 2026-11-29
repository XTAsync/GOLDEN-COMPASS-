import { describe, expect, it } from "vitest";
import { formatBarDate, summarizeCandles } from "./chart-a11y";

const bars = [
  { t: 1767225600, o: 100, h: 110, l: 95, c: 105, v: 10 },
  { t: 1767312000, o: 105, h: 120, l: 100, c: 115, v: 20 },
];

describe("chart-a11y", () => {
  it("formats dates in UTC", () => {
    expect(formatBarDate(1767225600, false)).toBe("2026-01-01");
    expect(formatBarDate(1767225600, true)).toBe("2026-01-01 00:00 UTC");
  });
  it("summarises a rising series", () => {
    expect(summarizeCandles(bars, "KES", "1M")).toBe(
      "Candlestick chart, 1M timeframe, 2 candles from 2026-01-01 to 2026-01-02. " +
        "Price rose KES 15 (15.00%), from an open of KES 100 to a close of KES 115. " +
        "Range: low KES 95, high KES 120.",
    );
  });
  it("describes falling, flat and empty series", () => {
    expect(summarizeCandles([{ ...bars[0], c: 90 }], "KES", "1D")).toContain("fell KES 10");
    expect(summarizeCandles([{ ...bars[0], c: 100 }], "KES", "1D")).toContain("was unchanged");
    expect(summarizeCandles([], "KES", "1D")).toBe("No 1D price data available.");
  });
});
