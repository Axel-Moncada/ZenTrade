import { describe, expect, it } from "vitest";
import {
  amountToCents,
  commissionCents,
  isWithinCommissionWindow,
  parseRefSlug,
  saleIdsFromRefund,
  slugFromName,
} from "@/lib/affiliates/rules";

describe("Bloque A — reglas de afiliados", () => {
  it("valida el slug del link", () => {
    expect(parseRefSlug(" Kelly-Ann ")).toBe("kelly-ann");
    for (const bad of ["", "ab", "-abc", "a b c", "a'; drop", "x".repeat(41), null, 5]) {
      expect(parseRefSlug(bad)).toBeNull();
    }
  });

  it("genera slugs válidos a partir de cualquier nombre", () => {
    expect(slugFromName("J. Seals Trades")).toBe("j-seals-trades");
    for (const name of ["José Ñúñez", "AB", "交易", "!!!", "a".repeat(80), `${"a".repeat(29)} b`]) {
      expect(parseRefSlug(slugFromName(name))).not.toBeNull();
    }
  });

  it("calcula el 30 % en centavos", () => {
    expect(amountToCents("29.00")).toBe(2900);
    expect(commissionCents(2900, 30)).toBe(870);
    expect(commissionCents(49900, 30)).toBe(14970);
    expect(amountToCents("-29.00")).toBeNull();
    expect(amountToCents(undefined)).toBeNull();
  });

  it("paga 12 cobros mensuales y no el 13", () => {
    const first = new Date("2026-12-20T18:00:00Z");
    expect(isWithinCommissionWindow(first, first, 12)).toBe(true);
    expect(isWithinCommissionWindow(first, new Date("2027-11-20T18:00:00Z"), 12)).toBe(true);
    expect(isWithinCommissionWindow(first, new Date("2027-12-20T08:00:00Z"), 12)).toBe(false);
  });

  it("cuenta bien desde un 29 de febrero", () => {
    const first = new Date("2028-02-29T12:00:00Z");
    expect(isWithinCommissionWindow(first, new Date("2029-02-27T12:00:00Z"), 12)).toBe(true);
    expect(isWithinCommissionWindow(first, new Date("2029-02-28T12:00:00Z"), 12)).toBe(false);
  });

  it("encuentra la venta en reembolsos y contracargos", () => {
    expect(saleIdsFromRefund({ id: "REFUND1", sale_id: "SALE1" })).toContain("SALE1");
    expect(
      saleIdsFromRefund({ id: "R2", links: [{ href: "https://api.paypal.com/v1/payments/sale/SALE2" }] })
    ).toContain("SALE2");
    expect(saleIdsFromRefund({})).toEqual([]);
  });
});
