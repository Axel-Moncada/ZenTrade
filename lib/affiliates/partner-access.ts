import { supabaseAdmin } from "@/lib/supabase/admin";
import { releaseHeldTrades } from "@/lib/sync/sync-user";

/**
 * ZenMode gratis para el creador mientras sea afiliado activo (decisión del fundador, 2026-12-16).
 * Es una fila de `subscriptions` sin fecha de fin; no es un cliente de pago (ver métricas del admin).
 */
export const PARTNER_VARIANT = "affiliate-zenmode";
const partnerSubscriptionId = (userId: string) => `affiliate-${userId}`;

export type PartnerAccessResult = "granted" | "no_account" | "has_paid_plan" | "error";

export async function grantPartnerAccess(userId: string): Promise<PartnerAccessResult> {
  const { data: rows, error } = await supabaseAdmin
    .from("subscriptions")
    .select("id, status, processor_subscription_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[affiliates] error leyendo suscripciones:", error.message);
    return "error";
  }
  // Si ya paga, no se toca su suscripción: hay que cancelarla antes a mano
  const paying = rows.some(
    (r) => ["active", "past_due"].includes(r.status as string) && String(r.processor_subscription_id ?? "").startsWith("I-")
  );
  if (paying) return "has_paid_plan";

  const now = new Date().toISOString();
  const values = {
    plan_key: "zenmode",
    billing_interval: "monthly",
    status: "active",
    processor_subscription_id: partnerSubscriptionId(userId),
    processor_customer_id: "affiliate",
    variant_id: PARTNER_VARIANT,
    current_period_end: null,
    customer_portal_url: null,
    updated_at: now,
  };
  const { error: writeError } =
    rows.length > 0
      ? await supabaseAdmin.from("subscriptions").update(values).eq("id", rows[0].id)
      : await supabaseAdmin.from("subscriptions").insert({ user_id: userId, created_at: now, ...values });
  if (writeError) {
    console.error("[affiliates] error dando ZenMode al afiliado:", writeError.message);
    return "error";
  }
  releaseHeldTrades(userId);
  return "granted";
}

async function userIdByEmail(email: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.id as string | undefined) ?? null;
}

/** Al activar: si el creador ya tiene cuenta recibe ZenMode; si no, lo recibe al registrarse. */
export async function grantPartnerAccessByEmail(email: string): Promise<PartnerAccessResult> {
  const userId = await userIdByEmail(email);
  return userId ? grantPartnerAccess(userId) : "no_account";
}

export async function revokePartnerAccessByEmail(email: string): Promise<void> {
  const userId = await userIdByEmail(email);
  if (!userId) return;
  const { error } = await supabaseAdmin
    .from("subscriptions")
    .update({ status: "expired", updated_at: new Date().toISOString() })
    .eq("processor_subscription_id", partnerSubscriptionId(userId));
  if (error) throw new Error(error.message);
}
