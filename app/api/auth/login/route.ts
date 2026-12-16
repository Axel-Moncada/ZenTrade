import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ATTRIBUTION_COOKIE, parseAttribution } from "@/lib/analytics/attribution";
import { trackSignupCompletion, type SignupMethod } from "@/lib/analytics/save-signup-attribution";
import { applySignupBenefits } from "@/lib/affiliates/signup";
import { REF_COOKIE } from "@/lib/affiliates/rules";
import { CAPTCHA_ERROR_MESSAGE, captchaTokenField, isCaptchaError } from "@/lib/auth/captcha";

const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  captchaToken: captchaTokenField,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = loginSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      );
    }

    const { email, password, captchaToken } = validation.data;
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    });

    if (error) {
      if (isCaptchaError(error.message)) {
        return NextResponse.json({ error: CAPTCHA_ERROR_MESSAGE, captcha: true }, { status: 400 });
      }
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    // Si el email se confirmó en otro navegador y el callback no llegó a contar el registro,
    // el primer login lo completa (atribución + sign_up una sola vez).
    let signup: SignupMethod | null = null;
    try {
      signup = await trackSignupCompletion(
        data.user,
        parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value)
      );
    } catch (e) {
      console.error("[auth/login] signup tracking failed:", e);
    }

    // T3.3b: si la prueba no se concedió al confirmar, el primer login la concede (idempotente)
    try {
      await applySignupBenefits(data.user, {
        refCookie: request.cookies.get(REF_COOKIE)?.value,
        isNewSignup: signup !== null,
      });
    } catch (e) {
      console.error("[auth/login] trial grant failed:", e);
    }

    return NextResponse.json({ user: data.user, signup }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Server error. Please try again." },
      { status: 500 }
    );
  }
}
