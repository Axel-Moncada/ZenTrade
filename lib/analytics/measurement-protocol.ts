import { supabaseAdmin } from "@/lib/supabase/admin";
import { GA_MEASUREMENT_ID } from "@/lib/analytics/ga-cookies";

interface ServerPurchase {
  userId: string;
  transactionId: string;
  value: number;
  plan: string;
  interval: string;
}

/**
 * Envía `purchase` a GA4 desde el servidor (Measurement Protocol).
 * Cubre el caso en que el pago se activa por webhook y el usuario nunca vuelve
 * a Billing. Usa el client_id guardado al iniciar el checkout para que GA4
 * (y Google Ads, que importa la conversión) lo atribuya a la sesión original.
 * transaction_id = ID de la suscripción de PayPal: GA4 descarta el duplicado
 * si el navegador también envía la compra.
 * Requiere GA4_API_SECRET (GA4 → Admin → Data streams → Measurement Protocol API secrets).
 */
export async function sendServerPurchase(p: ServerPurchase): Promise<void> {
  const apiSecret = process.env.GA4_API_SECRET;
  if (!apiSecret) {
    console.warn("[ga4-mp] GA4_API_SECRET no configurado: purchase no enviado desde el servidor");
    return;
  }

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("ga_client_id, ga_session_id")
    .eq("id", p.userId)
    .maybeSingle();

  const clientId = profile?.ga_client_id ?? `server.${p.userId}`;
  const sessionId = profile?.ga_session_id ?? undefined;

  const body = {
    client_id: clientId,
    user_id: p.userId,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: p.transactionId,
          value: p.value,
          currency: "USD",
          plan: p.plan,
          interval: p.interval,
          ...(sessionId && { session_id: sessionId }),
          engagement_time_msec: 1,
          items: [
            {
              item_id: `${p.plan}-${p.interval}`,
              item_name: `Zentrade ${p.plan} (${p.interval})`,
              price: p.value,
              quantity: 1,
            },
          ],
        },
      },
    ],
  };

  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${GA_MEASUREMENT_ID}&api_secret=${encodeURIComponent(apiSecret)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error("[ga4-mp] purchase falló:", res.status);
    return;
  }
  console.log(`[ga4-mp] purchase enviado (${p.transactionId}, ${p.value} USD)`);
}
