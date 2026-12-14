import { describe, expect, it } from "vitest";
import { isLiveSubscription, normalizeEmailForTrial, trialDaysLeft } from "@/lib/trial/trial-status";
import { currentImportMonth, IMPORT_MONTHLY_LIMITS, importLimitReachedMessage } from "@/lib/plans/import-limits";

describe("T3.3b — prueba de ZenMode", () => {
  it("normaliza alias para que la prueba no se reinicie", () => {
    expect(normalizeEmailForTrial("J.Doe+eval2@Gmail.com")).toBe("jdoe@gmail.com");
    expect(normalizeEmailForTrial("jdoe@googlemail.com")).toBe("jdoe@gmail.com");
    expect(normalizeEmailForTrial("trader+x@outlook.com")).toBe("trader@outlook.com");
    // fuera de Gmail los puntos sí distinguen cuentas
    expect(normalizeEmailForTrial("j.doe@outlook.com")).toBe("j.doe@outlook.com");
  });

  it("una prueba vencida no da acceso; un plan pagado sí", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(isLiveSubscription({ status: "on_trial", current_period_end: past })).toBe(false);
    expect(isLiveSubscription({ status: "on_trial", current_period_end: future })).toBe(true);
    expect(isLiveSubscription({ status: "on_trial", current_period_end: null })).toBe(false);
    expect(isLiveSubscription({ status: "active", current_period_end: past })).toBe(true);
  });

  it("cuenta los días restantes hacia arriba", () => {
    const now = Date.parse("2026-12-14T10:00:00Z");
    expect(trialDaysLeft("2026-12-21T10:00:00Z", now)).toBe(7);
    expect(trialDaysLeft("2026-12-16T09:00:00Z", now)).toBe(2); // día 5: aviso destacado
    expect(trialDaysLeft("2026-12-14T11:00:00Z", now)).toBe(1);
    expect(trialDaysLeft("2026-12-14T09:00:00Z", now)).toBe(0);
    expect(trialDaysLeft(null, now)).toBe(0);
  });
});

describe("T3.3a — tope de import CSV", () => {
  it("Free y Starter tienen tope; Professional y ZenMode no", () => {
    expect(IMPORT_MONTHLY_LIMITS.free).toBe(30);
    expect(IMPORT_MONTHLY_LIMITS.starter).toBe(IMPORT_MONTHLY_LIMITS.free);
    expect(IMPORT_MONTHLY_LIMITS.pro).toBeNull();
    expect(IMPORT_MONTHLY_LIMITS.zenmode).toBeNull();
  });

  it("usa el mes calendario en UTC", () => {
    expect(currentImportMonth(new Date("2026-12-31T23:59:00Z"))).toBe("2026-12-01");
    expect(currentImportMonth(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01-01");
  });

  it("el mensaje dice el plan y que la carga manual sigue ilimitada", () => {
    const msg = importLimitReachedMessage(30, "free");
    expect(msg).toContain("You've imported 30 trades this month on the Free plan");
    expect(msg).toContain("Upgrade to Professional for unlimited imports");
    expect(msg).toContain("Manual trade logging stays unlimited");
  });
});
