import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createAccountSchema } from "@/lib/validations/account.schema";
import { createTradeSchema } from "@/lib/validations/trade.schema";
import { SUPPORT_SYSTEM_PROMPT } from "@/lib/support/agent-prompt";
import { wrapSupportReply } from "@/lib/support/reply-email";

/** Rutas internas (admin y agentes de marketing): Axel sí las lee en español. */
const INTERNAL = /[\\/]api[\\/](admin|agents|dev|cron)[\\/]/;

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? routeFiles(join(dir, e.name)) : e.name === "route.ts" ? [join(dir, e.name)] : []
  );
}

const SPANISH = /[áéíóúñ¿¡]|\b(requeridos?|autenticado|eliminado|correctamente|exitosamente|debe|para|cuenta)\b/i;

describe("Solo inglés para el cliente", () => {
  it("las rutas de la API no devuelven mensajes en español", () => {
    const offenders = routeFiles("app/api")
      .filter((f) => !INTERNAL.test(join("/", f)) && !f.includes("webhooks"))
      .flatMap((f) =>
        [...readFileSync(f, "utf8").matchAll(/\b(?:error|message):\s*(["'`])(.*?)\1/g)]
          .filter((m) => SPANISH.test(m[2]))
          .map((m) => `${f}: ${m[2]}`)
      );
    expect(offenders).toEqual([]);
  });

  it("los errores de validación salen en inglés", () => {
    const issues = [
      createAccountSchema.safeParse({ platform: "x".repeat(101), start_date: "nope" }),
      createTradeSchema.safeParse({ trade_date: "nope", side: "x", notes: "x".repeat(2001) }),
    ].flatMap((r) => (r.success ? [] : r.error.issues.map((i) => i.message)));
    expect(issues.length).toBeGreaterThan(4);
    expect(issues.filter((m) => SPANISH.test(m))).toEqual([]);
  });

  it("el agente de soporte responde en inglés y sin datos viejos", () => {
    expect(SUPPORT_SYSTEM_PROMPT).toContain("American English");
    expect(SUPPORT_SYSTEM_PROMPT).not.toMatch(/Wompi|COP\b|money-back/i);
    const html = wrapSupportReply("**Hi**\n<script>x</script>");
    expect(html).toContain('lang="en"');
    expect(html).toContain("<strong>Hi</strong>");
    expect(html).not.toContain("<script>");
  });
});
