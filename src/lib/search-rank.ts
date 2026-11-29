import type { SymbolEntry } from "@/lib/symbols";

/** Lower is better. 0 exact symbol, 1 symbol prefix, 2 name word prefix, 3 substring, null no match. */
export function rankSymbol(entry: SymbolEntry, rawQuery: string): number | null {
  const q = rawQuery.trim().toUpperCase();
  if (!q) return null;
  const sym = entry.symbol.toUpperCase();
  const name = entry.name.toUpperCase();
  if (sym === q) return 0;
  if (sym.startsWith(q)) return 1;
  if (name.split(/[^A-Z0-9]+/).some((w) => w && w.startsWith(q))) return 2;
  if (sym.includes(q) || name.includes(q)) return 3;
  return null;
}

/**
 * Rank entries: exact symbol > symbol prefix > name word prefix > substring.
 * Ties keep input order (stable). Empty query returns the first `limit` entries.
 */
export function rankSymbols(entries: SymbolEntry[], query: string, limit = 25): SymbolEntry[] {
  if (!query.trim()) return entries.slice(0, limit);
  const scored: { e: SymbolEntry; r: number; i: number }[] = [];
  entries.forEach((e, i) => {
    const r = rankSymbol(e, query);
    if (r !== null) scored.push({ e, r, i });
  });
  scored.sort((a, b) => a.r - b.r || a.i - b.i);
  return scored.slice(0, limit).map((x) => x.e);
}
