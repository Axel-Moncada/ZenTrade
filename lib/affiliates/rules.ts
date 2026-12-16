/** Reglas del programa de afiliados (Bloque A). Módulo puro: servidor, middleware, cliente y tests. */

export const REF_PARAM = "ref";
export const REF_COOKIE = "zt_ref";
export const REF_MAX_AGE = 90 * 24 * 60 * 60; // 90 días, en segundos

export const COMMISSION_PERCENT = 30;
export const COMMISSION_MONTHS = 12;
export const REFERRED_TRIAL_DAYS = 30;
export const COMMISSION_HOLD_DAYS = 30;
export const MIN_PAYOUT_USD = 25;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

/** Normaliza y valida un slug; null si no tiene el formato. */
export function parseRefSlug(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const slug = raw.trim().toLowerCase();
  return SLUG_RE.test(slug) ? slug : null;
}

/** "Kelly Ann!" → "kelly-ann" */
export function slugFromName(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 30)
    .replace(/^-+|-+$/g, "");
  return base.length >= 3 ? base : `partner${base ? `-${base}` : ""}`;
}

export function commissionCents(amountCents: number, percent: number): number {
  return Math.round((amountCents * percent) / 100);
}

/** "29.00" → 2900; null si no es un monto positivo. */
export function amountToCents(total: unknown): number | null {
  const n = typeof total === "string" || typeof total === "number" ? Number(total) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

/**
 * ¿El pago cae dentro de los `months` desde el primero? Se compara por día UTC para que el
 * cobro número 13, que PayPal puede hacer unas horas antes, no genere comisión.
 */
export function isWithinCommissionWindow(firstPayment: Date, payment: Date, months: number): boolean {
  const monthIndex = firstPayment.getUTCMonth() + months;
  const year = firstPayment.getUTCFullYear();
  const lastDayOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const limit = Date.UTC(year, monthIndex, Math.min(firstPayment.getUTCDate(), lastDayOfMonth));
  const day = Date.UTC(payment.getUTCFullYear(), payment.getUTCMonth(), payment.getUTCDate());
  return day < limit;
}

/**
 * IDs de venta posibles en un evento de reembolso o contracargo. En REFUNDED, `id` es el reembolso
 * y `sale_id` la venta; en REVERSED la venta puede venir solo en los links.
 */
export function saleIdsFromRefund(resource: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  for (const key of ["sale_id", "id"] as const) {
    const value = resource[key];
    if (typeof value === "string" && value) ids.add(value);
  }
  if (Array.isArray(resource.links)) {
    for (const link of resource.links as Array<{ href?: unknown }>) {
      const match = typeof link?.href === "string" ? /\/payments\/sale\/([A-Za-z0-9]+)/.exec(link.href) : null;
      if (match) ids.add(match[1]);
    }
  }
  return [...ids];
}
