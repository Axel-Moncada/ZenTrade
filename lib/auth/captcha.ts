import { z } from "zod";

/**
 * Token de Cloudflare Turnstile que mandan los formularios de auth (T2.2).
 * No lo verificamos aquí: se pasa a Supabase Auth (`options.captchaToken`), que lo valida
 * con la secret key configurada en Authentication → Attack Protection. Los tokens son de
 * un solo uso, así que verificarlo dos veces haría fallar a Supabase.
 */
export const captchaTokenField = z.string().min(1).max(2048).optional();

/** Mensaje amable cuando Supabase rechaza el captcha (falta, vencido o inválido). */
export const CAPTCHA_ERROR_MESSAGE = "We couldn't verify you're human. Refresh the page and try again.";

export function isCaptchaError(message: string | undefined): boolean {
  return Boolean(message && /captcha/i.test(message));
}
