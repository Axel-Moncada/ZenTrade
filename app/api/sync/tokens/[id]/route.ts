import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** DELETE: revoca un token del usuario. El Add-On que lo use recibirá 401. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Token not found" }, { status: 404 });

  const { data, error } = await supabaseAdmin
    .from("sync_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .select("id");
  if (error) {
    console.error("[sync/tokens]", error.message);
    return NextResponse.json({ error: "Could not revoke the token" }, { status: 500 });
  }
  if (data.length === 0) return NextResponse.json({ error: "Token not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
