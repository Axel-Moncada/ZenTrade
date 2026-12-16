import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { REF_COOKIE, parseRefSlug } from "@/lib/affiliates/rules";

/** GET: datos públicos del afiliado de la cookie zt_ref, para el aviso "Invited by <name>". */
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const slug = parseRefSlug(request.cookies.get(REF_COOKIE)?.value);
  if (!slug) return NextResponse.json({ referral: null }, { headers });

  const { data, error } = await supabaseAdmin
    .from("affiliate_codes")
    .select("name, trial_days")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  if (error) console.error("[affiliate/ref]", error.message);

  return NextResponse.json(
    { referral: data ? { name: data.name as string, trialDays: data.trial_days as number } : null },
    { headers }
  );
}
