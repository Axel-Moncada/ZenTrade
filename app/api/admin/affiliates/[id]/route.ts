import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAdminSession } from "@/lib/affiliates/require-admin";
import {
  grantPartnerAccessByEmail,
  revokePartnerAccessByEmail,
  type PartnerAccessResult,
} from "@/lib/affiliates/partner-access";

const patchSchema = z.object({ status: z.enum(["active", "paused"]) });

/**
 * PATCH: activa o pausa un afiliado. Pausar apaga su link y su ZenMode; los usuarios que ya
 * refirió siguen generando comisión.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  }

  const { status } = parsed.data;
  const { data, error } = await supabaseAdmin
    .from("affiliate_codes")
    .update({
      status,
      is_active: status === "active",
      ...(status === "active" ? { activated_at: new Date().toISOString() } : {}),
    })
    .eq("id", id)
    .select("email")
    .single();
  if (error) {
    console.error("[admin/affiliates PATCH]", error.message);
    return NextResponse.json({ error: "Could not update the affiliate" }, { status: 500 });
  }

  let access: PartnerAccessResult | "revoked" = "no_account";
  const email = data.email as string | null;
  if (email) {
    try {
      if (status === "active") access = await grantPartnerAccessByEmail(email);
      else {
        await revokePartnerAccessByEmail(email);
        access = "revoked";
      }
    } catch (e) {
      console.error("[admin/affiliates PATCH] access:", e);
      access = "error";
    }
  }
  return NextResponse.json({ status, access });
}
