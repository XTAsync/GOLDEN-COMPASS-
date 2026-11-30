import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sparkline } from "@/components/Sparkline";
import { useQuotes } from "@/lib/quote-client";

export interface WatchlistItem {
  id: string;
  symbol: string;
  exchange: string;
  company: string | null;
  added_at: string;
  list_id?: string;
}

export interface WatchlistList {
  id: string;
  name: string;
  is_default: boolean;
}

export function useWatchlist(userId?: string) {
  const [allItems, setAllItems] = useState<WatchlistItem[]>([]);
  const [lists, setLists] = useState<WatchlistList[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const [itemsRes, listsRes] = await Promise.all([
      supabase
        .from("watchlists")
        .select("id, symbol, exchange, company, added_at, list_id")
        .order("added_at", { ascending: false }),
      supabase
        .from("watchlist_lists")
        .select("id, name, is_default")
        .order("created_at", { ascending: true }),
    ]);
    if (!itemsRes.error) setAllItems((itemsRes.data ?? []) as WatchlistItem[]);
    // If the lists table is unavailable the page falls back to one flat list.
    let found = listsRes.error ? [] : ((listsRes.data ?? []) as WatchlistList[]);
    if (!listsRes.error && found.length === 0) {
      // First visit: create the default list so the list tabs have something to show.
      // A concurrent refresh may win the race; the unique index makes that harmless.
      await supabase
        .from("watchlist_lists")
        .insert({ user_id: userId, name: "Watchlist", is_default: true });
      const again = await supabase
        .from("watchlist_lists")
        .select("id, name, is_default")
        .order("created_at", { ascending: true });
      if (!again.error) found = (again.data ?? []) as WatchlistList[];
    }
    setLists(found);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeList =
    lists.find((l) => l.id === activeListId) ?? lists.find((l) => l.is_default) ?? lists[0] ?? null;
  const items = activeList ? allItems.filter((i) => i.list_id === activeList.id) : allItems;

  const add = useCallback(
    async (symbol: string, exchange: string) => {
      if (!userId) return;
      const { error } = await supabase.from("watchlists").insert({
        user_id: userId,
        symbol: symbol.toUpperCase(),
        exchange,
        ...(activeList ? { list_id: activeList.id } : {}),
      });
      if (error) {
        toast.error(error.code === "23505" ? "Already on this watchlist" : error.message);
        return;
      }
      toast.success(`${symbol.toUpperCase()} added to ${activeList?.name ?? "watchlist"}`);
      await refresh();
    },
    [userId, activeList, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("watchlists").delete().eq("id", id);
      if (error) {
        toast.error(error.message);
        return;
      }
      await refresh();
    },
    [refresh],
  );

  const createList = useCallback(
    async (name: string) => {
      if (!userId) return;
      const clean = name.trim();
      if (!clean) return;
      const { data, error } = await supabase
        .from("watchlist_lists")
        .insert({ user_id: userId, name: clean })
        .select("id")
        .single();
      if (error) {
        toast.error(
          error.code === "23505" ? "You already have a list with that name" : error.message,
        );
        return;
      }
      await refresh();
      if (data) setActiveListId(data.id);
    },
    [userId, refresh],
  );

  const deleteList = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("watchlist_lists").delete().eq("id", id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setActiveListId(null);
      await refresh();
    },
    [refresh],
  );

  return {
    items,
    allItems,
    lists,
    activeList,
    setActiveListId,
    createList,
    deleteList,
    loading,
    add,
    remove,
    refresh,
  };
}

interface Props {
  items: WatchlistItem[];
  loading: boolean;
  onSelect: (item: WatchlistItem) => void;
  onRemove: (id: string) => void;
  /** Opens the price-alert modal for a row. */
  onAlert?: (item: WatchlistItem, price?: number, currency?: string) => void;
  /** Inline quick trade — resolves when the order attempt finishes. */
  onTrade?: (item: WatchlistItem, side: "buy" | "sell", quantity: number) => Promise<void> | void;
}

