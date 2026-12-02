import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  cleanExchange,
  cleanSymbol,
  orderToRow,
  parseLegacyPosition,
  positionFromRow,
  positionToRow,
  type DemoOrderRow,
} from "@/lib/demo-store";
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

function loadLocal(symbol: string): DemoPosition {
  try {
    return parseLegacyPosition(window.localStorage.getItem(key(symbol))) ?? EMPTY_DEMO_POSITION;
  } catch {
    return EMPTY_DEMO_POSITION;
  }
}

const ORDER_COLUMNS =
  "id, symbol, exchange, side, order_type, quantity, limit_price, fill_price, created_at";

const money = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Practice trading at the displayed price. No real money, no broker.
 * Filled practice orders and positions are saved to the signed-in user's account. If the tables are
 * not deployed yet, or nobody is signed in, positions stay in this browser instead.
 */
export function DemoOrderPanel({
  symbol,
  exchange = "GLOBAL",
  price,
  currency,
}: {
  symbol: string;
  exchange?: string;
  price: number | null;
  currency: string;
}) {
  const { user } = useAuth();
  const userId = user?.id;
  const [position, setPosition] = useState<DemoPosition>(EMPTY_DEMO_POSITION);
  const [orders, setOrders] = useState<DemoOrderRow[]>([]);
  const [mode, setMode] = useState<"db" | "local">("local");
  const [busy, setBusy] = useState(false);
  const [side, setSide] = useState<DemoSide>("buy");
  const [type, setType] = useState<DemoOrderType>("market");
  const [qty, setQty] = useState("1");
  const [limit, setLimit] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMessage(null);
    const fallBackToLocal = () => {
      setMode("local");
      setOrders([]);
      setPosition(loadLocal(symbol));
    };
    if (!userId) {
      fallBackToLocal();
      return;
    }
    (async () => {
      const sym = cleanSymbol(symbol);
      const ex = cleanExchange(exchange);
      const pos = await supabase
        .from("demo_positions")
        .select("quantity, avg_cost, realized_pnl")
        .eq("symbol", sym)
        .eq("exchange", ex)
        .maybeSingle();
      if (cancelled) return;
      if (pos.error) {
        fallBackToLocal();
        return;
      }
      setMode("db");
      let current = positionFromRow(pos.data);
      if (!current) {
        // Move a position from the earlier browser-only version into the account, once.
        const legacy = loadLocal(symbol);
        if (legacy.quantity > 0 || legacy.realizedPnl !== 0) {
          const up = await supabase
            .from("demo_positions")
            .upsert(positionToRow(userId, sym, ex, legacy));
          if (!up.error) {
            current = legacy;
            try {
              window.localStorage.removeItem(key(symbol));
            } catch {
              /* ignore */
            }
          }
        }
      }
      if (cancelled) return;
      setPosition(current ?? EMPTY_DEMO_POSITION);
      const recent = await supabase
        .from("demo_orders")
        .select(ORDER_COLUMNS)
        .eq("symbol", sym)
        .eq("exchange", ex)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!cancelled && !recent.error) setOrders((recent.data ?? []) as DemoOrderRow[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [symbol, exchange, userId]);

  const submit = async () => {
    if (busy) return;
    const order = {
      side,
      type,
      quantity: Number(qty),
      limitPrice: type === "limit" ? Number(limit) : undefined,
    };
    const result = fillDemoOrder(order, price ?? 0);
    if (result.status !== "filled") {
      setMessage(result.reason);
      return;
    }
    const applied = applyDemoFill(position, side, result);
    if (!applied.ok) {
      setMessage(applied.reason);
      return;
    }
    if (mode === "db" && userId) {
      setBusy(true);
      const up = await supabase
        .from("demo_positions")
        .upsert(positionToRow(userId, symbol, exchange, applied.position));
      if (up.error) {
        setBusy(false);
        setMessage("Could not save your practice trade. Please try again.");
        return;
      }
      const ins = await supabase
        .from("demo_orders")
        .insert(orderToRow(userId, symbol, exchange, order, result.price))
        .select(ORDER_COLUMNS)
        .single();
      if (!ins.error && ins.data) {
        setOrders((prev) => [ins.data as DemoOrderRow, ...prev].slice(0, 5));
      }
      setBusy(false);
    } else {
      try {
        window.localStorage.setItem(key(symbol), JSON.stringify(applied.position));
      } catch {
        /* ignore */
      }
    }
    setPosition(applied.position);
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
        onClick={() => void submit()}
        disabled={!price || busy}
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
      {orders.length > 0 && (
        <div>
          <p className="tx-3" style={{ fontSize: 11, marginBottom: 4 }}>
            Recent practice orders
          </p>
          <ul className="flex flex-col gap-1 tx-2" style={{ fontSize: 12 }}>
            {orders.map((o) => (
              <li key={o.id}>
                {o.side === "buy" ? "Bought" : "Sold"} {o.quantity} @ {money(Number(o.fill_price))}
              </li>
            ))}
          </ul>
        </div>
      )}
      {mode === "local" && userId && (
        <p className="tx-3" style={{ fontSize: 11 }}>
          Practice trades are kept in this browser for now.
        </p>
      )}
    </section>
  );
}
