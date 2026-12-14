import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTION_COOKIE, parseAttribution } from "@/lib/analytics/attribution";
import { trackSignupCompletion } from "@/lib/analytics/save-signup-attribution";
import { defaultDestination, emailLinkSchema, safeNextPath } from "@/lib/auth/email-link";

/**
 * Enlaces de email de Supabase con token_hash (plantillas en supabase/templates/).
 * Funciona en cualquier navegador: no depende del code verifier de PKCE.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const baseUrl = forwardedHost ? `${forwardedProto}://${forwardedHost}` : origin;

  const parsed = emailLinkSchema.safeParse({
    token_hash: searchParams.get("token_hash") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    next: searchParams.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.redirect(`${baseUrl}/login?error=invalid_link`);
  }

  const { token_hash, type, next } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });

  if (error) {
    console.error("[auth/confirm] verifyOtp error:", error.message, "| type:", type);
    return NextResponse.redirect(`${baseUrl}/login?error=link_expired`);
  }

  let target = `${baseUrl}${safeNextPath(next, defaultDestination(type))}`;

  if ((type === "signup" || type === "email") && data.user) {
    try {
      const method = await trackSignupCompletion(
        data.user,
        parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value)
      );
      if (method) {
        const url = new URL(target);
        url.searchParams.set("signup", method);
        target = url.toString();
      }
    } catch (e) {
      console.error("[auth/confirm] signup tracking failed:", e);
    }
  }

  return NextResponse.redirect(target);
}
