import { supabaseAdmin } from '@/lib/supabase/admin';
import { cancelSubscription, getSubscription } from '@/lib/paypal/client';
import { PARTNER_VARIANT } from '@/lib/affiliates/partner-access';

interface PlanRow {
  id: string;
  status: string;
  variant_id: string | null;
  processor_subscription_id: string | null;
  current_period_end: string | null;
}

export type CancelPlanResult =
  | { ok: true; endsAt: string | null }
  | { ok: false; reason: 'NO_SUBSCRIPTION' | 'PAYPAL_ERROR' | 'DB_ERROR' };

/** Fecha del próximo cobro según PayPal. Hay que leerla antes de cancelar: después ya no viene. */
async function paidUntil(subscriptionId: string): Promise<string | null> {
  try {
    const next = (await getSubscription(subscriptionId)).billing_info?.next_billing_time;
    return next && new Date(next).getTime() > Date.now() ? new Date(next).toISOString() : null;
  } catch (err) {
    console.error(`[cancel-plan] no se pudo leer el próximo cobro de ${subscriptionId}:`, err);
    return null;
  }
}

/**
 * Cancela el plan del usuario. Solo lo marca 'cancelled' cuando PayPal lo confirma; el acceso
 * sigue hasta current_period_end (ver isLiveSubscription). El ZenMode de los afiliados no se
 * cancela aquí: no tiene cobros.
 */
export async function cancelPlanForUser(userId: string): Promise<CancelPlanResult> {
  const { data, error } = await supabaseAdmin
    .from('subscriptions')
    .select('id, status, variant_id, processor_subscription_id, current_period_end')
    .eq('user_id', userId)
    .in('status', ['active', 'past_due'])
    .order('created_at', { ascending: false });
  if (error) {
    console.error('[cancel-plan] error leyendo suscripciones:', error.message);
    return { ok: false, reason: 'DB_ERROR' };
  }

  const rows = (data as PlanRow[]).filter(r => r.variant_id !== PARTNER_VARIANT);
  if (rows.length === 0) return { ok: false, reason: 'NO_SUBSCRIPTION' };

  let endsAt: string | null = null;
  for (const row of rows) {
    let periodEnd = row.current_period_end;
    const paypalId = row.processor_subscription_id;
    if (paypalId?.startsWith('I-')) {
      // Con el pago vencido, la fecha de PayPal es un reintento de cobro, no un período pagado
      if (row.status === 'active') periodEnd = (await paidUntil(paypalId)) ?? periodEnd;
      try {
        await cancelSubscription(paypalId);
      } catch (err) {
        console.error(`[cancel-plan] PayPal no confirmó la cancelación de ${paypalId}:`, err);
        return { ok: false, reason: 'PAYPAL_ERROR' };
      }
    }
    const { error: updateError } = await supabaseAdmin
      .from('subscriptions')
      .update({ status: 'cancelled', current_period_end: periodEnd, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (updateError) {
      console.error('[cancel-plan] error guardando la cancelación:', updateError.message);
      return { ok: false, reason: 'DB_ERROR' };
    }
    if (periodEnd && (!endsAt || new Date(periodEnd) > new Date(endsAt))) endsAt = periodEnd;
  }
  return { ok: true, endsAt };
}
