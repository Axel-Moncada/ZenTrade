import type { User } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizeEmailForTrial } from "@/lib/trial/trial-status";
import { sendTrialWelcome } from "@/lib/trial/trial-emails";
import { TRIAL_DAYS, grantSignupTrial } from "@/lib/trial/signup-trial";
import { parseRefSlug } from "@/lib/affiliates/rules";
import { grantPartnerAccess } from "@/lib/affiliates/partner-access";

/** Guarda quién refirió al usuario. Una sola vez: nunca reemplaza un `referred_by` existente. */
async function attachReferral(user: User, slug: string): Promise<void> {
  const { data: affiliate, error } = await supabaseAdmin
    .from("affiliate_codes")
    .select("id, email, paypal_email")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!affiliate || !user.email) return;

  // Sin auto-referidos (ni con alias +etiqueta o puntos de Gmail)
  const own = normalizeEmailForTrial(user.email);
  const isSelf = [affiliate.email, affiliate.paypal_email].some(
    (e) => typeof e === "string" && normalizeEmailForTrial(e) === own
  );
  if (isSelf) return;

  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ referred_by: affiliate.id, referred_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("referred_by", null);
  if (updateError) throw new Error(updateError.message);
}

async function trialDaysFor(userId: string): Promise<number> {
  const { data: profile } = await supabaseAdmin.from("profiles").select("referred_by").eq("id", userId).maybeSingle();
  if (!profile?.referred_by) return TRIAL_DAYS;
  const { data: affiliate } = await supabaseAdmin
    .from("affiliate_codes")
    .select("trial_days")
    .eq("id", profile.referred_by)
    .maybeSingle();
  return (affiliate?.trial_days as number | undefined) ?? TRIAL_DAYS;
}

/** true si el usuario es un afiliado activo y no necesita la prueba. */
async function applyPartnerAccess(user: User): Promise<boolean> {
  if (!user.email) return false;
  const { data } = await supabaseAdmin
    .from("affiliate_codes")
    .select("id")
    .eq("email", user.email.toLowerCase())
    .eq("status", "active")
    .maybeSingle();
  if (!data) return false;
  return (await grantPartnerAccess(user.id)) === "granted";
}

/**
 * Se llama al confirmar el email, al entrar con Google y en cada login (idempotente):
 * referido → ZenMode del afiliado, o prueba de 7 días (30 si viene de un link).
 *
 * `isNewSignup`: solo la primera vez se acepta la cookie o el ref del registro, para que una
 * cuenta que ya existía no quede como referida por hacer clic después en un link.
 */
export async function applySignupBenefits(
  user: User,
  options: { refCookie: string | undefined; isNewSignup: boolean }
): Promise<void> {
  try {
    // El ref guardado al registrarse manda: el email se puede confirmar en otro dispositivo
    const slug = parseRefSlug(user.user_metadata?.ref) ?? parseRefSlug(options.refCookie);
    if (options.isNewSignup && slug) await attachReferral(user, slug);
  } catch (e) {
    console.error("[affiliates] no se pudo guardar el referido:", e);
  }

  let isPartner = false;
  try {
    isPartner = await applyPartnerAccess(user);
  } catch (e) {
    console.error("[affiliates] no se pudo dar ZenMode al afiliado:", e);
  }
  if (isPartner) return;

  const trial = await grantSignupTrial(user, await trialDaysFor(user.id));
  if (trial.granted && user.email) await sendTrialWelcome(user.id, user.email, trial.endsAt);
}
