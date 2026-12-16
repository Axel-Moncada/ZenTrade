import { supabaseAdmin } from '@/lib/supabase/admin';
import { cancelSubscription, getSale, listSubscriptionPayments } from '@/lib/paypal/client';
import { saleIdsFromRefund } from '@/lib/affiliates/rules';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pagos que siguen en manos de ZenTrade (un reembolso parcial conserva el plan). */
const KEPT_PAYMENT = ['COMPLETED', 'PARTIALLY_REFUNDED'];

/**
 * Reembolso completo o contracargo: el plan termina ya y PayPal deja de cobrar (decisión del
 * fundador, 2026-12-16). No hace nada si el reembolso es parcial, si otro pago cubre el período
 * actual (p. ej. se devolvió un cobro duplicado) o si el usuario ya cambió de suscripción.
 *
 * Idempotente. Lanza si falla PayPal o la base, para que el webhook responda 500 y PayPal reintente.
 */
export async function endAccessAfterRefund(
  resource: Record<string, unknown>,
  kind: 'refund' | 'reversal'
): Promise<void> {
  for (const saleId of saleIdsFromRefund(resource)) {
    const sale = await getSale(saleId);
    if (!sale?.billing_agreement_id) continue; // era el ID del reembolso, o un pago sin suscripción
    if (kind === 'refund' && sale.state !== 'refunded') return;

    const subscriptionId = sale.billing_agreement_id;
    const { data: row, error } = await supabaseAdmin
      .from('subscriptions')
      .select('id, status, billing_interval')
      .eq('processor_subscription_id', subscriptionId)
      .maybeSingle();
    if (error) throw new Error(`subscriptions: ${error.message}`);
    if (!row || row.status === 'expired') return;

    const now = new Date();
    const periodDays = row.billing_interval === 'annual' ? 366 : 31;
    const payments = await listSubscriptionPayments(subscriptionId, new Date(now.getTime() - periodDays * DAY_MS), now);
    if (payments.some((p) => p.id !== saleId && KEPT_PAYMENT.includes(p.status))) return;

    // Primero PayPal: nunca dejar sin plan a alguien a quien se le seguiría cobrando
    await cancelSubscription(subscriptionId);
    // La fecha también termina hoy: el evento CANCELLED que llega después no devuelve el acceso
    const { error: updateError } = await supabaseAdmin
      .from('subscriptions')
      .update({ status: 'expired', current_period_end: now.toISOString(), updated_at: now.toISOString() })
      .eq('id', row.id);
    if (updateError) throw new Error(`subscriptions: ${updateError.message}`);
    console.log(`[paypal] plan terminado por ${kind} de la venta ${saleId} (${subscriptionId})`);
    return;
  }
}
