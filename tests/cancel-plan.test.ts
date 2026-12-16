import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  cancel: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/paypal/client", () => ({ cancelSubscription: h.cancel, getSubscription: h.get }));
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => {
        const q = {
          eq: () => q,
          in: (_: string, statuses: string[]) => ((q.statuses = statuses), q),
          order: async () => ({ data: h.rows.filter((r) => q.statuses.includes(String(r.status))), error: null }),
          statuses: [] as string[],
        };
        return q;
      },
      update: (patch: Record<string, unknown>) => ({
        eq: async (_: string, id: string) => {
          Object.assign(h.rows.find((r) => r.id === id)!, patch);
          return { error: null };
        },
      }),
    }),
  },
}));

import { cancelPlanForUser } from "@/lib/paypal/cancel-plan";
import { isLiveSubscription } from "@/lib/trial/trial-status";

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const row = (over: Record<string, unknown> = {}) => ({
  id: "1",
  status: "active",
  variant_id: "paypal-pro-monthly",
  processor_subscription_id: "I-ABC",
  current_period_end: inDays(10),
  ...over,
});

describe("Cancelar un plan", () => {
  beforeEach(() => {
    h.cancel.mockReset().mockResolvedValue(undefined);
    h.get.mockReset().mockResolvedValue({ status: "ACTIVE", billing_info: {} });
    h.rows = [row()];
  });

  it("conserva el acceso hasta la fecha pagada según PayPal", async () => {
    const next = inDays(11);
    h.get.mockResolvedValue({ status: "ACTIVE", billing_info: { next_billing_time: next } });
    expect(await cancelPlanForUser("u")).toEqual({ ok: true, endsAt: next });
    expect(h.rows[0]).toMatchObject({ status: "cancelled", current_period_end: next });
  });

  it("si PayPal falla, no dice que se canceló ni cambia nada", async () => {
    h.cancel.mockRejectedValue(new Error("500"));
    expect(await cancelPlanForUser("u")).toEqual({ ok: false, reason: "PAYPAL_ERROR" });
    expect(h.rows[0].status).toBe("active");
  });

  it("con el pago vencido cancela sin regalar días", async () => {
    const past = inDays(-2);
    h.rows = [row({ status: "past_due", current_period_end: past })];
    h.get.mockResolvedValue({ status: "ACTIVE", billing_info: { next_billing_time: inDays(3) } });
    expect(await cancelPlanForUser("u")).toEqual({ ok: true, endsAt: past });
    expect(h.cancel).toHaveBeenCalledWith("I-ABC");
  });

  it("no toca el ZenMode gratis de un afiliado", async () => {
    h.rows = [row({ variant_id: "affiliate-zenmode", processor_subscription_id: "affiliate-u", current_period_end: null })];
    expect(await cancelPlanForUser("u")).toEqual({ ok: false, reason: "NO_SUBSCRIPTION" });
  });

  it("da acceso a un plan cancelado solo mientras dure el período", () => {
    expect(isLiveSubscription({ status: "cancelled", current_period_end: inDays(1) })).toBe(true);
    expect(isLiveSubscription({ status: "cancelled", current_period_end: inDays(-1) })).toBe(false);
    expect(isLiveSubscription({ status: "cancelled", current_period_end: null })).toBe(false);
    expect(isLiveSubscription({ status: "active", current_period_end: null })).toBe(true);
  });
});

describe("cancelSubscription (cliente de PayPal)", () => {
  async function run(cancelStatus: number, subscriptionStatus: string) {
    const { cancelSubscription } = await vi.importActual<typeof import("@/lib/paypal/client")>("@/lib/paypal/client");
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("/oauth2/token")) return Response.json({ access_token: "t", expires_in: 100 });
      if (url.endsWith("/cancel")) return new Response(null, { status: cancelStatus });
      return Response.json({ status: subscriptionStatus });
    });
    try {
      await cancelSubscription("I-ABC");
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it("solo acepta un 422 si PayPal confirma que ya está cancelada", async () => {
    await expect(run(204, "ACTIVE")).resolves.toBeUndefined();
    await expect(run(422, "CANCELLED")).resolves.toBeUndefined();
    await expect(run(422, "ACTIVE")).rejects.toThrow();
    await expect(run(500, "ACTIVE")).rejects.toThrow();
  });
});
