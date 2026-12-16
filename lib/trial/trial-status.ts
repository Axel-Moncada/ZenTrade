/**
 * Estado de la prueba de ZenMode (T3.3b). Módulo puro: se usa en servidor y en cliente.
 */

export const TRIAL_ID_PREFIX = "trial-zenmode-";

/** Estados que pueden dar acceso a un plan. Siempre se filtran además con isLiveSubscription. */
export const ACCESS_STATUSES = ["active", "on_trial", "cancelled"] as const;

/**
 * 'on_trial' y 'cancelled' dan acceso solo hasta current_period_end: quien cancela conserva
 * lo que ya pagó. La misma regla está en enforce_account_limit (supabase/032).
 */
export function isLiveSubscription(row: { status: string; current_period_end: string | null }): boolean {
  if (row.status !== "on_trial" && row.status !== "cancelled") return true;
  return !!row.current_period_end && new Date(row.current_period_end).getTime() > Date.now();
}

/** Días que faltan (redondeado hacia arriba). 0 si ya terminó. */
export function trialDaysLeft(periodEnd: string | null, now: number = Date.now()): number {
  if (!periodEnd) return 0;
  const ms = new Date(periodEnd).getTime() - now;
  return ms <= 0 ? 0 : Math.ceil(ms / (24 * 60 * 60 * 1000));
}

/** Normaliza el email para que user+1@gmail.com o u.s.e.r@gmail.com no reinicien la prueba. */
export function normalizeEmailForTrial(email: string): string {
  const [rawLocal, rawDomain] = email.trim().toLowerCase().split("@");
  if (!rawLocal || !rawDomain) return email.trim().toLowerCase();
  const domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let local = rawLocal.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}
