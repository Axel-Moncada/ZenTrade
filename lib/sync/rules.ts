import type { Database } from "@/types/database.types";

/** Reglas del auto-sync. Módulo puro: servidor, cliente y tests. */

type PlanKey = Database["public"]["Tables"]["subscriptions"]["Row"]["plan_key"];

export const SYNC_TRIAL_DAYS = 14;
/** Días que faltan cuando se avisa que la prueba termina (día 11) */
export const SYNC_TRIAL_REMINDER_DAYS = 3;
export const MAX_EXECUTIONS_PER_REQUEST = 200;
export const MAX_SYNC_BODY_BYTES = 256 * 1024;
export const MAX_REQUESTS_PER_MINUTE = 60;
export const MAX_ACTIVE_TOKENS = 5;

/** Cuentas de la plataforma que se pueden vincular. null = sin límite */
export const SYNC_ACCOUNT_LIMITS: Record<PlanKey, number | null> = {
  free: 1,
  starter: 1,
  pro: 3,
  zenmode: null,
};

export interface SyncAccess {
  /** false = las ejecuciones se guardan, pero no se convierten en trades */
  allowed: boolean;
  accountLimit: number | null;
  /** Solo Free y Starter; null si el reloj no ha empezado o el plan no tiene límite de tiempo */
  trialEndsAt: string | null;
}

/** Free y Starter prueban el auto-sync 14 días desde la primera ejecución; Professional y ZenMode, siempre. */
export function getSyncAccess(plan: PlanKey, trialStartedAt: string | null, now: number = Date.now()): SyncAccess {
  const accountLimit = SYNC_ACCOUNT_LIMITS[plan];
  if (plan === "pro" || plan === "zenmode" || !trialStartedAt) {
    return { allowed: true, accountLimit, trialEndsAt: null };
  }
  const end = new Date(trialStartedAt).getTime() + SYNC_TRIAL_DAYS * 86_400_000;
  return { allowed: now < end, accountLimit, trialEndsAt: new Date(end).toISOString() };
}

/** Días que quedan, hacia arriba; 0 = terminó. */
export function syncTrialDaysLeft(trialEndsAt: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - now) / 86_400_000));
}

const SYNC_SOURCES: Record<string, { short: string; name: string }> = {
  ninjatrader: { short: "NT8", name: "NinjaTrader" },
};

/** Plataforma de la que llegó un trade; null = cargado a mano o por CSV. */
export function syncSource(source: string | null | undefined): { short: string; name: string } | null {
  if (!source || source === "manual") return null;
  return SYNC_SOURCES[source] ?? { short: "Auto", name: "your platform" };
}

/** Firma según el nombre de la cuenta, para precargar una cuenta nueva. Solo prefijos inequívocos. */
export function guessFirm(externalAccount: string): string | null {
  const name = externalAccount.trim().toUpperCase();
  if (/^(PA-?)?APEX/.test(name)) return "Apex Trader Funding";
  if (name.startsWith("TPT")) return "Take Profit Trader";
  return null;
}

const SYMBOL_JUNK = /[^A-Za-z0-9._ -]/g;

/** NinjaTrader: "MNQ 03-27" o "MNQ MAR27" → "MNQ". En otras fuentes el símbolo queda igual. */
export function parseRootSymbol(source: string, raw: string): string {
  const name = raw.trim().toUpperCase();
  const root = source === "ninjatrader" ? name.replace(/\s+(\d{2}-\d{2}|[A-Z]{3}\d{2})$/, "") : name;
  return root.replace(SYMBOL_JUNK, "").trim().slice(0, 20);
}

/** Campos que vienen de la plataforma y el usuario no puede cambiar. */
const PROTECTED_FIELDS = [
  "instrument_id",
  "trade_date",
  "contracts",
  "side",
  "result",
  "entry_time",
  "exit_time",
] as const;

function sameValue(a: unknown, b: unknown): boolean {
  const x = a ?? "";
  const y = b ?? "";
  if (typeof x === "number" || typeof y === "number") return x !== "" && y !== "" && Number(x) === Number(y);
  return x === y;
}

/**
 * El formulario envía el trade completo al guardar una nota. Se aceptan los campos protegidos
 * que no cambiaron (y se quitan del update); `changed` lista los que sí intentó cambiar.
 */
export function splitSyncedUpdate(
  current: Record<string, unknown>,
  body: Record<string, unknown>
): { changed: string[]; editable: Record<string, unknown> } {
  const editable = { ...body };
  const changed: string[] = [];
  for (const field of PROTECTED_FIELDS) {
    if (!(field in body)) continue;
    if (body[field] !== undefined && !sameValue(body[field], current[field])) changed.push(field);
    delete editable[field];
  }
  return { changed, editable };
}
