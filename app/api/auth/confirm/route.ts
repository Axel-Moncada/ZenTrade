import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTION_COOKIE, parseAttribution } from "@/lib/analytics/attribution";
import { trackSignupCompletion } from "@/lib/analytics/save-signup-attribution";
import { applySignupBenefits } from "@/lib/affiliates/signup";
import { REF_COOKIE } from "@/lib/affiliates/rules";
import { defaultDestination, emailLinkSchema, safeNextPath } from "@/lib/auth/email-link";

function baseUrlOf(request: NextRequest): string {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  return forwardedHost ? `${forwardedProto}://${forwardedHost}` : origin;
}

/**
 * GET: enlaces de email ya enviados (plantillas viejas apuntaban aquí).
 * NO canjea el token: los escáneres de correo hacen GET y lo quemaban (T2.1).
 * Redirige a la página con el botón de confirmación.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const target = new URL("/auth/confirm", baseUrlOf(request));
  for (const key of ["token_hash", "type", "next"] as const) {
    const value = searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  return NextResponse.redirect(target, 303);
}

/**
 * POST: lo envía el botón de /auth/confirm. Aquí sí se canjea el token (verifyOtp con
 * token_hash, sin depender del code verifier de PKCE) y se abre la sesión.
 */
export async function POST(request: NextRequest) {
  const baseUrl = baseUrlOf(request);

  // Solo formularios de nuestro propio sitio (evita que otro sitio inicie sesión por el usuario)
  const originHeader = request.headers.get("origin");
  if (originHeader && new URL(originHeader).host !== new URL(baseUrl).host) {
    return NextResponse.redirect(`${baseUrl}/login?error=invalid_link`, 303);
  }

  const form = await request.formData();
  const field = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v.length > 0 ? v : undefined;
  };
  const parsed = emailLinkSchema.safeParse({
    token_hash: field("token_hash"),
    type: field("type"),
    next: field("next"),
  });
  if (!parsed.success) {
    return NextResponse.redirect(`${baseUrl}/login?error=invalid_link`, 303);
  }

  const { token_hash, type, next } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });

  if (error) {
    console.error("[auth/confirm] verifyOtp error:", error.message, "| type:", type);
    return NextResponse.redirect(`${baseUrl}/login?error=link_expired`, 303);
  }

  let target = `${baseUrl}${safeNextPath(next, defaultDestination(type))}`;

  if ((type === "signup" || type === "email") && data.user) {
    let isNewSignup = false;
    try {
      const method = await trackSignupCompletion(
        data.user,
        parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value)
      );
      isNewSignup = method !== null;
      if (method) {
        const url = new URL(target);
        url.searchParams.set("signup", method);
        target = url.toString();
      }
    } catch (e) {
      console.error("[auth/confirm] signup tracking failed:", e);
    }
    // Referido (?ref=) y prueba de ZenMode: 7 días, o 30 si viene de un afiliado (una vez por email)
    try {
      await applySignupBenefits(data.user, { refCookie: request.cookies.get(REF_COOKIE)?.value, isNewSignup });
    } catch (e) {
      console.error("[auth/confirm] trial grant failed:", e);
    }
  }

  return NextResponse.redirect(target, 303);
}
