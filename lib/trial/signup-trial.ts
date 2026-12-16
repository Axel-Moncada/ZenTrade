import { createHash } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TRIAL_ID_PREFIX, normalizeEmailForTrial } from "@/lib/trial/trial-status";

/**
 * T3.3b (Bloque 3): toda cuenta nueva recibe ZenMode durante 7 días, sin tarjeta.
 *
 * - Se concede al confirmar el email o al entrar por primera vez con Google
 *   (las cuentas bot nunca confirman, así que no reciben prueba).
 * - Es una fila normal de `subscriptions` con status 'on_trial': getUserPlan, usePlan
 *   y el límite de cuentas de la base ya la reconocen como ZenMode.
 * - Al vencer, getUserPlan/usePlan dejan de contarla (current_period_end < ahora) y el
 *   cron diario la marca 'expired'. No se cobra nada ni se borran datos.
 * - Si el usuario paga durante la prueba, la activación de PayPal reutiliza la fila más
 *   reciente del usuario, así que la prueba se convierte en la suscripción pagada.
 * - Quien llega por el link de un afiliado recibe 30 días (lib/affiliates/signup.ts decide cuántos).
 * - Una sola vez por email: `trial_grants` guarda el hash del email normalizado.
 */

export const TRIAL_DAYS = 7;
export const TRIAL_PLAN = "zenmode" as const;
/** Solo cuentas creadas desde el lanzamiento de la prueba (las anteriores no la reciben). */
export const TRIAL_ELIGIBLE_FROM = "2026-12-14T00:00:00Z";

export function emailHashForTrial(email: string): string {
  return createHash("sha256").update(normalizeEmailForTrial(email)).digest("hex");
}

export function isTrialSubscriptionId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(TRIAL_ID_PREFIX);
}

interface TrialUser {
  id: string;
  email?: string | null;
  created_at?: string | null;
}

export type TrialGrantResult =
  | { granted: true; endsAt: string }
  | { granted: false; reason: "NO_EMAIL" | "NOT_ELIGIBLE" | "HAS_SUBSCRIPTION" | "ALREADY_USED" | "DB_ERROR" };

/** Idempotente: se puede llamar en cada login; solo concede la primera vez. */
export async function grantSignupTrial(user: TrialUser, days: number = TRIAL_DAYS): Promise<TrialGrantResult> {
  if (!user.email) return { granted: false, reason: "NO_EMAIL" };
  if (!user.created_at || new Date(user.created_at) < new Date(TRIAL_ELIGIBLE_FROM)) {
    return { granted: false, reason: "NOT_ELIGIBLE" };
  }

  // Quien ya tiene (o tuvo) una suscripción no recibe prueba
  const { data: existing, error: subError } = await supabaseAdmin
    .from("subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);
  if (subError) {
    console.error("[trial] error leyendo suscripciones:", subError.message);
    return { granted: false, reason: "DB_ERROR" };
  }
  if (existing && existing.length > 0) return { granted: false, reason: "HAS_SUBSCRIPTION" };

  return grantTrial({ id: user.id, email: user.email }, days);
}

export type TrialSource = "signup" | "reactivation";

/**
 * Crea la prueba sin revisar si la cuenta es elegible: eso lo decide quien llama.
 * `trial_grants` impide dar dos pruebas al mismo email.
 */
export async function grantTrial(
  user: { id: string; email: string },
  days: number = TRIAL_DAYS,
  source: TrialSource = "signup"
): Promise<TrialGrantResult> {
  const now = new Date();
  const endsAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  const emailHash = emailHashForTrial(user.email);

  // La clave primaria del hash hace que solo una llamada gane, aunque lleguen dos a la vez
  const { error: grantError } = await supabaseAdmin
    .from("trial_grants")
    // En el registro no se envía `source` (la base pone 'signup'): así funciona también sin la migración 034
    .insert({
      email_hash: emailHash,
      user_id: user.id,
      plan_key: TRIAL_PLAN,
      ends_at: endsAt,
      ...(source !== "signup" && { source }),
    });
  if (grantError) {
    if (grantError.code === "23505") return { granted: false, reason: "ALREADY_USED" };
    console.error("[trial] error registrando la prueba:", grantError.message);
    return { granted: false, reason: "DB_ERROR" };
  }

  const { error: insertError } = await supabaseAdmin.from("subscriptions").insert({
    user_id: user.id,
    plan_key: TRIAL_PLAN,
    billing_interval: "monthly",
    status: "on_trial",
    processor_subscription_id: `${TRIAL_ID_PREFIX}${user.id}`,
    processor_customer_id: "trial",
    variant_id: `trial-zenmode-${days}d`,
    current_period_end: endsAt,
    customer_portal_url: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  });
  if (insertError) {
    console.error("[trial] error creando la suscripción de prueba:", insertError.message);
    // Sin suscripción no hubo prueba: se libera el email para un reintento
    await supabaseAdmin.from("trial_grants").delete().eq("email_hash", emailHash);
    return { granted: false, reason: "DB_ERROR" };
  }

  console.log(`[trial] ZenMode ${days} días concedido a ${user.id} hasta ${endsAt}`);
  return { granted: true, endsAt };
}
