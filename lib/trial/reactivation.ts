import { TRIAL_ELIGIBLE_FROM } from "@/lib/trial/signup-trial";

/**
 * T10.2: 7 días de ZenMode para cuentas reales anteriores a la prueba automática.
 * Módulo sin acceso a datos: los lee y escribe scripts/reactivate-users.ts.
 */

export interface ReactivationUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  /** Email confirmado. Con Google siempre lo está */
  confirmed: boolean;
  lastSignInAt: string | null;
  isBot: boolean;
  isAdmin: boolean;
  hadTrial: boolean;
  unsubscribed: boolean;
  subscriptions: { status: string; current_period_end: string | null }[];
  accounts: number;
  trades: number;
  utmSource: string | null;
  country: string | null;
}

/**
 * Cualquier suscripción sin terminar la excluye, también un pago atrasado.
 * 'expired' y los períodos ya vencidos de 'cancelled' u 'on_trial' no cuentan.
 */
function hasOpenSubscription(user: ReactivationUser, now: number): boolean {
  return user.subscriptions.some((s) => {
    if (s.status === "expired") return false;
    if (s.status !== "cancelled" && s.status !== "on_trial") return true;
    return !!s.current_period_end && new Date(s.current_period_end).getTime() > now;
  });
}

export type ExclusionReason =
  | "admin" | "created_after_launch" | "bot" | "unconfirmed" | "open_subscription" | "had_trial" | "unsubscribed";

/** null = recibe los 7 días. */
export function exclusionReason(user: ReactivationUser, now: number = Date.now()): ExclusionReason | null {
  if (new Date(user.createdAt) >= new Date(TRIAL_ELIGIBLE_FROM)) return "created_after_launch";
  if (user.isBot) return "bot";
  if (user.isAdmin) return "admin";
  if (!user.confirmed) return "unconfirmed";
  if (hasOpenSubscription(user, now)) return "open_subscription";
  if (user.hadTrial) return "had_trial";
  if (user.unsubscribed) return "unsubscribed"; // no se le puede escribir: gastaría los días sin saberlo
  return null;
}

/** Primero quienes tienen trades; dentro de cada grupo, el último login más reciente. */
export function sortForOutreach(users: readonly ReactivationUser[]): ReactivationUser[] {
  const login = (u: ReactivationUser) => (u.lastSignInAt ? new Date(u.lastSignInAt).getTime() : 0);
  return [...users].sort((a, b) => Number(b.trades > 0) - Number(a.trades > 0) || login(b) - login(a));
}

/** Nombre, país y utm los escribe el usuario: un texto que empieza con = + - @ sería una fórmula en Excel. */
function cell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const HEADERS = [
  "email", "name", "signup_date", "last_login", "trading_accounts", "trades", "current_plan",
  "utm_source", "country", "zenmode_until", "emailed_on", "reply",
];

/** Separado por ";" y con BOM: así Excel en español lo abre en columnas y con acentos. */
export function toCsv(users: readonly ReactivationUser[], endsAt: ReadonlyMap<string, string> = new Map()): string {
  const rows = users.map((u) => {
    const end = endsAt.get(u.id) ?? null;
    return [
      u.email, u.name, u.createdAt.slice(0, 10), u.lastSignInAt?.slice(0, 10) ?? null, u.accounts, u.trades,
      end ? "zenmode trial" : "free", u.utmSource, u.country, end?.slice(0, 10) ?? null, null, null,
    ].map(cell).join(";");
  });
  return `﻿${[HEADERS.join(";"), ...rows].join("\r\n")}\r\n`;
}
