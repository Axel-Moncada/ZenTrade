import { unsubscribeUrl } from "@/lib/email/unsubscribe";
import { resend } from "@/lib/resend/client";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TRIAL_ID_PREFIX } from "@/lib/trial/trial-status";
import {
  dueTrialEmail, isPromotional, trialEmailCopy, trialEmailFooter, trialEmailHtml, type TrialEmailKind,
} from "@/lib/trial/trial-email-copy";

/**
 * T10.1: correos de Axel durante la prueba de ZenMode. e0 sale al empezar; el resto, en el cron diario
 * `send-scheduled-emails`. `trial_emails` (supabase/035) garantiza que cada uno salga una vez.
 * Las pruebas de reactivación (trial_grants.source) no entran: a esas personas les escribe Axel a mano.
 */

const DAY = 86_400_000;
const SENDER = "info@zen-trader.com";
const FROM = `Axel from ZenTrade <${SENDER}>`;

interface Recipient {
  id: string;
  email: string;
  name: string | null;
  endsAt: string;
}

async function countTrades(userId: string): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Devuelve true solo si el correo salió. Reserva la fila antes de enviar para que dos procesos no lo repitan. */
async function sendTrialEmail(to: Recipient, kind: TrialEmailKind, now: Date): Promise<boolean> {
  let promo: { address: string; unsubscribe: string } | null = null;
  if (isPromotional(kind)) {
    const address = process.env.COMPANY_POSTAL_ADDRESS?.trim();
    if (!address) return false;
    promo = { address, unsubscribe: unsubscribeUrl(to.email) };
  }
  const trades = kind === "e3" ? await countTrades(to.id) : 0;
  const { subject, body } = trialEmailCopy(kind, { name: to.name, endsAt: to.endsAt, trades, now });
  const footer = trialEmailFooter(promo);

  const { error: claimError } = await supabaseAdmin.from("trial_emails").insert({ user_id: to.id, kind });
  if (claimError) {
    if (claimError.code !== "23505") console.error("[trial-emails] registro:", claimError.message);
    return false;
  }

  let failure: string | null = null;
  try {
    const result = await resend.emails.send(
      {
        from: FROM,
        replyTo: SENDER,
        to: to.email,
        subject,
        text: `${body}\n\n--\n${footer}`,
        html: trialEmailHtml(body, footer),
        ...(promo && {
          headers: {
            "List-Unsubscribe": `<${promo.unsubscribe}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      },
      { idempotencyKey: `trial-email/${kind}/${to.id}` }
    );
    failure = result.error?.message ?? null;
  } catch (e) {
    failure = e instanceof Error ? e.message : String(e);
  }
  if (failure === null) return true;

  console.error(`[trial-emails] ${kind}:`, failure);
  // Se libera para que el cron del día siguiente lo intente, si todavía le toca
  await supabaseAdmin.from("trial_emails").delete().eq("user_id", to.id).eq("kind", kind);
  return false;
}

/** e0, al concederse la prueba. Nunca lanza: no debe romper el registro. */
export async function sendTrialWelcome(userId: string, email: string, endsAt: string): Promise<void> {
  try {
    const { data } = await supabaseAdmin.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const name = (data as { full_name: string | null } | null)?.full_name ?? null;
    await sendTrialEmail({ id: userId, email, name, endsAt }, "e0", new Date());
  } catch (e) {
    console.error("[trial-emails] e0:", e);
  }
}

/** Cron diario. Nunca lanza: comparte ruta con los emails programados. */
export async function sendDueTrialEmails(now: Date = new Date()): Promise<Record<TrialEmailKind, number>> {
  const sent: Record<TrialEmailKind, number> = { e0: 0, e3: 0, e5: 0, e7: 0, e8: 0 };
  try {
    const { data: grantRows, error } = await supabaseAdmin
      .from("trial_grants")
      .select("user_id, granted_at, ends_at")
      .eq("source", "signup")
      .gte("ends_at", new Date(now.getTime() - 2 * DAY).toISOString());
    if (error) throw new Error(error.message);

    const due = ((grantRows ?? []) as { user_id: string | null; granted_at: string; ends_at: string }[]).flatMap((g) => {
      const kind = dueTrialEmail(g.granted_at, g.ends_at, now);
      return g.user_id && kind ? [{ userId: g.user_id, endsAt: g.ends_at, kind }] : [];
    });
    if (due.length === 0) return sent;

    const ids = due.map((d) => d.userId);
    const [profiles, subscriptions] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, email, full_name, is_suspected_bot").in("id", ids),
      supabaseAdmin.from("subscriptions").select("user_id, processor_subscription_id").in("user_id", ids),
    ]);
    if (profiles.error) throw new Error(profiles.error.message);
    if (subscriptions.error) throw new Error(subscriptions.error.message);

    const emails = ((profiles.data ?? []) as { email: string | null }[]).flatMap((p) => (p.email ? [p.email.toLowerCase()] : []));
    const optOuts = await supabaseAdmin.from("email_unsubscribes").select("email").in("email", emails);
    if (optOuts.error) throw new Error(optOuts.error.message); // sin la lista de bajas no se envía nada
    const unsubscribed = new Set(((optOuts.data ?? []) as { email: string }[]).map((u) => u.email));

    // Al pagar, la fila de la prueba pasa a tener el ID de PayPal: ahí se corta la secuencia
    const paid = new Set(
      ((subscriptions.data ?? []) as { user_id: string; processor_subscription_id: string | null }[])
        .filter((s) => !s.processor_subscription_id?.startsWith(TRIAL_ID_PREFIX))
        .map((s) => s.user_id)
    );
    const byId = new Map(
      ((profiles.data ?? []) as { id: string; email: string | null; full_name: string | null; is_suspected_bot: boolean | null }[])
        .map((p) => [p.id, p])
    );

    for (const { userId, endsAt, kind } of due) {
      const profile = byId.get(userId);
      if (!profile?.email || profile.is_suspected_bot || paid.has(userId)) continue;
      if (isPromotional(kind) && unsubscribed.has(profile.email.toLowerCase())) continue;
      try {
        if (await sendTrialEmail({ id: userId, email: profile.email, name: profile.full_name, endsAt }, kind, now)) sent[kind] += 1;
      } catch (e) {
        console.error(`[trial-emails] ${kind}:`, e); // uno que falla no frena a los demás
      }
    }
  } catch (e) {
    console.error("[trial-emails] cron:", e);
  }
  return sent;
}
