import { describe, expect, it, vi } from "vitest";

const inserts = vi.hoisted(() => [] as { table: string; row: Record<string, unknown> }[]);
const state = vi.hoisted(() => ({ duplicate: false }));
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {
    from: (table: string) => ({
      insert: async (row: Record<string, unknown>) => {
        if (table === "trial_grants" && state.duplicate) return { error: { code: "23505", message: "dup" } };
        inserts.push({ table, row });
        return { error: null };
      },
    }),
  },
}));

import { exclusionReason, sortForOutreach, toCsv, type ReactivationUser } from "@/lib/trial/reactivation";
import { grantTrial } from "@/lib/trial/signup-trial";

const NOW = new Date("2026-12-20T15:00:00Z").getTime();
const user = (extra: Partial<ReactivationUser> = {}): ReactivationUser => ({
  id: "u1", email: "a@example.com", name: "Ann", createdAt: "2026-11-01T00:00:00Z", confirmed: true,
  lastSignInAt: "2026-11-02T00:00:00Z", isBot: false, isAdmin: false, hadTrial: false, unsubscribed: false,
  subscriptions: [], accounts: 1, trades: 0, utmSource: null, country: "US", ...extra,
});
const sub = (status: string, current_period_end: string | null) => ({ subscriptions: [{ status, current_period_end }] });

describe("exclusionReason", () => {
  it("acepta una cuenta real anterior a la prueba automática", () => {
    expect(exclusionReason(user(), NOW)).toBeNull();
    expect(exclusionReason(user(sub("expired", "2026-12-30T00:00:00Z")), NOW)).toBeNull();
    expect(exclusionReason(user(sub("cancelled", "2026-12-01T00:00:00Z")), NOW)).toBeNull();
  });
  it("excluye bots, sin confirmar, nuevas, admins, bajas y con prueba", () => {
    expect(exclusionReason(user({ isBot: true }), NOW)).toBe("bot");
    expect(exclusionReason(user({ confirmed: false }), NOW)).toBe("unconfirmed");
    expect(exclusionReason(user({ createdAt: "2026-12-14T00:00:00Z" }), NOW)).toBe("created_after_launch");
    expect(exclusionReason(user({ isAdmin: true }), NOW)).toBe("admin");
    expect(exclusionReason(user({ unsubscribed: true }), NOW)).toBe("unsubscribed");
    expect(exclusionReason(user({ hadTrial: true }), NOW)).toBe("had_trial");
  });
  it("excluye planes vigentes: activo, pago atrasado y cancelado con días pagados", () => {
    for (const s of [sub("active", null), sub("past_due", "2026-12-01T00:00:00Z"), sub("cancelled", "2026-12-30T00:00:00Z")]) {
      expect(exclusionReason(user(s), NOW)).toBe("open_subscription");
    }
  });
});

it("ordena primero con trades y luego por último login", () => {
  const list = [
    user({ id: "nunca", lastSignInAt: null }),
    user({ id: "reciente", lastSignInAt: "2026-12-10T00:00:00Z" }),
    user({ id: "trades", trades: 3, lastSignInAt: "2026-05-01T00:00:00Z" }),
  ];
  expect(sortForOutreach(list).map((u) => u.id)).toEqual(["trades", "reciente", "nunca"]);
});

it("el CSV escapa separadores y neutraliza fórmulas", () => {
  const csv = toCsv([user({ name: '=HYPERLINK("x")' }), user({ id: "u2", name: "Doe; Jane" })], new Map([["u2", "2026-12-27T15:00:00Z"]]));
  const [, first, second] = csv.split("\r\n");
  expect(first).toContain(`"'=HYPERLINK(""x"")"`);
  expect(second).toContain('"Doe; Jane"');
  expect(second).toContain("zenmode trial");
  expect(second).toContain("2026-12-27");
});

describe("grantTrial", () => {
  it("marca la reactivación y crea ZenMode por 7 días", async () => {
    inserts.length = 0;
    const result = await grantTrial({ id: "u1", email: "a@example.com" }, 7, "reactivation");
    expect(result.granted).toBe(true);
    expect(inserts[0]).toMatchObject({ table: "trial_grants", row: { source: "reactivation" } });
    expect(inserts[1]).toMatchObject({ table: "subscriptions", row: { status: "on_trial", plan_key: "zenmode" } });
  });
  it("no da una segunda prueba al mismo email", async () => {
    inserts.length = 0;
    state.duplicate = true;
    expect(await grantTrial({ id: "u1", email: "a@example.com" }, 7, "reactivation")).toEqual({ granted: false, reason: "ALREADY_USED" });
    expect(inserts).toHaveLength(0);
    state.duplicate = false;
  });
});
