const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
const LOGO = "https://rsunvtanukainhbtnmlu.supabase.co/storage/v1/object/public/logo/logo-hori-white.png";
const SITE = "https://www.zen-trader.com";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Email de respuesta de soporte al cliente (en inglés), a partir de texto con **negrilla**. */
export function wrapSupportReply(text: string): string {
  const html = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p style="margin:0 0 14px;color:#0D1F18;font-size:15px;line-height:1.8;${FONT}">${line}</p>`)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#ededed;${FONT}">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#112510;">
    <tr><td align="center" style="padding:32px 24px 28px;">
      <img src="${LOGO}" alt="ZenTrade" width="160" style="display:block;margin:0 auto;height:auto;" />
      <p style="margin:14px 0 0;font-size:11px;font-weight:700;color:#00C17C;letter-spacing:2.5px;text-transform:uppercase;${FONT}">Support</p>
    </td></tr>
  </table>
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ededed;">
    <tr><td align="center" style="padding:32px 24px;">
      <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">
        <tr><td style="background:#FFFFFF;border:1px solid #D1E8DC;border-radius:14px;padding:36px 40px;">
${html}
        </td></tr>
        <tr><td align="center" style="padding:28px 0 8px;">
          <a href="${SITE}" style="display:inline-block;background-color:#00C17C;color:#001B1F;font-size:14px;font-weight:700;text-decoration:none;padding:13px 32px;border-radius:10px;${FONT}">Open ZenTrade</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#112510;">
    <tr><td align="center" style="padding:28px 24px 32px;">
      <p style="margin:0 0 6px;font-size:14px;color:rgba(242,243,244,0.55);${FONT}">ZenTrade · Trading journal for futures traders</p>
      <a href="${SITE}" style="color:#00C17C;text-decoration:none;font-size:13px;${FONT}">zen-trader.com</a>
      <p style="margin:14px 0 0;font-size:12px;color:rgba(242,243,244,0.45);${FONT}">Reply to this email if you have more questions.</p>
    </td></tr>
  </table>
</body>
</html>`;
}
