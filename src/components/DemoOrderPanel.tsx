import { useEffect, useState } from "react";
import {
  DEMO_LABEL,
  EMPTY_DEMO_POSITION,
  applyDemoFill,
  deriveDemoPnl,
  fillDemoOrder,
  type DemoOrderType,
  type DemoPosition,
  type DemoSide,
} from "@/lib/demo-orders";

const key = (symbol: string) => `gc.demo.position.${symbol.toUpperCase()}`;

function load(symbol: string): DemoPosition {
  try {
    const raw = window.localStorage.getItem(key(symbol));
    if (!raw) return EMPTY_DEMO_POSITION;
    const p = JSON.parse(raw) as Partial<DemoPosition>;
    if (
      [p.quantity, p.avgCost, p.realizedPnl].every(
        (n) => typeof n === "number" && Number.isFinite(n),
      )
    ) {
      return p as DemoPosition;
    }
  } catch {
    /* ignore */
  }
  return EMPTY_DEMO_POSITION;
}

const money = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Practice trading at the displayed price. No real money, no broker.
 * Stored only in this browser until demo persistence ships (T31).
 */
export function DemoOrderPanel({
  symbol,
  price,
  currency,
}: {
  symbol: string;
  price: number | null;
  currency: string;
}) {
  const [position, setPosition] = useState<DemoPosition>(EMPTY_DEMO_POSITION);
  const [side, setSide] = useState<DemoSide>("buy");
  const [type, setType] = useState<DemoOrderType>("market");
  const [qty, setQty] = useState("1");
  const [limit, setLimit] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setPosition(load(symbol));
    setMessage(null);
  }, [symbol]);

  const submit = () => {
    const result = fillDemoOrder(
      {
        side,
        type,
        quantity: Number(qty),
        limitPrice: type === "limit" ? Number(limit) : undefined,
      },
      price ?? 0,
    );
    if (result.status !== "filled") {
      setMessage(result.reason);
      return;
    }
    const applied = applyDemoFill(position, side, result);
    if (!applied.ok) {
      setMessage(applied.reason);
      return;
    }
    setPosition(applied.position);
    try {
      window.localStorage.setItem(key(symbol), JSON.stringify(applied.position));
    } catch {
      /* ignore */
    }
    setMessage(
      `${side === "buy" ? "Bought" : "Sold"} ${result.quantity} @ ${money(result.price)} (practice)`,
    );
  };

  const pnl = price ? deriveDemoPnl(position, price) : null;
  const field = {
    background: "var(--ink-3)",
    border: "1px solid var(--hairline-strong)",
    borderRadius: 8,
    padding: "6px 10px",
    fontSize: 14,
  } as const;

  return (
    <section aria-label="Practice order" className="surface rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="tx-1" style={{ fontSize: 14 }}>
          Practice order
        </p>
        <span
          className="tx-3"
          style={{
            fontSize: 11,
            border: "1px solid var(--warn)",
            color: "var(--warn)",
            borderRadius: 999,
            padding: "2px 8px",
          }}
        >
          {DEMO_LABEL}
        </span>
      </div>
      <p className="tx-3" style={{ fontSize: 12 }}>
        Try a trade at the price shown above. No real money moves and nothing is sent to a broker.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Side"
          value={side}
          onChange={(e) => setSide(e.target.value as DemoSide)}
          style={field}
          className="tx-1"
        >
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
        <select
          aria-label="Order type"
          value={type}
          onChange={(e) => setType(e.target.value as DemoOrderType)}
          style={field}
          className="tx-1"
        >
          <option value="market">Market</option>
          <option value="limit">Limit</option>
        </select>
        <input
          aria-label="Quantity"
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          style={field}
          className="tx-1"
        />
        {type === "limit" && (
          <input
            aria-label="Limit price"
            inputMode="decimal"
            placeholder="Limit price"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            style={field}
            className="tx-1"
          />
        )}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={!price}
        className="btn-primary"
        style={{ padding: "10px 14px", borderRadius: 10 }}
      >
        Place practice {side}
      </button>
      {message && (
        <p role="status" className="tx-2" style={{ fontSize: 12 }}>
          {message}
        </p>
      )}
      {pnl && (position.quantity > 0 || position.realizedPnl !== 0) && (
        <dl className="grid grid-cols-2 gap-2 tx-2" style={{ fontSize: 12 }}>
          <div>
            <dt>Shares held</dt>
            <dd className="tx-1">{position.quantity}</dd>
          </div>
          <div>
            <dt>Average cost</dt>
            <dd className="tx-1">
              {currency} {money(position.avgCost)}
            </dd>
          </div>
          <div>
            <dt>Unrealised P&amp;L</dt>
            <dd className="tx-1">
              {currency} {money(pnl.unrealizedPnl)}
            </dd>
          </div>
          <div>
            <dt>Realised P&amp;L</dt>
            <dd className="tx-1">
              {currency} {money(pnl.realizedPnl)}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
