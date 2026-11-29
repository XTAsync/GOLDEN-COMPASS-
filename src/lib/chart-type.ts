import type { ClientBar } from "@/lib/candles-client";

export type ChartType = "candlestick" | "line" | "area";
export const CHART_TYPES: ChartType[] = ["candlestick", "line", "area"];
export const CHART_TYPE_LABELS: Record<ChartType, string> = {
  candlestick: "Candles",
  line: "Line",
  area: "Area",
};

export interface SeriesPoint {
  t: number;
  v: number;
}

export type ChartSeries =
  { type: "candlestick"; bars: ClientBar[] } | { type: "line" | "area"; points: SeriesPoint[] };

/** Map OHLC candles to the data each chart type draws (line/area use the close). */
export function mapCandlesToChartType(bars: ClientBar[], type: ChartType): ChartSeries {
  if (type === "candlestick") return { type, bars };
  return { type, points: bars.map((b) => ({ t: b.t, v: b.c })) };
}

/** Price extent the y-axis must cover: high/low for candles, closes otherwise. */
export function priceExtent(bars: ClientBar[], type: ChartType): { min: number; max: number } {
  if (type === "candlestick") {
    return { min: Math.min(...bars.map((b) => b.l)), max: Math.max(...bars.map((b) => b.h)) };
  }
  return { min: Math.min(...bars.map((b) => b.c)), max: Math.max(...bars.map((b) => b.c)) };
}

/** SVG polyline points string for a series, given x/y scale functions. */
export function pointsToPolyline(
  points: SeriesPoint[],
  x: (i: number) => number,
  y: (v: number) => number,
): string {
  return points.map((p, i) => `${x(i)},${y(p.v)}`).join(" ");
}

/** Closed polygon points for an area fill down to `baseline`. Empty for no points. */
export function pointsToArea(
  points: SeriesPoint[],
  x: (i: number) => number,
  y: (v: number) => number,
  baseline: number,
): string {
  if (!points.length) return "";
  const last = points.length - 1;
  return `${x(0)},${baseline} ${pointsToPolyline(points, x, y)} ${x(last)},${baseline}`;
}
