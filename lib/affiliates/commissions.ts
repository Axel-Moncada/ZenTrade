import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseCustomId } from "@/lib/paypal/activate-subscription";
import { getSubscription } from "@/lib/paypal/client";
import {
  COMMISSION_HOLD_DAYS,
  amountToCents,
  commissionCents,
  isWithinCommissionWindow,
  saleIdsFromRefund,
} from "@/lib/affiliates/rules";

const UNIQUE_VIOLATION = "23505";

/**
 * Usuario de un pago. Primero el custom_id que viaja en el propio evento: el pago puede llegar
 * antes que BILLING.SUBSCRIPTION.ACTIVATED, cuando aún no hay fila en `subscriptions`.
 */
async function resolvePayingUser(resource: Record<string, unknown>, subscriptionId: string): Promise<string | null> {
  for (const key of ["custom", "custom_id"] as const) {
    const value = resource[key];
    const parsed = typeof value === "string" ? parseCustomId(value) : null;
    if (parsed) return parsed.userId;
  }

  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("user_id")
    .eq("processor_subscription_id", subscriptionId)
    .maybeSingle();
  if (error) throw new Error(`subscriptions: ${error.message}`);
  if (data) return data.user_id as string;

  return parseCustomId((await getSubscription(subscriptionId)).custom_id)?.userId ?? null;
}

/**
 * A4: registra la comisión de un PAYMENT.SALE.COMPLETED (alta o renovación).
 * Idempotente por el ID de la venta. Lanza si falla la base o PayPal, para que el webhook
 * responda 500 y PayPal reintente.
 */
export async function recordCommission(resource: Record<string, unknown>): Promise<void> {
  const saleId = typeof resource.id === "string" ? resource.id : null;
  const subscriptionId = typeof resource.billing_agreement_id === "string" ? resource.billing_agreement_id : null;
  if (!saleId || !subscriptionId) return;

  const amount = resource.amount as { total?: unknown; currency?: unknown } | undefined;
  const amountCents = amountToCents(amount?.total);
  if (amountCents === null) return;

  const userId = await resolvePayingUser(resource, subscriptionId);
  if (!userId) return;

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("referred_by")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new Error(`profiles: ${profileError.message}`);
  const affiliateId = profile?.referred_by as string | null | undefined;
  if (!affiliateId) return;

  const { data: affiliate, error: affiliateError } = await supabaseAdmin
    .from("affiliate_codes")
    .select("commission_percent, commission_months")
    .eq("id", affiliateId)
    .single();
  if (affiliateError) throw new Error(`affiliate_codes: ${affiliateError.message}`);

  // El primer pago abre la ventana de meses (cuenta aunque se haya reembolsado)
  const { data: first, error: firstError } = await supabaseAdmin
    .from("affiliate_commissions")
    .select("payment_at")
    .eq("user_id", userId)
    .order("payment_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (firstError) throw new Error(`affiliate_commissions: ${firstError.message}`);

  const created = typeof resource.create_time === "string" ? new Date(resource.create_time) : new Date();
  const paymentAt = Number.isNaN(created.getTime()) ? new Date() : created;
  if (first && !isWithinCommissionWindow(new Date(first.payment_at as string), paymentAt, affiliate.commission_months as number)) {
    return;
  }

  const { error } = await supabaseAdmin.from("affiliate_commissions").insert({
    affiliate_id: affiliateId,
    user_id: userId,
    paypal_transaction_id: saleId,
    paypal_subscription_id: subscriptionId,
    amount_paid_cents: amountCents,
    commission_cents: commissionCents(amountCents, affiliate.commission_percent as number),
    currency: typeof amount?.currency === "string" ? amount.currency : "USD",
    payment_at: paymentAt.toISOString(),
    available_at: new Date(paymentAt.getTime() + COMMISSION_HOLD_DAYS * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error && error.code !== UNIQUE_VIOLATION) throw new Error(`insert: ${error.message}`);
  if (!error) console.log(`[affiliates] comisión registrada para la venta ${saleId}`);
}

/** Reembolso o contracargo: la comisión de esa venta se anula. Conserva `paid_at` si ya se había pagado. */
export async function voidCommission(resource: Record<string, unknown>): Promise<void> {
  const saleIds = saleIdsFromRefund(resource);
  if (saleIds.length === 0) return;
  const { data, error } = await supabaseAdmin
    .from("affiliate_commissions")
    .update({ status: "void", voided_at: new Date().toISOString() })
    .in("paypal_transaction_id", saleIds)
    .neq("status", "void")
    .select("id");
  if (error) throw new Error(`void: ${error.message}`);
  if (data.length > 0) console.log(`[affiliates] ${data.length} comisión(es) anulada(s) por reembolso`);
}
