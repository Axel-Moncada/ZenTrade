import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  sale: vi.fn(),
  payments: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@/lib/paypal/client", () => ({
  getSale: h.sale,
  listSubscriptionPayments: h.payments,
  cancelSubscription: h.cancel,
}));
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.row, error: null }) }) }),
      update: (patch: Record<string, unknown>) => ({
        eq: async () => {
          Object.assign(h.row!, patch);
          return { error: null };
        },
      }),
    }),
  },
}));

import { endAccessAfterRefund } from "@/lib/paypal/refund-access";
import { isLiveSubscription } from "@/lib/trial/trial-status";

const event = { id: "REFUND1", sale_id: "SALE1" };
const live = () => isLiveSubscription({ status: String(h.row!.status), current_period_end: String(h.row!.current_period_end) });

describe("Reembolso completo", () => {
  beforeEach(() => {
    h.row = {
      id: "1",
      status: "active",
      billing_interval: "monthly",
      current_period_end: new Date(Date.now() + 20 * 86_400_000).toISOString(),
    };
    h.sale.mockReset().mockImplementation(async (id: string) =>
      id === "SALE1" ? { id, state: "refunded", billing_agreement_id: "I-ABC" } : null
    );
    h.payments.mockReset().mockResolvedValue([{ id: "SALE1", status: "REFUNDED" }]);
    h.cancel.mockReset().mockResolvedValue(undefined);
  });

  it("termina el plan y cancela en PayPal; el evento CANCELLED posterior no lo revive", async () => {
    await endAccessAfterRefund(event, "refund");
    expect(h.cancel).toHaveBeenCalledWith("I-ABC");
    expect(h.row!.status).toBe("expired");
    h.row!.status = "cancelled";
    expect(live()).toBe(false);
  });

  it("también corta el acceso de quien ya había cancelado", async () => {
    h.row!.status = "cancelled";
    await endAccessAfterRefund(event, "refund");
    expect(h.row!.status).toBe("expired");
  });

  it("un reembolso parcial conserva el plan", async () => {
    h.sale.mockResolvedValue({ id: "SALE1", state: "partially_refunded", billing_agreement_id: "I-ABC" });
    await endAccessAfterRefund(event, "refund");
    expect(h.cancel).not.toHaveBeenCalled();
    expect(live()).toBe(true);
  });

  it("devolver un cobro duplicado conserva el plan", async () => {
    h.payments.mockResolvedValue([{ id: "SALE1", status: "REFUNDED" }, { id: "SALE2", status: "COMPLETED" }]);
    await endAccessAfterRefund(event, "refund");
    expect(h.cancel).not.toHaveBeenCalled();
    expect(h.row!.status).toBe("active");
  });

  it("un contracargo termina el plan", async () => {
    h.sale.mockResolvedValue({ id: "SALE1", state: "completed", billing_agreement_id: "I-ABC" });
    await endAccessAfterRefund({ id: "SALE1" }, "reversal");
    expect(h.row!.status).toBe("expired");
  });

  it("si PayPal no confirma la cancelación, falla para que se reintente y no toca el plan", async () => {
    h.cancel.mockRejectedValue(new Error("500"));
    await expect(endAccessAfterRefund(event, "refund")).rejects.toThrow();
    expect(h.row!.status).toBe("active");
  });
});
