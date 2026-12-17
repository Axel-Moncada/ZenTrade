import { trialEmailCopy, trialEmailFooter, type TrialEmailData, type TrialEmailKind } from "@/lib/trial/trial-email-copy";

/**
 * T10.4: diseño de los correos de la prueba, tomado de supabase/templates/confirmation.html.
 * Colores en hex sólido y `bgcolor`: Outlook ignora rgba() y parte del CSS de fondo.
 */

const LOGO_URL = "https://www.zen-trader.com/assets/logo-hori-white.png";
const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
const C = {
  page: "#000F12",
  card: "#002E21",
  border: "#00573F",
  chip: "#003D2A",
  green: "#00C17C",
  onGreen: "#001B1F",
  title: "#F2F3F4",
  text: "#C9D3D0",
  footer: "#93A5A1",
};

export interface PromoFooter {
  address: string;
  unsubscribe: string;
}

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Escapa el texto y convierte las URL en enlaces, mostradas sin "https://www." */
function rich(text: string): string {
  return escapeHtml(text).replace(
    /https:\/\/[^\s)]+[^\s).,]/g,
    (url) => `<a href="${url}" style="color:${C.green};text-decoration:underline;">${url.replace("https://www.", "")}</a>`
  );
}

function button(label: string, url: string): string {
  const width = 248;
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:12px auto 32px;">
  <tr><td align="center">
    <!--[if mso]>
    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:52px;v-text-anchor:middle;width:${width}px;" arcsize="19%" stroke="f" fillcolor="${C.green}">
      <w:anchorlock/><center style="color:${C.onGreen};font-family:Arial,sans-serif;font-size:14px;font-weight:bold;">${label.toUpperCase()}</center>
    </v:roundrect>
    <![endif]-->
    <!--[if !mso]><!-->
    <a href="${url}" style="display:inline-block;min-width:${width - 80}px;padding:17px 40px;border-radius:10px;background-color:${C.green};${FONT}font-size:14px;line-height:18px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;text-align:center;text-decoration:none;color:${C.onGreen};">${label} &rarr;</a>
    <!--<![endif]-->
  </td></tr>
</table>`;
}

/** El final del asunto va en verde, como en el titular de "Confirm your account". */
function headline(subject: string, highlight: string): string {
  const start = subject.endsWith(highlight) ? subject.length - highlight.length : subject.length;
  const light = subject.slice(0, start).trim();
  const bold = subject.slice(start);
  return `${light ? `<span style="display:block;font-weight:300;">${escapeHtml(light)}</span> ` : ""}<span style="display:block;font-weight:700;color:${C.green};">${escapeHtml(bold)}</span>`;
}

export function renderTrialEmail(
  kind: TrialEmailKind,
  data: TrialEmailData,
  promo: PromoFooter | null
): { subject: string; text: string; html: string } {
  const { subject, body, highlight, cta } = trialEmailCopy(kind, data);
  const footer = trialEmailFooter(promo);
  const paragraphs = body.split("\n\n");
  const signature = paragraphs.pop() ?? "";

  const p = (html: string) =>
    `<p style="margin:0 0 20px;${FONT}font-size:16px;line-height:27px;font-weight:400;color:${C.text};">${html}</p>`;
  const footerHtml = footer
    .split("\n")
    .map((line) =>
      promo && line.startsWith("Unsubscribe:")
        ? `<a href="${escapeHtml(promo.unsubscribe)}" style="color:${C.title};text-decoration:underline;">Unsubscribe</a>`
        : escapeHtml(line)
    )
    .join("<br>");

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${escapeHtml(subject)}</title>
  <style>
    :root { color-scheme: dark; supported-color-schemes: dark; }
    @media only screen and (max-width: 600px) {
      .card-pad { padding: 36px 24px 32px !important; }
      .headline { font-size: 28px !important; line-height: 36px !important; }
      .logo-img { width: 200px !important; }
    }
  </style>
</head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background-color:${C.page};">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(paragraphs[1] ?? "")}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${C.page}" style="background-color:${C.page};">
    <tr><td align="center" style="padding:40px 16px 48px;">
      <!--[if mso]><table role="presentation" width="580" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;">
        <tr><td align="center" style="padding:0 0 32px;">
          <a href="https://www.zen-trader.com" style="text-decoration:none;"><img class="logo-img" src="${LOGO_URL}" alt="ZenTrade" width="240" style="display:block;width:240px;height:auto;border:0;color:${C.title};${FONT}font-size:24px;font-weight:700;"></a>
        </td></tr>
        <tr><td bgcolor="${C.card}" style="background-color:${C.card};border:1px solid ${C.border};border-top:3px solid ${C.green};border-radius:18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr><td class="card-pad" style="padding:44px 48px 36px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 26px;">
                <tr><td bgcolor="${C.chip}" style="background-color:${C.chip};border:1px solid ${C.border};border-radius:20px;padding:7px 16px;${FONT}font-size:11px;line-height:14px;font-weight:700;letter-spacing:1.8px;color:${C.green};">ZENMODE TRIAL</td></tr>
              </table>
              <h1 class="headline" style="margin:0 0 32px;${FONT}font-size:34px;line-height:43px;letter-spacing:-0.8px;font-weight:300;text-align:center;color:${C.title};">${headline(subject, highlight)}</h1>
              ${paragraphs.map((text) => p(rich(text))).join("\n              ")}
              ${cta ? button(cta.label, cta.url) : ""}
              <p style="margin:0;${FONT}font-size:16px;line-height:27px;font-weight:700;color:${C.title};">${escapeHtml(signature)}</p>
            </td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:28px 16px 0;${FONT}font-size:12px;line-height:20px;color:${C.footer};">${footerHtml}</td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text: `${body}\n\n--\n${footer}`, html };
}
