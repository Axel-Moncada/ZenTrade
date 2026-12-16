import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resend, FROM_EMAIL } from "@/lib/resend/client";
import { slugFromName } from "@/lib/affiliates/rules";

const CHANNEL_ERROR = "Enter the full link to your channel, starting with https://";

const applicationSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  channelUrl: z
    .string()
    .trim()
    .url(CHANNEL_ERROR)
    .max(300)
    .refine((u) => /^https?:\/\//i.test(u), CHANNEL_ERROR),
  audience: z.string().trim().min(2, "Tell us about your audience").max(1000),
  paypalEmail: z.string().trim().toLowerCase().email("Enter a valid PayPal email").max(200),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the program terms" }) }),
  /** Campo trampa: una persona no lo ve */
  website: z.string().max(200).optional(),
});

/** Tope global: frena a un bot sin guardar IPs. */
const MAX_APPLICATIONS_PER_HOUR = 20;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const serverError = () =>
  NextResponse.json({ error: "Could not send your application. Please try again." }, { status: 500 });

export async function POST(request: Request) {
  const parsed = applicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { name, email, channelUrl, audience, paypalEmail, website } = parsed.data;
  const received = NextResponse.json({ success: true }, { status: 201 });
  if (website) return received;

  const { count, error: countError } = await supabaseAdmin
    .from("affiliate_codes")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (countError) {
    console.error("[partners] count:", countError.message);
    return serverError();
  }
  if ((count ?? 0) >= MAX_APPLICATIONS_PER_HOUR) {
    return NextResponse.json(
      { error: "We're getting a lot of applications right now. Please try again in an hour." },
      { status: 429 }
    );
  }

  const row = {
    name,
    email,
    paypal_email: paypalEmail,
    channel_url: channelUrl,
    audience,
    status: "pending",
    is_active: false,
    terms_accepted_at: new Date().toISOString(),
  };
  const base = slugFromName(name);
  let { error } = await supabaseAdmin.from("affiliate_codes").insert({ ...row, slug: base });
  if (error?.code === "23505" && error.message.includes("slug")) {
    const suffix = crypto.randomUUID().slice(0, 4);
    ({ error } = await supabaseAdmin.from("affiliate_codes").insert({ ...row, slug: `${base}-${suffix}` }));
  }
  if (error) {
    // Email repetido: misma respuesta, para no revelar quién ya aplicó
    if (error.code === "23505") return received;
    console.error("[partners] insert:", error.message);
    return serverError();
  }

  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  if (admins.length > 0) {
    try {
      const { error: mailError } = await resend.emails.send({
        from: FROM_EMAIL,
        to: admins,
        subject: "New partner application",
        html: `<p><b>${escapeHtml(name)}</b> (${escapeHtml(email)}) applied to the partner program.</p>
<p>Channel: ${escapeHtml(channelUrl)}</p><p>Audience: ${escapeHtml(audience)}</p>
<p>Review it in Admin &gt; Affiliates.</p>`,
      });
      if (mailError) console.error("[partners] email:", mailError.message);
    } catch (e) {
      console.error("[partners] email:", e);
    }
  }
  return received;
}
