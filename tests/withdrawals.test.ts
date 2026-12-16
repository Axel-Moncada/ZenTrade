import { describe, expect, it } from "vitest";
import { createWithdrawalSchema, maxWithdrawal } from "@/lib/withdrawals/rules";

describe("maxWithdrawal", () => {
  it("permite retirar hasta la ganancia, sin exigir el 130 % del saldo inicial", () => {
    expect(maxWithdrawal({ initial_balance: 50000, current_balance: 52600 })).toBe(2600);
  });
  it("es 0 sin ganancia", () => {
    expect(maxWithdrawal({ initial_balance: 50000, current_balance: 50000 })).toBe(0);
    expect(maxWithdrawal({ initial_balance: 50000, current_balance: 49000 })).toBe(0);
  });
  it("redondea a centavos", () => {
    expect(maxWithdrawal({ initial_balance: 50000, current_balance: 50000.3 })).toBe(0.3);
  });
});

describe("createWithdrawalSchema", () => {
  const ok = {
    account_id: "f4274be7-031f-4757-bca8-65a230c7f846",
    amount: 100,
    withdrawal_date: "2026-12-16",
    notes: null,
  };
  it("acepta un retiro válido", () => {
    expect(createWithdrawalSchema.safeParse(ok).success).toBe(true);
  });
  it("rechaza montos y fechas inválidos", () => {
    for (const bad of [{ amount: 0 }, { amount: -5 }, { amount: "100" }, { withdrawal_date: "16/12/2026" }]) {
      expect(createWithdrawalSchema.safeParse({ ...ok, ...bad }).success).toBe(false);
    }
  });
});
