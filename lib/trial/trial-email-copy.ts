import { FREE_IMPORT_LIMIT } from "@/lib/plans/import-limits";
import { PAYPAL_PRICES_USD } from "@/lib/paypal/prices";

/** T10.1: textos y calendario de los correos de la prueba. Módulo puro, sin envíos ni base de datos. */

const DAY = 86_400_000;
const APP_URL = "https://www.zen-trader.com";
/** Los usuarios son de EE.UU.: fechas y "today" en hora del Este */
const TIME_ZONE = "America/New_York";

export type TrialEmailKind = "e0" | "e3" | "e5" | "e7" | "e8";

/** Promocionales: exigen dirección postal y baja (CAN-SPAM). e0 y e3 son del servicio que pidió el usuario. */
export const isPromotional = (kind: TrialEmailKind): boolean => kind === "e5" || kind === "e7" || kind === "e8";

/**
 * Correo que toca hoy. Se cuenta desde el final (menos e0 y e3), así sirve también para los 30 días
 * de los referidos. Con un cron diario cada ventana incluye al menos una ejecución. Las 6 h de margen
 * evitan que e7 llegue minutos antes del final y que e5 diga "2 days" cuando queda uno.
 */
export function dueTrialEmail(grantedAt: string, endsAt: string, now: Date): TrialEmailKind | null {
  const left = (new Date(endsAt).getTime() - now.getTime()) / DAY;
  const age = (now.getTime() - new Date(grantedAt).getTime()) / DAY;
  if (left <= 0) return left > -2 ? "e8" : null;
  if (left <= 1.25) return "e7";
  if (left <= 2.25) return "e5";
  if (age >= 3 && age < 5) return "e3";
  return age < 1 ? "e0" : null;
}

/** El nombre lo escribe el usuario: solo se usa si parece un nombre. */
export function firstName(fullName: string | null): string {
  const first = fullName?.trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}'’-]{2,30}$/u.test(first) ? first : "there";
}

export interface TrialEmailData {
  name: string | null;
  endsAt: string;
  trades: number;
  now: Date;
}

const shortDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TIME_ZONE });
const usd = (price: string) => `$${Number(price)}`;

export function trialEmailCopy(kind: TrialEmailKind, data: TrialEmailData): { subject: string; body: string } {
  const end = new Date(data.endsAt);
  const endDate = shortDate(end);
  const daysLeft = Math.max(1, Math.ceil((end.getTime() - data.now.getTime()) / DAY));
  const days = `${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  const importUrl = `${APP_URL}/dashboard/trades/import`;
  const billingUrl = `${APP_URL}/dashboard/billing`;
  const zenmode = `${usd(PAYPAL_PRICES_USD.zenmode.monthly)}/month`;
  const pro = `${usd(PAYPAL_PRICES_USD.pro.monthly)}/month`;

  const write = (subject: string, ...paragraphs: string[]) => ({
    subject,
    body: [`Hi ${firstName(data.name)},`, ...paragraphs, "Axel"].join("\n\n"),
  });

  switch (kind) {
    case "e0":
      return write(
        `Your ${days} of ZenMode start now`,
        `I'm Axel, I built ZenTrade. Your account has ZenMode until ${endDate}, no card needed.`,
        `One thing to do today: get your last trades in. Import a CSV from your platform (${importUrl}) or add your last 5 trades by hand. ZenTrade can't show you anything until there's data in it.`,
        "If you're working on an evaluation right now, reply with the firm and the account size. I'll help you set up the drawdown and consistency rules for that account."
      );
    case "e3":
      return data.trades === 0
        ? write(
            "Your journal is still empty",
            `You have ${days} of ZenMode left and no trades in your journal yet, so there's nothing for it to analyze.`,
            `Start with a CSV: export your trades from your platform and import the file here: ${importUrl}. It usually takes a couple of minutes.`,
            "Stuck on the export? Reply and tell me which platform you use. I'll send you the steps."
          )
        : write(
            "What your first trades show",
            "You've logged trades, good. Two things worth a look before your ZenMode days run out:",
            `1. Your calendar: which days you made money and which days you gave it back. ${APP_URL}/dashboard/calendar`,
            `2. ZenCoach: open it from the bottom corner of your dashboard and ask "what pattern do you see in my losing trades?" ${APP_URL}/dashboard`
          );
    case "e5":
      return write(
        "2 days left of ZenMode",
        `Your ZenMode access ends on ${endDate}. After that your account moves to Free. Your trades and data stay; nothing is deleted.`,
        `What changes on Free: no Live Copilot, no revenge-trading detection, no ZenCoach, no AI weekly report, and CSV import is capped at ${FREE_IMPORT_LIMIT} trades a month.`,
        `To keep them: ZenMode is ${zenmode} (${billingUrl}). If you only need unlimited CSV import and the weekly report, Professional is ${pro}. You can cancel anytime and keep access through the period you paid for.`
      );
    case "e7": {
      // El cron corre en la mañana del Este: la prueba puede vencer hoy o mañana
      const when = shortDate(data.now) === endDate ? "today" : "tomorrow";
      return write(
        `ZenMode ends ${when}`,
        `Your ZenMode trial ends ${when}. After that your account is on Free, with all your data still there.`,
        `Keep ZenMode (${zenmode}): ${billingUrl}`
      );
    }
    case "e8":
      return write(
        "Quick question about your ZenTrade trial",
        "Your trial ended and your account is on Free now. Your data is safe.",
        "One question, and a one-line answer helps a lot: what stopped you from upgrading? Price, a missing feature, or you didn't get to use it?",
        "Just hit reply."
      );
  }
}

const REASON = "You're receiving this because you started a ZenMode trial at zen-trader.com.";

/** Pie en texto plano. Los promocionales reciben dirección y enlace de baja. */
export function trialEmailFooter(promo: { address: string; unsubscribe: string } | null): string {
  return promo ? [`ZenTrade | ${promo.address}`, REASON, `Unsubscribe: ${promo.unsubscribe}`].join("\n") : REASON;
}

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** HTML mínimo para que parezca un correo personal: párrafos y enlaces, sin plantilla. */
export function trialEmailHtml(body: string, footer: string): string {
  const block = (text: string, style: string) => {
    const html = escapeHtml(text)
      .replace(/https:\/\/[^\s)]+[^\s).,]/g, (url) => `<a href="${url}">${url.includes("/unsubscribe?") ? "unsubscribe here" : url}</a>`)
      .replace(/\n/g, "<br>");
    return `<p style="${style}">${html}</p>`;
  };
  return [
    `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:600px;">`,
    ...body.split("\n\n").map((p) => block(p, "margin:0 0 16px;")),
    block(footer, "margin:32px 0 0;font-size:12px;color:#666666;"),
    "</div>",
  ].join("\n");
}
