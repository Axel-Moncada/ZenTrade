/**
 * T10.4: los 6 correos de la prueba, para verlos antes de publicarlos.
 *
 *   npm run preview:trial-emails                          genera los HTML en .preview/trial-emails
 *   npm run preview:trial-emails -- --send tu@correo.com  además los manda a ese correo, con [TEST] en el asunto
 *
 * No toca la base de datos. El enlace de baja de las pruebas no da de baja a nadie.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { isPromotional, type TrialEmailKind } from "@/lib/trial/trial-email-copy";
import { renderTrialEmail } from "@/lib/trial/trial-email-html";

const OUT_DIR = path.join(process.cwd(), ".preview", "trial-emails");
const DAY = 86_400_000;
const PROMO = {
  address: "Cra 77A #9A-35, Barrio Capri, Cali 760033, Colombia",
  unsubscribe: "https://www.zen-trader.com/unsubscribed?status=invalid",
};
const EMAILS: { file: string; kind: TrialEmailKind; daysLeft: number; trades: number }[] = [
  { file: "e0", kind: "e0", daysLeft: 7, trades: 0 },
  { file: "e3-sin-trades", kind: "e3", daysLeft: 4, trades: 0 },
  { file: "e3-con-trades", kind: "e3", daysLeft: 4, trades: 5 },
  { file: "e5", kind: "e5", daysLeft: 2, trades: 5 },
  { file: "e7", kind: "e7", daysLeft: 0.1, trades: 5 },
  { file: "e8", kind: "e8", daysLeft: -1, trades: 5 },
];

async function main() {
  const { values } = parseArgs({ options: { send: { type: "string" } } });
  const now = new Date();
  const emails = EMAILS.map((e) => ({
    file: e.file,
    ...renderTrialEmail(
      e.kind,
      { name: "Axel", endsAt: new Date(now.getTime() + e.daysLeft * DAY).toISOString(), trades: e.trades, now },
      isPromotional(e.kind) ? PROMO : null
    ),
  }));

  mkdirSync(OUT_DIR, { recursive: true });
  for (const e of emails) writeFileSync(path.join(OUT_DIR, `${e.file}.html`), e.html);
  console.log(`${emails.length} correos en ${OUT_DIR}`);
  if (!values.send) return;

  process.loadEnvFile(".env.local");
  const { resend } = await import("@/lib/resend/client");
  const { TRIAL_EMAIL_FROM, TRIAL_EMAIL_REPLY_TO } = await import("@/lib/trial/trial-email-copy");
  for (const e of emails) {
    const { data, error } = await resend.emails.send({
      from: TRIAL_EMAIL_FROM,
      replyTo: TRIAL_EMAIL_REPLY_TO,
      to: values.send,
      subject: `[TEST] ${e.subject}`,
      text: e.text,
      html: e.html,
    });
    if (error) throw new Error(`${e.file}: ${error.message}`);
    console.log(`  ${e.file} enviado (${data?.id})`);
    await new Promise((resolve) => setTimeout(resolve, 600)); // límite de Resend: 2 por segundo
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
