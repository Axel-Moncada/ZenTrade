import { z } from "zod";

/**
 * Tipos de enlace de email que verificamos con token_hash (verifyOtp).
 * A diferencia del flujo PKCE (?code=), funcionan aunque el enlace se abra
 * en otro navegador o en la app de correo.
 */
export const emailLinkSchema = z.object({
  token_hash: z.string().min(10).max(512),
  type: z.enum(["signup", "email", "recovery", "email_change", "invite", "magiclink"]),
  next: z.string().optional(),
});

export type EmailLinkType = z.infer<typeof emailLinkSchema>["type"];

/** Solo rutas internas: evita open redirects con ?next=https://otro-sitio */
export function safeNextPath(next: string | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

/** A dónde va cada tipo de enlace después de verificarlo */
export function defaultDestination(type: EmailLinkType): string {
  switch (type) {
    case "recovery":
      return "/reset-password";
    case "email_change":
      return "/dashboard/profile?email_changed=1";
    default:
      return "/dashboard";
  }
}
