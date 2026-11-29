import { useId, useMemo, useState } from "react";
import type { ClientBar, CandleRange } from "@/lib/candles-client";
import { CANDLE_RANGES } from "@/lib/candles-client";
import { formatBarDate, summarizeCandles } from "@/lib/chart-a11y";
import {
  CHART_TYPES,
  CHART_TYPE_LABELS,
  mapCandlesToChartType,
  pointsToArea,
  pointsToPolyline,
  priceExtent,
  type ChartType,
} from "@/lib/chart-type";
import {
  buildIndicatorData,
  INDICATOR_KEYS,
  INDICATOR_LABELS,
  maxAbs,
  NO_INDICATORS,
  seriesToSegments,
  type IndicatorToggles,
} from "@/lib/indicator-panel";

interface Props {
  bars: ClientBar[];
  currency: string;
  range: CandleRange;
  onRangeChange: (r: CandleRange) => void;
  loading?: boolean;
  /** Provider message shown when a range has no real data. */
  unavailableReason?: string | null;
  height?: number;
  /** Height of the volume histogram beneath the price panel. */
  volumeHeight?: number;
}

const GAIN = "var(--gain)";
const LOSS = "var(--loss)";
const GOLD = "rgba(201,168,76,";

/**
 * Reusable compass-themed candlestick chart: green/red OHLC bodies, a volume
 * histogram, brass timeframe pills, and a drag/tap crosshair with tooltip.
 * Native SVG only — no external chart library, no TradingView palette.
 */
