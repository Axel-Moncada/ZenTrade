import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ATTRIBUTION_COOKIE, parseAttribution } from "@/lib/analytics/attribution";
import { REF_COOKIE, parseRefSlug } from "@/lib/affiliates/rules";
import { CAPTCHA_ERROR_MESSAGE, captchaTokenField, isCaptchaError } from "@/lib/auth/captcha";

const registerSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  // Producto solo en inglés: se acepta por compatibilidad y se ignora
  locale: z.string().optional(),
  captchaToken: captchaTokenField,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const validation = registerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      );
    }

    const { email, password, captchaToken } = validation.data;
    // Respaldo de la atribución por si el email se confirma en otro dispositivo (sin la cookie)
    const cookieHeader = request.headers.get("cookie") ?? "";
    const rawAttr = cookieHeader
      .split("; ")
      .find((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`))
      ?.slice(ATTRIBUTION_COOKIE.length + 1);
    const attribution = parseAttribution(rawAttr);
    const ref = parseRefSlug(
      cookieHeader.split("; ").find((c) => c.startsWith(`${REF_COOKIE}=`))?.slice(REF_COOKIE.length + 1)
    );
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/auth/callback`,
        captchaToken,
        data: {
          signup_locale: "en",
          ...(attribution ? { attribution } : {}),
          ...(ref ? { ref } : {}),
        },
      },
    });

    if (error) {
      return NextResponse.json(
        { error: isCaptchaError(error.message) ? CAPTCHA_ERROR_MESSAGE : error.message, captcha: isCaptchaError(error.message) },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        user: data.user,
        message: "Check your email to confirm your account"
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Server error. Please try again." },
      { status: 500 }
    );
  }
}
