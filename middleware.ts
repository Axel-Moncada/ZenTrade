import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE,
  nextAttribution,
  parseAttribution,
  serializeAttribution,
} from "@/lib/analytics/attribution";
import { REF_COOKIE, REF_MAX_AGE, REF_PARAM, parseRefSlug } from "@/lib/affiliates/rules";

export async function middleware(request: NextRequest) {
  // API del Add-On: se autentica con su propio token, sin sesión ni cookies
  if (["/api/sync/executions", "/api/sync/ping"].includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: Parameters<typeof supabaseResponse.cookies.set>[2];
          }>
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Si no hay usuario y está intentando acceder a rutas protegidas
  if (!user && request.nextUrl.pathname.startsWith("/dashboard")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Si hay usuario y está en login/register, redirigir a dashboard
  if (user && (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/register")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Link de afiliado (?ref=slug): último clic gana. Solo se guarda si el afiliado existe y está activo,
  // porque otros sitios agregan su propio ?ref= (p. ej. Product Hunt) y borrarían el del creador.
  const refSlug = parseRefSlug(request.nextUrl.searchParams.get(REF_PARAM));
  if (refSlug && request.method === "GET" && !request.nextUrl.pathname.startsWith("/api")) {
    const { data, error } = await supabase.rpc("get_active_affiliate", { p_slug: refSlug });
    if (error) console.error("[middleware] get_active_affiliate:", error.message);
    if (Array.isArray(data) && data.length > 0) {
      supabaseResponse.cookies.set(REF_COOKIE, refSlug, {
        path: "/",
        maxAge: REF_MAX_AGE,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        httpOnly: false, // el aviso "Invited by" la lee para no llamar a la API en cada visita
      });
    }
  }

  // Atribución de la pauta (UTM, gclid, fbclid, país, referrer, idioma) en cookie first-party
  const { pathname, searchParams } = request.nextUrl;
  if (request.method === "GET" && !pathname.startsWith("/api") && !pathname.startsWith("/dashboard")) {
    const attribution = nextAttribution(
      parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value),
      searchParams,
      {
        pathname,
        country: request.headers.get("x-vercel-ip-country"),
        referer: request.headers.get("referer"),
        acceptLanguage: request.headers.get("accept-language"),
        host: request.headers.get("host") ?? request.nextUrl.host,
      }
    );
    if (attribution) {
      supabaseResponse.cookies.set(ATTRIBUTION_COOKIE, serializeAttribution(attribution), {
        path: "/",
        maxAge: ATTRIBUTION_MAX_AGE,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
      });
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
