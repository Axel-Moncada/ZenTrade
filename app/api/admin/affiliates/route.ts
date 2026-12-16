import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAdminSession } from "@/lib/affiliates/require-admin";
import { grantPartnerAccessByEmail } from "@/lib/affiliates/partner-access";
import { parseRefSlug } from "@/lib/affiliates/rules";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => parseRefSlug(s) !== null, "Link: 3-40 letters, numbers or hyphens"),
  email: z.string().trim().toLowerCase().email(),
  paypal_email: z.string().trim().toLowerCase().email().nullable(),
  channel_url: z.string().trim().url().max(300).nullable(),
});

/** POST: crea un afiliado ya activo (creadores invitados por el fundador). */
export async function POST(req: NextRequest) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const { error } = await supabaseAdmin
    .from("affiliate_codes")
    .insert({ ...parsed.data, status: "active", is_active: true, activated_at: new Date().toISOString() });
  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "That link or email is already in use" }, { status: 409 });
    }
    console.error("[admin/affiliates POST]", error.message);
    return NextResponse.json({ error: "Could not create the affiliate" }, { status: 500 });
  }
  const access = await grantPartnerAccessByEmail(parsed.data.email).catch(() => "error" as const);
  return NextResponse.json({ access }, { status: 201 });
}
