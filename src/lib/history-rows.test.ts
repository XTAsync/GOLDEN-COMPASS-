import { describe, expect, it } from "vitest";
import { confirmedStatement, kindOf, rowReceipt, statementCsv, toWalletTx } from "./history-rows";

const row = (o: Partial<Parameters<typeof toWalletTx>[0]> = {}) => ({
  id: "id-00000001",
  type: "deposit",
  amount: "500",
  status: "confirmed",
  created_at: "2026-11-29T10:00:00Z",
  mpesa_reference: "ABC",
  ...o,
});

describe("history-rows", () => {
  it("maps types", () => {
    expect(kindOf("deposit")).toBe("deposit");
    expect(kindOf("invest")).toBe("invest");
    expect(kindOf("withdraw")).toBe("withdrawal");
    expect(kindOf(null)).toBe("withdrawal");
  });
  it("rejects rows without date or numeric amount", () => {
    expect(toWalletTx(row({ created_at: null }))).toBeNull();
    expect(toWalletTx(row({ amount: "x" }))).toBeNull();
    expect(rowReceipt(row({ created_at: null }))).toBeNull();
  });
  it("statement ignores unconfirmed rows", () => {
    const s = confirmedStatement([
      row(),
      row({ id: "id-00000002", status: "failed", amount: 999 }),
      row({
        id: "id-00000003",
        type: "withdrawal",
        amount: 200,
        created_at: "2026-11-29T11:00:00Z",
      }),
    ]);
    expect(s.lines).toHaveLength(2);
    expect(s.closing).toBe("KES 300.00");
  });
  it("csv escapes quotes and has header", () => {
    const csv = statementCsv([row({ mpesa_reference: 'A"B' })]);
    expect(csv.split("\n")[0]).toBe("Receipt,Date,Type,Amount,Reference,Balance");
    expect(csv).toContain('"A""B"');
  });
});
