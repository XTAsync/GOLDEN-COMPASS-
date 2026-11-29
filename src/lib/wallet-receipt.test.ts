import { describe, expect, it } from "vitest";
import {
  formatKes,
  formatNairobiDateTime,
  formatReceipt,
  formatStatement,
  receiptNumber,
  type WalletTx,
} from "./wallet-receipt";

const dep: WalletTx = {
  id: "abc-1234-wxyz9876",
  kind: "deposit",
  amount: 1500.5,
  createdAt: "2026-11-29T21:30:00Z", // 00:30 on 30 Nov in Nairobi
  reference: " QWE123 ",
};

describe("wallet-receipt", () => {
  it("formats KES", () => {
    expect(formatKes(1234567.1)).toBe("KES 1,234,567.10");
    expect(formatKes(-50)).toBe("-KES 50.00");
    expect(formatKes(NaN)).toBe("KES 0.00");
  });
  it("formats Nairobi date across the UTC day boundary", () => {
    expect(formatNairobiDateTime(dep.createdAt)).toBe("30 Nov 2026, 00:30");
    expect(formatNairobiDateTime("nope")).toBe("-");
  });
  it("builds a deterministic receipt number from Nairobi date", () => {
    expect(receiptNumber(dep)).toBe("GC-20261130-WXYZ9876");
    expect(receiptNumber({ id: "a", createdAt: dep.createdAt })).toBe("GC-20261130-0000000A");
  });
  it("formats a receipt with signs", () => {
    const r = formatReceipt(dep);
    expect(r.amount).toBe("KES 1,500.50");
    expect(r.reference).toBe("QWE123");
    expect(formatReceipt({ ...dep, kind: "withdrawal" }).amount).toBe("-KES 1,500.50");
  });
  it("builds a statement with running balance, sorted by time", () => {
    const s = formatStatement(
      [
        { id: "2", kind: "withdrawal", amount: 400, createdAt: "2026-11-02T08:00:00Z" },
        { id: "1", kind: "deposit", amount: 1000, createdAt: "2026-11-01T08:00:00Z" },
      ],
      100,
    );
    expect(s.lines.map((l) => l.balance)).toEqual(["KES 1,100.00", "KES 700.00"]);
    expect(s.totalIn).toBe("KES 1,000.00");
    expect(s.totalOut).toBe("KES 400.00");
    expect(s.closing).toBe("KES 700.00");
  });
});