export function Watchlist({ items, loading, onSelect, onRemove, onAlert, onTrade }: Props) {
  const { quotes } = useQuotes(items.map((i) => ({ symbol: i.symbol, exchange: i.exchange })));
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (loading) return <div className="skeleton h-16 w-full rounded-2xl" />;
  if (items.length === 0) {
    return (
      <p className="tx-3" style={{ fontSize: 12 }}>
        No symbols yet — fetch a quote and tap “Add to watchlist”.
      </p>
    );
  }

  const step = (id: string, delta: number) =>
    setQty((q) => ({ ...q, [id]: Math.max(1, (q[id] ?? 1) + delta) }));

  const trade = async (it: WatchlistItem, side: "buy" | "sell") => {
    if (!onTrade) return;
    setBusy(`${it.id}-${side}`);
    try {
      await onTrade(it, side, qty[it.id] ?? 1);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {items.map((it) => {
        const state = quotes[it.symbol.toUpperCase()];
        const q = state?.quote;
        const up = (q?.change_pct ?? 0) >= 0;
        const color = up ? "var(--gain)" : "var(--loss)";
        return (
          <div
            key={it.id}
            style={{
              padding: "12px 12px",
              borderRadius: 12,
              border: "1px solid var(--hairline-strong)",
              background: "var(--ink-3)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => onSelect(it)}
                className="flex flex-col"
                style={{ background: "none", border: "none", textAlign: "left", cursor: "pointer" }}
              >
                <span className="tx-accent" style={{ fontSize: 14 }}>
                  {it.symbol}
                </span>
                <span className="tx-3" style={{ fontSize: 12 }}>
                  {it.exchange}
                </span>
              </button>

              <div style={{ flex: 1, maxWidth: 90, opacity: 0.9 }}>
                {state && state.history.length > 1 && (
                  <Sparkline data={state.history} width={90} height={26} color={color} />
                )}
              </div>

              <div className="flex flex-col items-end">
                <span className="tx-1" style={{ fontSize: 13 }}>
                  {q
                    ? `${q.currency} ${q.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                    : "—"}
                </span>
                <span style={{ fontSize: 12, color }}>
                  {q ? `${up ? "+" : ""}${q.change_pct.toFixed(2)}%` : ""}
                </span>
              </div>

              <button
                onClick={() => onRemove(it.id)}
                aria-label={`Remove ${it.symbol} from watchlist`}
                className="tx-3"
                style={{ background: "none", border: "none", fontSize: 14, cursor: "pointer" }}
              >
                ×
              </button>
            </div>

            {(onTrade || onAlert) && (
              <div className="flex items-center gap-2" style={{ marginTop: 8 }}>
                {onTrade && (
                  <>
                    <div className="flex items-center" style={{ gap: 4 }}>
                      <StepBtn label="Decrease quantity" onClick={() => step(it.id, -1)}>
                        −
                      </StepBtn>
                      <span
                        className="tx-1"
                        style={{ fontSize: 12, minWidth: 18, textAlign: "center" }}
                      >
                        {qty[it.id] ?? 1}
                      </span>
                      <StepBtn label="Increase quantity" onClick={() => step(it.id, 1)}>
                        +
                      </StepBtn>
                    </div>
                    <QuickBtn tone="buy" disabled={busy !== null} onClick={() => trade(it, "buy")}>
                      {busy === `${it.id}-buy` ? "…" : "Buy"}
                    </QuickBtn>
                    <QuickBtn
                      tone="sell"
                      disabled={busy !== null}
                      onClick={() => trade(it, "sell")}
                    >
                      {busy === `${it.id}-sell` ? "…" : "Sell"}
                    </QuickBtn>
                  </>
                )}
                {onAlert && (
                  <button
                    onClick={() => onAlert(it, q?.price, q?.currency)}
                    style={{
                      marginLeft: "auto",
                      padding: "4px 12px",
                      borderRadius: 999,
                      border: "1px solid var(--hairline-strong)",
                      background: "var(--gold-soft)",
                      color: "var(--text-1)",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    + Alert
                  </button>
                )}
              </div>
            )}

            <Link
              to="/stock/$symbol"
              params={{ symbol: it.symbol }}
              search={{ exchange: it.exchange }}
              className="tx-2"
              style={{ display: "inline-block", marginTop: 8, fontSize: 12 }}
            >
              VIEW CHART →
            </Link>
          </div>
        );
      })}
    </div>
  );
}

function StepBtn({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="tx-accent"
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        border: "1px solid var(--hairline-strong)",
        background: "var(--ink-3)",
        cursor: "pointer",
        fontSize: 12,
        lineHeight: 1,
      }}
    >
      {children}
    </button>
  );
}

function QuickBtn({
  children,
  tone,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  tone: "buy" | "sell";
  disabled?: boolean;
  onClick: () => void;
}) {
  const buy = tone === "buy";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "8px 12px",
        borderRadius: 10,
        border: `1px solid ${buy ? "rgba(120,200,140,0.4)" : "rgba(220,120,120,0.4)"}`,
        background: buy ? "rgba(76,195,138,0.14)" : "rgba(229,72,77,0.14)",
        color: buy ? "rgb(180,235,195)" : "rgb(245,190,190)",
        fontSize: 12,
        cursor: disabled ? "wait" : "pointer",
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {children}
    </button>
  );
}

interface TabsProps {
  lists: WatchlistList[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}

/** List switcher shown above the watchlist. Renders nothing until the lists have loaded. */
export function WatchlistTabs({ lists, activeId, onSelect, onCreate, onDelete }: TabsProps) {
  const [name, setName] = useState("");
  if (lists.length === 0) return null;
  const active = lists.find((l) => l.id === activeId);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Watchlists">
        {lists.map((l) => (
          <button
            key={l.id}
            type="button"
            role="tab"
            aria-selected={l.id === activeId}
            onClick={() => onSelect(l.id)}
            className={l.id === activeId ? "tx-1" : "tx-3"}
            style={{
              fontSize: 12,
              padding: "4px 10px",
              borderRadius: 999,
              border: `1px solid ${l.id === activeId ? "var(--hairline-strong)" : "transparent"}`,
            }}
          >
            {l.name}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void onCreate(name);
          setName("");
        }}
      >
        <input
          aria-label="New watchlist name"
          placeholder="New list"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="tx-1"
          style={{
            background: "var(--ink-3)",
            border: "1px solid var(--hairline-strong)",
            borderRadius: 8,
            padding: "4px 8px",
            fontSize: 12,
          }}
        />
        <button type="submit" className="tx-2" style={{ fontSize: 12 }} disabled={!name.trim()}>
          Add list
        </button>
        {active && !active.is_default && (
          <button
            type="button"
            className="tx-3"
            style={{ fontSize: 12 }}
            onClick={() => {
              if (window.confirm(`Delete "${active.name}" and its symbols?`))
                void onDelete(active.id);
            }}
          >
            Delete list
          </button>
        )}
      </form>
    </div>
  );
}
