// Atribución first-touch para la pauta: UTM + click IDs + país.
// La escribe el middleware en la cookie first-party `zt_attr` (90 días) y la leen
// el registro y el callback de auth para guardarla en `profiles`.
import { z } from "zod";

export const ATTRIBUTION_COOKIE = "zt_attr";
export const ATTRIBUTION_MAX_AGE = 90 * 24 * 60 * 60; // segundos

const field = z.string().trim().max(200).optional();

export const attributionSchema = z.object({
  utm_source: field,
  utm_medium: field,
  utm_campaign: field,
  utm_term: field,
  utm_content: field,
  gclid: field,
  fbclid: field,
  landing_path: field,
  country: z.string().trim().length(2).optional(),
  /** Host del sitio que trajo la visita (p. ej. "google.com"); solo el host, sin la URL ni la búsqueda. */
  referrer: z.string().trim().max(100).optional(),
  /** Primer idioma del navegador (Accept-Language), p. ej. "en-US". */
  browser_language: z.string().trim().max(20).optional(),
  captured_at: field,
});

export type Attribution = z.infer<typeof attributionSchema>;

const PARAM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

export function parseAttribution(raw: string | undefined | null): Attribution | null {
  if (!raw) return null;
  try {
    const parsed = attributionSchema.safeParse(JSON.parse(decodeURIComponent(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function serializeAttribution(a: Attribution): string {
  return encodeURIComponent(JSON.stringify(a));
}

/**
 * Decide si hay que escribir la cookie para esta visita.
 * - First-touch: no se pisa una cookie existente…
 * - …salvo que llegue un gclid o fbclid nuevo (nuevo clic pagado).
 * - Si no hay cookie ni parámetros, igual se guarda el país y la página de entrada
 *   (tráfico orgánico/directo), para poder comparar contra la pauta.
 */
export interface VisitContext {
  pathname: string;
  country: string | null;
  /** Header Referer de la petición */
  referer: string | null;
  /** Header Accept-Language */
  acceptLanguage: string | null;
  /** Host propio (los referrers internos no cuentan) */
  host: string;
}

/** Host externo del Referer, sin "www."; null si es interno o inválido. */
export function externalReferrerHost(referer: string | null, host: string): string | null {
  if (!referer) return null;
  try {
    const refHost = new URL(referer).hostname.toLowerCase().replace(/^www\./, "");
    const ownHost = host.toLowerCase().split(":")[0].replace(/^www\./, "");
    if (!refHost || refHost === ownHost) return null;
    return refHost.slice(0, 100);
  } catch {
    return null;
  }
}

/** Primer idioma de Accept-Language ("en-US,en;q=0.9" → "en-US"). */
export function primaryLanguage(acceptLanguage: string | null): string | null {
  const first = acceptLanguage?.split(",")[0]?.split(";")[0]?.trim();
  return first && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(first) ? first.slice(0, 20) : null;
}

export function nextAttribution(
  existing: Attribution | null,
  params: URLSearchParams,
  visit: VisitContext
): Attribution | null {
  const { pathname, country } = visit;
  const referrer = externalReferrerHost(visit.referer, visit.host);
  const browserLanguage = primaryLanguage(visit.acceptLanguage);
  const incoming: Attribution = {};
  for (const k of PARAM_KEYS) {
    const v = params.get(k);
    if (v) incoming[k] = v.slice(0, 200);
  }
  const hasParams = Object.keys(incoming).length > 0;
  const newClick =
    (incoming.gclid && incoming.gclid !== existing?.gclid) || (incoming.fbclid && incoming.fbclid !== existing?.fbclid);

  if (existing && !newClick) {
    // Completar país e idioma si faltaban, sin tocar lo demás (el referrer es first-touch)
    const patch: Attribution = {};
    if (!existing.country && country && /^[A-Z]{2}$/.test(country)) patch.country = country;
    if (!existing.browser_language && browserLanguage) patch.browser_language = browserLanguage;
    return Object.keys(patch).length > 0 ? { ...existing, ...patch } : null;
  }
  if (!existing && !hasParams && !country && !referrer) return null;

  return {
    ...incoming,
    landing_path: pathname.slice(0, 200),
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    referrer: referrer ?? undefined,
    browser_language: browserLanguage ?? undefined,
    captured_at: new Date().toISOString(),
  };
}
