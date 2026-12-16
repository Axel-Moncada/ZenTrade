import { NextRequest, NextResponse } from "next/server";
import { resend, FROM_EMAIL } from "@/lib/resend/client";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { SUPPORT_SYSTEM_PROMPT } from "@/lib/support/agent-prompt";
import { wrapSupportReply } from "@/lib/support/reply-email";

// ─── Config ───────────────────────────────────────────────────────────────────

const WEBHOOK_SECRET = process.env.RESEND_INBOUND_SECRET ?? "";
const ADMIN_EMAIL    = process.env.SUPPORT_ADMIN_EMAIL ?? "support@zen-trader.com";
const SUPPORT_EMAIL  = "support@zen-trader.com";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? "" });

// ─── Resend Inbound payload schema ───────────────────────────────────────────

const ResendInboundSchema = z.object({
  from:    z.string(),
  to:      z.union([z.string(), z.array(z.string())]),
  subject: z.string().default("(no subject)"),
  text:    z.string().optional().default(""),
  html:    z.string().optional().default(""),
  headers: z.record(z.string()).optional(),
});

// ─── Support agent types ──────────────────────────────────────────────────────

type SupportCategory =
  | "billing" | "technical" | "feature_request"
  | "account" | "how_to" | "bug_report" | "other";

interface AgentResult {
  shouldAutoReply:   boolean;
  confidence:        number;
  category:          SupportCategory;
  reply:             string;
  draft:             string;
  escalationReason?: string;
}

// ─── AI processing ────────────────────────────────────────────────────────────

async function runSupportAgent(
  from: string,
  subject: string,
  body: string
): Promise<AgentResult> {
  const userContent = `SUPPORT EMAIL\nFrom: ${from}\nSubject: ${subject}\n\nBody:\n${body || "(empty)"}`;

  const response = await anthropic.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 1024,
    system: SUPPORT_SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new Error("No text in response");

  let raw = textBlock.text.trim();
  const codeBlock = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) raw = codeBlock[1].trim();
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("No JSON in response");

  const result = JSON.parse(jsonMatch[0]) as AgentResult;
  result.reply = result.reply ?? "";
  result.draft = result.draft ?? result.reply;
  return result;
}

// Email de escalación para el admin
function buildEscalationEmail(
  from: string,
  subject: string,
  body: string,
  result: AgentResult
): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#7c2d12;padding:24px;">
    <tr><td align="center">
      <p style="margin:0;color:#fff;font-size:16px;font-weight:700;">⚠️ Soporte — Escalación requerida</p>
    </td></tr>
  </table>
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;margin:24px auto;">
    <tr><td style="background:#fff;border-radius:12px;padding:32px;border:1px solid #e5e7eb;">
      <p style="margin:0 0 8px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">De</p>
      <p style="margin:0 0 20px;font-size:15px;color:#111;">${from}</p>
      <p style="margin:0 0 8px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Asunto</p>
      <p style="margin:0 0 20px;font-size:15px;color:#111;">${subject}</p>
      <p style="margin:0 0 8px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Mensaje</p>
      <p style="margin:0 0 20px;font-size:15px;color:#111;white-space:pre-wrap;">${body || "(sin cuerpo)"}</p>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;" />
      <p style="margin:0 0 8px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Motivo de escalación</p>
      <p style="margin:0 0 20px;font-size:14px;color:#dc2626;">${result.escalationReason ?? "Sin especificar"}</p>
      <p style="margin:0 0 8px;font-size:13px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Borrador sugerido por IA</p>
      <p style="margin:0;font-size:14px;color:#374151;background:#f9fafb;padding:16px;border-radius:8px;white-space:pre-wrap;">${result.draft}</p>
    </td></tr>
  </table>
</body></html>`;
}

// ─── Webhook handler ──────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  // Verificar secret — se configura como query param en la URL del webhook en Resend
  // Ej: https://zen-trader.com/api/webhooks/resend-inbound?secret=TU_SECRET
  const secret = request.nextUrl.searchParams.get("secret");
  if (!WEBHOOK_SECRET || secret !== WEBHOOK_SECRET) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const parsed = ResendInboundSchema.safeParse(rawBody);
  if (!parsed.success) {
    console.error("[Support] Payload inválido:", parsed.error.flatten());
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const { from, subject, text, html } = parsed.data;
  // Preferir texto plano; si no hay, hacer strip del HTML
  const body = text?.trim() || html?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "";

  console.log(`[Support] Email recibido de ${from} — "${subject}"`);

  // Ejecutar agente IA
  let result: AgentResult;
  try {
    result = await runSupportAgent(from, subject, body);
  } catch (err) {
    console.error("[Support] Error en agente IA:", err);
    // Escalación de emergencia — notificar al admin
    await resend.emails.send({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `[SOPORTE] Error IA — respuesta manual requerida: ${subject}`,
      html: buildEscalationEmail(from, subject, body, {
        shouldAutoReply: false,
        confidence: 0,
        category: "other",
        reply: "",
        draft: "",
        escalationReason: `Error interno del agente: ${err instanceof Error ? err.message : "Unknown error"}`,
      }),
    });
    return NextResponse.json({ ok: true, action: "escalated_error" });
  }

  console.log(
    `[Support] Agente respondió — autoReply:${result.shouldAutoReply} confidence:${result.confidence} category:${result.category}`
  );

  if (result.shouldAutoReply && result.confidence >= 0.75) {
    // ── Auto-respuesta al usuario ────────────────────────────────────────────
    const { error } = await resend.emails.send({
      from: `ZenTrade Support <${SUPPORT_EMAIL}>`,
      to: from,
      replyTo: SUPPORT_EMAIL,
      subject: `Re: ${subject}`,
      html: wrapSupportReply(result.reply),
    });

    if (error) {
      console.error("[Support] Error enviando auto-respuesta:", error);
    } else {
      console.log(`[Support] Auto-respuesta enviada a ${from}`);
    }

    return NextResponse.json({ ok: true, action: "auto_replied", category: result.category });
  } else {
    // ── Escalación al admin con draft de la IA ───────────────────────────────
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      replyTo: from,                   // Reply va directo al usuario
      subject: `[Soporte] ${subject}`,
      html: buildEscalationEmail(from, subject, body, result),
    });

    if (error) {
      console.error("[Support] Error enviando escalación:", error);
    } else {
      console.log(`[Support] Escalación enviada al admin — motivo: ${result.escalationReason}`);
    }

    return NextResponse.json({ ok: true, action: "escalated", reason: result.escalationReason });
  }
}
