import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { SUPPORT_SYSTEM_PROMPT } from "@/lib/support/agent-prompt";
import { wrapSupportReply } from "@/lib/support/reply-email";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
});

// n8n llama este endpoint con un Bearer token interno
const INTERNAL_SECRET = process.env.SUPPORT_AGENT_SECRET ?? "";

const RequestSchema = z.object({
  from: z.string().email(),
  subject: z.string().max(300),
  body: z.string().max(4000),
  /** Historial de emails previos en este hilo (opcional) */
  threadHistory: z.string().max(2000).optional(),
});

export interface SupportAgentResponse {
  shouldAutoReply: boolean;
  confidence: number; // 0–1
  category: SupportCategory;
  reply: string;
  draft: string; // siempre hay draft, aunque se auto-responda
  escalationReason?: string;
}

type SupportCategory =
  | "billing"
  | "technical"
  | "feature_request"
  | "account"
  | "how_to"
  | "bug_report"
  | "other";

/**
 * POST /api/agents/support
 *
 * Llamado por n8n cuando llega un email a support@zen-trader.com.
 * Requiere header Authorization: Bearer {SUPPORT_AGENT_SECRET}
 *
 * Retorna SupportAgentResponse.
 */
export async function POST(request: Request) {
  // Auth — solo n8n puede llamar esto
  const auth = request.headers.get("authorization");
  if (!INTERNAL_SECRET || auth !== `Bearer ${INTERNAL_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parámetros inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { from, subject, body: emailBody, threadHistory } = parsed.data;

  const userContent = `SUPPORT EMAIL
From: ${from}
Subject: ${subject}

Body:
${emailBody}
${threadHistory ? `\nPrevious thread:\n${threadHistory}` : ""}`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      system: SUPPORT_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });

    const textContent = response.content.find(b => b.type === "text");
    if (!textContent || textContent.type !== "text") {
      throw new Error("No text content in response");
    }

    // Parse JSON response
    // Extraer JSON — Claude a veces lo envuelve en ```json ... ```
    let rawText = textContent.text.trim();
    const codeBlockMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) rawText = codeBlockMatch[1].trim();

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in response");
    }

    const agentResponse = JSON.parse(jsonMatch[0]) as SupportAgentResponse;

    // Validate minimum shape
    if (typeof agentResponse.shouldAutoReply !== "boolean") {
      throw new Error("Invalid agent response shape");
    }
    // Normalize nulls to empty strings
    agentResponse.reply = agentResponse.reply ?? "";
    agentResponse.draft = agentResponse.draft ?? agentResponse.reply;

    // Convertir reply a HTML con el template de ZenTrade
    agentResponse.reply = wrapSupportReply(agentResponse.reply);

    return NextResponse.json(agentResponse);
  } catch (err) {
    // If parsing fails, always escalate
    const fallback: SupportAgentResponse = {
      shouldAutoReply: false,
      confidence: 0,
      category: "other",
      reply: "",
      draft: "Hi,\n\nThanks for reaching out. We got your message and will reply as soon as we can.\n\nThe ZenTrade team",
      escalationReason: `Error interno del agente: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
    return NextResponse.json(fallback, { status: 200 }); // 200 para que n8n pueda procesar
  }
}
