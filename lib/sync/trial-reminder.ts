import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUnsubscribedSet, unsubscribeUrl } from "@/lib/email/unsubscribe";
import { FREE_IMPORT_LIMIT } from "@/lib/plans/import-limits";
import { FROM_EMAIL, resend } from "@/lib/resend/client";
import { APP_URL, postalAddress, wrapEmail } from "@/lib/resend/send-broadcast";
import { SYNC_ACCOUNT_LIMITS, SYNC_TRIAL_DAYS, SYNC_TRIAL_REMINDER_DAYS } from "@/lib/sync/rules";
import { getSyncSummary } from "@/lib/sync/status";

const DAY = 86_400_000;

/** Pruebas que empezaron hace 11 días (día UTC completo): con un cron diario, cada usuario entra una sola vez. */
export function reminderWindow(now: Date): { from: string; to: string } {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = today - (SYNC_TRIAL_DAYS - SYNC_TRIAL_REMINDER_DAYS) * DAY;
  return { from: new Date(from).toISOString(), to: new Date(from + DAY).toISOString() };
}

function reminderBody(trades: number): string {
  return `<p>You've had <strong>${trades} trade${trades === 1 ? "" : "s"}</strong> logged automatically from NinjaTrader.</p>
<p>Your auto-sync trial ends in ${SYNC_TRIAL_REMINDER_DAYS} days. After that, new executions are saved, but they don't become trades until you upgrade. The trades you already have stay in your journal.</p>
<p>Professional keeps auto-sync on for up to ${SYNC_ACCOUNT_LIMITS.pro} accounts.</p>
<p style="margin:28px 0;"><a href="${APP_URL}/dashboard/billing" style="background:#00C17C;color:#001B1F;padding:13px 26px;border-radius:8px;font-weight:700;text-decoration:none;">Keep auto-sync with Professional</a></p>
<p style="color:#666;font-size:13px;">CSV import stays free, up to ${FREE_IMPORT_LIMIT} trades a month.</p>`;
}

/** Día 11 de la prueba de auto-sync. Nunca lanza: comparte cron con los emails programados. */
export async function sendSyncTrialReminders(now: Date = new Date()): Promise<number> {
  let sent = 0;
  try {
    const { from, to } = reminderWindow(now);
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("id, email")
      .gte("sync_trial_started_at", from)
      .lt("sync_trial_started_at", to);
    if (error) throw new Error(error.message);
    const users = data as { id: string; email: string | null }[];
    if (users.length === 0) return 0;

    const address = postalAddress();
    const unsubscribed = await getUnsubscribedSet();
    const subject = `Your NinjaTrader auto-sync trial ends in ${SYNC_TRIAL_REMINDER_DAYS} days`;
    for (const user of users) {
      if (!user.email || unsubscribed.has(user.email.toLowerCase())) continue;
      const { daysLeft, syncedTrades } = await getSyncSummary(user.id);
      if (daysLeft === null || daysLeft <= 0 || syncedTrades === 0) continue; // ya tiene un plan con auto-sync, o no lo usó

      const link = unsubscribeUrl(user.email);
      const result = await resend.emails.send(
        {
          from: FROM_EMAIL,
          to: user.email,
          subject,
          html: wrapEmail(reminderBody(syncedTrades), subject, link, address),
          headers: { "List-Unsubscribe": `<${link}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        },
        { idempotencyKey: `sync-trial-reminder/${user.id}` } // por si Vercel repite el cron
      );
      if (result.error) console.error("[sync-trial] email:", result.error.message);
      else sent += 1;
    }
  } catch (e) {
    console.error("[sync-trial] avisos del día 11:", e);
  }
  return sent;
}