export function CandlestickChart({
  bars,
  currency,
  range,
  onRangeChange,
  loading = false,
  unavailableReason = null,
  height = 240,
  volumeHeight = 56,
}: Props) {
  const clipId = useId();
  const tableId = useId();
  const [hover, setHover] = useState<number | null>(null);
  const [on, setOn] = useState<IndicatorToggles>(NO_INDICATORS);
  const [chartType, setChartType] = useState<ChartType>("candlestick");
  const ind = useMemo(
    () =>
      buildIndicatorData(
        bars.map((b) => b.c),
        on,
      ),
    [bars, on],
  );

  const W = 640;
  const H = height;
  const VH = volumeHeight;

  const scales = useMemo(() => {
    if (bars.length < 2) return null;
    const { min, max } = priceExtent(bars, chartType);
    const range_ = max - min || 1;
    const maxVol = Math.max(...bars.map((b) => b.v), 1);
    return {
      min,
      max,
      maxVol,
      y: (v: number) => H - ((v - min) / range_) * (H * 0.9) - H * 0.05,
      vy: (v: number) => VH - (v / maxVol) * (VH - 4),
    };
  }, [bars, H, VH, chartType]);

  const slot = bars.length ? W / bars.length : W;
  const bodyW = Math.max(1.4, Math.min(slot * 0.62, 14));
  const active = hover != null ? bars[hover] : null;
  const fmt = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const fmtTime = (t: number) => {
    const d = new Date(t * 1000);
    return range === "1D" || range === "1W"
      ? d.toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };

  const onMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!bars.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = "touches" in e ? (e.touches[0]?.clientX ?? 0) : e.clientX;
    const ratio = (clientX - rect.left) / rect.width;
    const idx = Math.max(0, Math.min(bars.length - 1, Math.floor(ratio * bars.length)));
    setHover(idx);
  };

  const pills = (
    <div className="flex gap-2" style={{ marginBottom: 12 }}>
      {CANDLE_RANGES.map((r) => (
        <button
          key={r}
          onClick={() => onRangeChange(r)}
          aria-pressed={r === range}
          title={`Show the ${r} timeframe`}
          style={{
            flex: 1,
            padding: "8px 0",
            borderRadius: 999,
            fontSize: 12,
            cursor: "pointer",
            transition: "all 160ms ease",
            border: `1px solid ${r === range ? `${GOLD}0.55)` : `${GOLD}0.18)`}`,
            background: r === range ? "var(--gold-soft)" : "transparent",
            boxShadow: r === range ? "inset 0 1px 0 rgba(255,236,190,0.25)" : "none",
            color: r === range ? "var(--text-1)" : "var(--text-2)",
          }}
        >
          {r}
        </button>
      ))}
    </div>
  );

  const typeSwitch = (
    <div role="group" aria-label="Chart type" className="flex gap-2" style={{ marginBottom: 12 }}>
      {CHART_TYPES.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => setChartType(t)}
          aria-pressed={t === chartType}
          style={{
            flex: 1,
            padding: "6px 10px",
            borderRadius: 999,
            fontSize: 11,
            cursor: "pointer",
            border: `1px solid ${t === chartType ? `${GOLD}0.55)` : `${GOLD}0.18)`}`,
            background: t === chartType ? "var(--gold-soft)" : "transparent",
            color: t === chartType ? "var(--text-1)" : "var(--text-2)",
          }}
        >
          {CHART_TYPE_LABELS[t]}
        </button>
      ))}
    </div>
  );

  const toggles = (
    <div
      role="group"
      aria-label="Chart indicators"
      className="flex flex-wrap gap-2"
      style={{ marginBottom: 12 }}
    >
      {INDICATOR_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => setOn((p) => ({ ...p, [k]: !p[k] }))}
          aria-pressed={on[k]}
          aria-label={`${on[k] ? "Hide" : "Show"} ${INDICATOR_LABELS[k]}`}
          style={{
            padding: "6px 10px",
            borderRadius: 999,
            fontSize: 11,
            cursor: "pointer",
            border: `1px solid ${on[k] ? `${GOLD}0.55)` : `${GOLD}0.18)`}`,
            background: on[k] ? "var(--gold-soft)" : "transparent",
            color: on[k] ? "var(--text-1)" : "var(--text-2)",
          }}
        >
          {INDICATOR_LABELS[k]}
        </button>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div>
        {pills}
        <div
          className="skeleton w-full rounded-2xl"
          style={{ height: H }}
          aria-label="Loading chart"
        />
        <div className="skeleton w-full rounded-xl" style={{ height: VH, marginTop: 8 }} />
      </div>
    );
  }

  if (!scales || bars.length < 2) {
    return (
      <div>
        {pills}
        <div
          className="flex flex-col items-center justify-center text-center"
          style={{
            height: H,
            borderRadius: 16,
            border: `1px dashed ${GOLD}0.28)`,
            background: "var(--ink-3)",
            padding: 20,
          }}
        >
          <p className="tx-2" style={{ fontSize: 12 }}>
            No chart data
          </p>
          <p className="tx-3" style={{ fontSize: 12, marginTop: 8, maxWidth: 280 }}>
            {unavailableReason ?? `No ${range} price history available for this instrument.`}
          </p>
        </div>
      </div>
    );
  }

  const { y, vy, min, max } = scales;
  const intraday = range === "1D" || range === "1W";
  const summary = summarizeCandles(bars, currency, range, intraday);
  const series = mapCandlesToChartType(bars, chartType);
  const cxOf = (i: number) => i * slot + slot / 2;
  const SUB_H = 64;
  const OVERLAY_COLORS: Record<string, string> = {
    sma20: "#6fb3ff",
    ema20: "#e0a85a",
    "bb-upper": `${GOLD}0.8)`,
    "bb-middle": `${GOLD}0.45)`,
    "bb-lower": `${GOLD}0.8)`,
  };
  const macdMax = ind.macd ? maxAbs(ind.macd.macd, ind.macd.signal, ind.macd.histogram) : 1;
  const macdY = (v: number) => SUB_H / 2 - (v / macdMax) * (SUB_H / 2 - 4);
  const rsiY = (v: number) => SUB_H - 4 - (v / 100) * (SUB_H - 8);
  const subSvgProps = {
    width: "100%",
    height: SUB_H,
    viewBox: `0 0 ${W} ${SUB_H}`,
    preserveAspectRatio: "none" as const,
    role: "img" as const,
    style: { display: "block", marginTop: 8 },
  };

  return (
    <div className="relative w-full">
      {pills}
      {typeSwitch}
      {toggles}

      <svg
        width="100%"
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
        aria-describedby={tableId}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onTouchStart={onMove}
        onTouchMove={onMove}
        onTouchEnd={() => setHover(null)}
        style={{ touchAction: "pan-y", display: "block" }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width={W} height={H} />
          </clipPath>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const gy = H * 0.05 + f * H * 0.9;
          return (
            <line
              key={f}
              x1="0"
              x2={W}
              y1={gy}
              y2={gy}
              stroke={`${GOLD}0.14)`}
              strokeWidth="1"
              strokeDasharray="4 6"
            />
          );
        })}

        <g clipPath={`url(#${clipId})`}>
          {series.type !== "candlestick" && (
            <>
              {series.type === "area" && (
                <polygon
                  points={pointsToArea(series.points, cxOf, y, H)}
                  fill="rgba(201,168,76,0.18)"
                  stroke="none"
                />
              )}
              <polyline
                points={pointsToPolyline(series.points, cxOf, y)}
                fill="none"
                stroke={`${GOLD}0.95)`}
                strokeWidth="1.8"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
          {series.type === "candlestick" &&
            bars.map((c, i) => {
              const cx = cxOf(i);
              const up = c.c >= c.o;
              const color = up ? GAIN : LOSS;
              const top = y(Math.max(c.o, c.c));
              const bottom = y(Math.min(c.o, c.c));
              return (
                <g key={`${c.t}-${i}`}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={y(c.h)}
                    y2={y(c.l)}
                    stroke={color}
                    strokeWidth="1"
                    opacity="0.75"
                  />
                  <rect
                    x={cx - bodyW / 2}
                    y={top}
                    width={bodyW}
                    height={Math.max(1, bottom - top)}
                    fill={up ? "rgba(120,200,140,0.55)" : "rgba(220,120,120,0.55)"}
                    stroke={color}
                    strokeWidth="0.8"
                  />
                </g>
              );
            })}
          {ind.overlays.map((o) =>
            seriesToSegments(o.series, cxOf, y).map((pts, n) => (
              <polyline
                key={`${o.id}-${n}`}
                points={pts}
                fill="none"
                stroke={OVERLAY_COLORS[o.id]}
                strokeWidth="1.4"
                strokeDasharray={o.id === "bb-middle" ? "3 3" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            )),
          )}
        </g>

        {active && hover != null && (
          <g>
            <line
              x1={cxOf(hover)}
              x2={cxOf(hover)}
              y1="0"
              y2={H}
              stroke={`${GOLD}0.5)`}
              strokeWidth="1"
            />
            <line
              x1="0"
              x2={W}
              y1={y(active.c)}
              y2={y(active.c)}
              stroke={`${GOLD}0.5)`}
              strokeWidth="1"
            />
          </g>
        )}
      </svg>

      <table id={tableId} className="sr-only">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Open</th>
            <th scope="col">High</th>
            <th scope="col">Low</th>
            <th scope="col">Close</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((b, i) => (
            <tr key={`${b.t}-${i}`}>
              <th scope="row">{formatBarDate(b.t, intraday)}</th>
              <td>{fmt(b.o)}</td>
              <td>{fmt(b.h)}</td>
              <td>{fmt(b.l)}</td>
              <td>{fmt(b.c)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Volume histogram */}
      <svg
        width="100%"
        height={VH}
        viewBox={`0 0 ${W} ${VH}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Volume histogram"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onTouchStart={onMove}
        onTouchMove={onMove}
        onTouchEnd={() => setHover(null)}
        style={{ touchAction: "pan-y", display: "block", marginTop: 8 }}
      >
        <line x1="0" x2={W} y1={VH - 0.5} y2={VH - 0.5} stroke={`${GOLD}0.2)`} strokeWidth="1" />
        {bars.map((c, i) => {
          const up = c.c >= c.o;
          const top = vy(c.v);
          return (
            <rect
              key={`v-${c.t}-${i}`}
              x={cxOf(i) - bodyW / 2}
              y={top}
              width={bodyW}
              height={Math.max(1, VH - top)}
              fill={up ? "rgba(120,200,140,0.38)" : "rgba(220,120,120,0.38)"}
            />
          );
        })}
        {hover != null && (
          <line
            x1={cxOf(hover)}
            x2={cxOf(hover)}
            y1="0"
            y2={VH}
            stroke={`${GOLD}0.5)`}
            strokeWidth="1"
          />
        )}
      </svg>

      {ind.rsi && (
        <svg {...subSvgProps} aria-label="RSI 14 sub-panel, scale 0 to 100">
          {[30, 70].map((lv) => (
            <line
              key={lv}
              x1="0"
              x2={W}
              y1={rsiY(lv)}
              y2={rsiY(lv)}
              stroke={`${GOLD}0.25)`}
              strokeDasharray="4 6"
            />
          ))}
          {seriesToSegments(ind.rsi, cxOf, rsiY).map((pts, n) => (
            <polyline
              key={n}
              points={pts}
              fill="none"
              stroke="#b58cff"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      )}

      {ind.macd && (
        <svg {...subSvgProps} aria-label="MACD 12,26,9 sub-panel">
          <line x1="0" x2={W} y1={SUB_H / 2} y2={SUB_H / 2} stroke={`${GOLD}0.2)`} />
          {ind.macd.histogram.map((v, i) =>
            v === null ? null : (
              <rect
                key={i}
                x={cxOf(i) - bodyW / 2}
                y={Math.min(macdY(v), SUB_H / 2)}
                width={bodyW}
                height={Math.max(1, Math.abs(macdY(v) - SUB_H / 2))}
                fill={v >= 0 ? "rgba(120,200,140,0.45)" : "rgba(220,120,120,0.45)"}
              />
            ),
          )}
          {seriesToSegments(ind.macd.macd, cxOf, macdY).map((pts, n) => (
            <polyline
              key={`m${n}`}
              points={pts}
              fill="none"
              stroke="#6fb3ff"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {seriesToSegments(ind.macd.signal, cxOf, macdY).map((pts, n) => (
            <polyline
              key={`s${n}`}
              points={pts}
              fill="none"
              stroke="#e0a85a"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      )}

      {/* Crosshair tooltip / axis readout */}
      <div
        style={{
          marginTop: 8,
          fontSize: 12,
          color: "var(--text-2)",
          minHeight: 30,
        }}
      >
        {active ? (
          <div
            className="surface-raised"
            style={{
              borderRadius: 12,
              border: `1px solid ${GOLD}0.3)`,
              background: "var(--ink-3)",
              padding: "8px 12px",
            }}
          >
            <div className="flex items-center justify-between">
              <span>{fmtTime(active.t)}</span>
              <span style={{ color: active.c >= active.o ? GAIN : LOSS }}>
                {currency} {fmt(active.c)}
              </span>
            </div>
            <div className="tx-1" style={{ marginTop: 2 }}>
              O {fmt(active.o)} · H {fmt(active.h)} · L {fmt(active.l)} · C {fmt(active.c)} · V{" "}
              {active.v.toLocaleString()}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span>{fmtTime(bars[0].t)}</span>
            <span>
              {currency} {fmt(min)} – {fmt(max)}
            </span>
            <span>{fmtTime(bars[bars.length - 1].t)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
