/** Pure wallet receipt and statement formatters. Not wired to M-Pesa data yet. */

export type WalletTxKind = "deposit" | "withdrawal" | "invest" | "payout";

export type WalletTx = {
  id: string;
  kind: WalletTxKind;
  /** Positive amount in KES; the sign shown comes from `kind`. */
  amount: number;
  /** ISO timestamp (UTC or with offset). */
  createdAt: string;
  reference?: string | null;
};

const TZ = "Africa/Nairobi";

export function formatKes(amount: number): string {
  if (!Number.isFinite(amount)) return "KES 0.00";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}KES ${abs}`;
}

/** e.g. "29 Nov 2026, 14:05" in Africa/Nairobi. Invalid input returns "-". */
export function formatNairobiDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}

function nairobiYmd(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "00000000";
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d).replace(/-/g, "");
}

/** Deterministic receipt number: GC-YYYYMMDD-XXXXXXXX (Nairobi date + last 8 id chars). */
export function receiptNumber(tx: Pick<WalletTx, "id" | "createdAt">): string {
  const tail = tx.id
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(-8)
    .toUpperCase()
    .padStart(8, "0");
  return `GC-${nairobiYmd(tx.createdAt)}-${tail}`;
}

const LABEL: Record<WalletTxKind, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  invest: "Investment",
  payout: "Payout",
};
const CREDIT: Record<WalletTxKind, boolean> = {
  deposit: true,
  withdrawal: false,
  invest: false,
  payout: true,
};

export function signedAmount(tx: Pick<WalletTx, "kind" | "amount">): number {
  return CREDIT[tx.kind] ? Math.abs(tx.amount) : -Math.abs(tx.amount);
}

export function formatReceipt(tx: WalletTx) {
  return {
    receiptNumber: receiptNumber(tx),
    type: LABEL[tx.kind],
    amount: formatKes(signedAmount(tx)),
    date: formatNairobiDateTime(tx.createdAt),
    reference: tx.reference?.trim() || null,
  };
}

export function formatStatement(txs: WalletTx[], openingBalance = 0) {
  const sorted = [...txs].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  let balance = openingBalance;
  let totalIn = 0;
  let totalOut = 0;
  const lines = sorted.map((tx) => {
    const s = signedAmount(tx);
    if (s >= 0) totalIn += s;
    else totalOut += -s;
    balance += s;
    return { ...formatReceipt(tx), balance: formatKes(balance) };
  });
  return {
    lines,
    opening: formatKes(openingBalance),
    closing: formatKes(balance),
    totalIn: formatKes(totalIn),
    totalOut: formatKes(totalOut),
  };
}
