import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

/** Base en memoria con lo justo de supabase-js para commissions.ts */
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));

vi.mock("@/lib/supabase/admin", () => {
  function from(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    let patch: Row | null = null;
    let sortKey: string | null = null;
    const rows = () => {
      const found = (db.tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
      return sortKey ? [...found].sort((a, b) => String(a[sortKey!]).localeCompare(String(b[sortKey!]))) : found;
    };
    const run = () => {
      const found = rows();
      if (patch) found.forEach((r) => Object.assign(r, patch));
      return { data: found, error: null };
    };
    const first = async () => ({ data: rows()[0] ?? null, error: null });
    const query = {
      select: () => query,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), query),
      neq: (k: string, v: unknown) => (filters.push((r) => r[k] !== v), query),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), query),
      order: (k: string) => ((sortKey = k), query),
      limit: () => query,
      maybeSingle: first,
      single: first,
      update: (p: Row) => ((patch = p), query),
      insert: async (row: Row) => {
        const list = (db.tables[table] ??= []);
        if (list.some((r) => r.paypal_transaction_id === row.paypal_transaction_id)) {
          return { error: { code: "23505", message: "duplicate" } };
        }
        list.push({ status: "pending", ...row });
        return { error: null };
      },
      then: (resolve: (v: unknown) => void) => resolve(run()),
    };
    return query;
  }
  return { supabaseAdmin: { from } };
});

import { recordCommission, voidCommission } from "@/lib/affiliates/commissions";

const sale = (id: string, userId: string, create_time = "2026-12-20T10:00:00Z") => ({
  id,
  billing_agreement_id: "I-SUB",
  custom: `${userId}|pro|monthly`,
  amount: { total: "29.00", currency: "USD" },
  create_time,
});

describe("A4 — comisiones desde el webhook de PayPal", () => {
  beforeEach(() => {
    db.tables = {
      profiles: [{ id: "referred", referred_by: "aff" }, { id: "organic", referred_by: null }],
      affiliate_codes: [{ id: "aff", commission_percent: 30, commission_months: 12 }],
      subscriptions: [], // el pago llega antes que la activación
      affiliate_commissions: [],
    };
  });

  it("registra el 30 % aunque la suscripción aún no exista, y la retiene 30 días", async () => {
    await recordCommission(sale("S1", "referred"));
    expect(db.tables.affiliate_commissions).toMatchObject([
      { affiliate_id: "aff", amount_paid_cents: 2900, commission_cents: 870, status: "pending", available_at: "2027-01-19T10:00:00.000Z" },
    ]);
  });

  it("no duplica si PayPal repite el evento", async () => {
    await recordCommission(sale("S1", "referred"));
    await recordCommission(sale("S1", "referred"));
    expect(db.tables.affiliate_commissions).toHaveLength(1);
  });

  it("un usuario sin afiliado no genera comisión", async () => {
    await recordCommission(sale("S2", "organic"));
    expect(db.tables.affiliate_commissions).toHaveLength(0);
  });

  it("paga renovaciones dentro de 12 meses y no después", async () => {
    await recordCommission(sale("S1", "referred"));
    await recordCommission(sale("S2", "referred", "2027-11-20T10:00:00Z"));
    await recordCommission(sale("S3", "referred", "2027-12-20T09:00:00Z"));
    expect(db.tables.affiliate_commissions.map((c) => c.paypal_transaction_id)).toEqual(["S1", "S2"]);
  });

  it("un reembolso anula solo esa venta", async () => {
    await recordCommission(sale("S1", "referred"));
    await recordCommission(sale("S2", "referred", "2027-01-20T10:00:00Z"));
    await voidCommission({ id: "REFUND", sale_id: "S1" });
    expect(db.tables.affiliate_commissions.map((c) => c.status)).toEqual(["void", "pending"]);
  });
});
