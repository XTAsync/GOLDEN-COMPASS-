import type { ClientBar } from "@/lib/candles-client";

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** UTC date (YYYY-MM-DD), with HH:MM appended for intraday ranges. */
export function formatBarDate(t: number, intraday: boolean): string {
  const iso = new Date(t * 1000).toISOString();
  return intraday ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : iso.slice(0, 10);
}

/** One-sentence plain-language summary of a candle series for screen readers. */
export function summarizeCandles(
  bars: ClientBar[],
  currency: string,
  range: string,
  intraday = false,
): string {
  if (bars.length === 0) return `No ${range} price data available.`;
  const first = bars[0];
  const last = bars[bars.length - 1];
  const high = Math.max(...bars.map((b) => b.h));
  const low = Math.min(...bars.map((b) => b.l));
  const change = last.c - first.o;
  const pct = first.o ? (Math.abs(change) / first.o) * 100 : 0;
  const move =
    change === 0
      ? "was unchanged"
      : `${change > 0 ? "rose" : "fell"} ${currency} ${fmt(Math.abs(change))} (${pct.toFixed(2)}%)`;
  return (
    `Candlestick chart, ${range} timeframe, ${bars.length} candles from ` +
    `${formatBarDate(first.t, intraday)} to ${formatBarDate(last.t, intraday)}. ` +
    `Price ${move}, from an open of ${currency} ${fmt(first.o)} to a close of ${currency} ${fmt(last.c)}. ` +
    `Range: low ${currency} ${fmt(low)}, high ${currency} ${fmt(high)}.`
  );
}
