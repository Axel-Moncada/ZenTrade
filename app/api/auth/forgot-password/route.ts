import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { CAPTCHA_ERROR_MESSAGE, captchaTokenField, isCaptchaError } from "@/lib/auth/captcha";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  captchaToken: captchaTokenField,
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.zen-trader.com";
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/reset-password`,
    captchaToken: parsed.data.captchaToken,
  });

  if (error) {
    if (isCaptchaError(error.message)) {
      return NextResponse.json({ error: CAPTCHA_ERROR_MESSAGE, captcha: true }, { status: 400 });
    }
    // Rate limit de Supabase: se lo decimos al usuario. Otros errores no se exponen
    // para no revelar si el email existe.
    if (error.status === 429) {
      return NextResponse.json(
        { error: "Too many requests. Wait a minute and try again." },
        { status: 429 }
      );
    }
    console.error("[auth/forgot-password]", error.message);
  }

  return NextResponse.json({ ok: true });
}
