import type { Database } from "@/types/database.types";

type PlanKey = Database["public"]["Tables"]["subscriptions"]["Row"]["plan_key"];

/**
 * T3.3a (Bloque 3): trades que se pueden importar por CSV en un mes calendario (UTC).
 * null = sin límite. La carga manual de trades no tiene límite en ningún plan.
 * Starter tiene el mismo cupo que Free para que el plan de pago nunca quede por debajo del gratis.
 * Fuente única: el servidor (/api/trades/import) y la UI leen de aquí.
 */
export const IMPORT_MONTHLY_LIMITS: Record<PlanKey, number | null> = {
  free: 30,
  starter: 30,
  pro: null,
  zenmode: null,
};

export const FREE_IMPORT_LIMIT = IMPORT_MONTHLY_LIMITS.free ?? 0;

export function importLimitFor(plan: PlanKey): number | null {
  return IMPORT_MONTHLY_LIMITS[plan];
}

/** Primer día del mes calendario en UTC, en formato YYYY-MM-DD (clave de import_usage). */
export function currentImportMonth(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

const PLAN_LABEL: Record<PlanKey, string> = { free: "Free", starter: "Starter", pro: "Professional", zenmode: "ZenMode" };

export function importLimitReachedMessage(limit: number, plan: PlanKey): string {
  return `You've imported ${limit} trades this month on the ${PLAN_LABEL[plan]} plan. Upgrade to Professional for unlimited imports. Manual trade logging stays unlimited.`;
}
