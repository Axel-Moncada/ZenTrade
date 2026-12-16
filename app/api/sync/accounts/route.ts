import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** GET: cuentas detectadas en la plataforma y a qué cuenta ZenTrade están vinculadas. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabaseAdmin
    .from("external_account_links")
    .select("id, source, external_account, connection_name, is_sim, account_id, ignored, first_seen_at, last_seen_at")
    .eq("user_id", user.id)
    .order("first_seen_at");
  if (error) {
    console.error("[sync/accounts]", error.message);
    return NextResponse.json({ error: "Could not load your detected accounts" }, { status: 500 });
  }
  return NextResponse.json({ accounts: data });
}
