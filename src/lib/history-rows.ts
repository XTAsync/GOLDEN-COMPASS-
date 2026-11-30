import { formatReceipt, formatStatement, type WalletTx, type WalletTxKind } from "./wallet-receipt";

export type HistoryRow = {
  id: string;
  type: string | null;
  amount: number | string;
  status: string | null;
  created_at: string | null;
  mpesa_reference: string | null;
};

export function kindOf(type: string | null): WalletTxKind {
  if (type === "deposit") return "deposit";
  if (type === "invest") return "invest";
  if (type === "payout") return "payout";
  return "withdrawal";
}

export function toWalletTx(row: HistoryRow): WalletTx | null {
  if (!row.created_at) return null;
  const amount = Number(row.amount);
  if (!Number.isFinite(amount)) return null;
  return {
    id: row.id,
    kind: kindOf(row.type),
    amount,
    createdAt: row.created_at,
    reference: row.mpesa_reference,
  };
}

export function rowReceipt(row: HistoryRow) {
  const tx = toWalletTx(row);
  return tx ? formatReceipt(tx) : null;
}

/** Statement covers confirmed transactions only; pending, failed and cancelled never moved money. */
export function confirmedStatement(rows: HistoryRow[]) {
  const txs = rows
    .filter((r) => r.status === "confirmed")
    .map(toWalletTx)
    .filter((t): t is WalletTx => t !== null);
  return formatStatement(txs, 0);
}

export function statementCsv(rows: HistoryRow[]): string {
  const s = confirmedStatement(rows);
  const q = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const head = "Receipt,Date,Type,Amount,Reference,Balance";
  const body = s.lines.map((l) =>
    [l.receiptNumber, l.date, l.type, l.amount, l.reference, l.balance].map(q).join(","),
  );
  return [head, ...body].join("\n") + "\n";
}
