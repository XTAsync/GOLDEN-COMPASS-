// Pure data-prep for the chart indicator panel. No I/O, no React.
import { bollinger, ema, macd, rsi, sma, type MacdResult, type Series } from "./indicators";

export const INDICATOR_KEYS = ["sma", "ema", "bollinger", "rsi", "macd"] as const;
export type IndicatorKey = (typeof INDICATOR_KEYS)[number];
export type IndicatorToggles = Record<IndicatorKey, boolean>;

export const INDICATOR_LABELS: Record<IndicatorKey, string> = {
  sma: "SMA 20",
  ema: "EMA 20",
  bollinger: "Bollinger 20,2",
  rsi: "RSI 14",
  macd: "MACD 12,26,9",
};

export const NO_INDICATORS: IndicatorToggles = {
  sma: false,
  ema: false,
  bollinger: false,
  rsi: false,
  macd: false,
};

export interface OverlayLine {
  id: string;
  key: IndicatorKey;
  label: string;
  series: Series;
}

export interface IndicatorData {
  overlays: OverlayLine[];
  rsi: Series | null;
  macd: MacdResult | null;
}

/** Compute only the indicators that are switched on. */
export function buildIndicatorData(closes: number[], on: IndicatorToggles): IndicatorData {
  const overlays: OverlayLine[] = [];
  if (on.sma) overlays.push({ id: "sma20", key: "sma", label: "SMA 20", series: sma(closes, 20) });
  if (on.ema) overlays.push({ id: "ema20", key: "ema", label: "EMA 20", series: ema(closes, 20) });
  if (on.bollinger) {
    const b = bollinger(closes, 20, 2);
    overlays.push(
      { id: "bb-upper", key: "bollinger", label: "Bollinger upper", series: b.upper },
      { id: "bb-middle", key: "bollinger", label: "Bollinger middle", series: b.middle },
      { id: "bb-lower", key: "bollinger", label: "Bollinger lower", series: b.lower },
    );
  }
  return {
    overlays,
    rsi: on.rsi ? rsi(closes, 14) : null,
    macd: on.macd ? macd(closes, 12, 26, 9) : null,
  };
}

/**
 * Split a series into contiguous runs (breaking at null/non-finite values) and
 * return one SVG `points` string per run.
 */
export function seriesToSegments(
  series: Series,
  xOf: (i: number) => number,
  yOf: (v: number) => number,
): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length >= 2) out.push(cur.join(" "));
    cur = [];
  };
  series.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) flush();
    else cur.push(`${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`);
  });
  flush();
  return out;
}

/** Largest absolute finite value across series (never zero). */
export function maxAbs(...all: Series[]): number {
  let m = 0;
  for (const s of all) {
    for (const v of s) if (v !== null && Number.isFinite(v)) m = Math.max(m, Math.abs(v));
  }
  return m || 1e-9;
}
