import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUserSyncAccess, syncUserTrades } from "@/lib/sync/sync-user";

const updateSchema = z.union([
  z.object({ account_id: z.string().uuid().nullable() }).strict(),
  z.object({ ignored: z.boolean() }).strict(),
]);

/** PATCH: vincula, desvincula o ignora una cuenta detectada. Al vincular, arma sus trades pendientes. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Detected account not found" }, { status: 404 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  const accountId = "account_id" in parsed.data ? parsed.data.account_id : null;
  if (accountId) {
    const { data: account } = await supabase
      .from("accounts")
      .select("id")
      .eq("id", accountId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    const [access, linked] = await Promise.all([
      getUserSyncAccess(user.id),
      supabaseAdmin
        .from("external_account_links")
        .select("id")
        .eq("user_id", user.id)
        .not("account_id", "is", null)
        .neq("id", id.data),
    ]);
    if (linked.error) {
      console.error("[sync/accounts]", linked.error.message);
      return NextResponse.json({ error: "Could not link the account" }, { status: 500 });
    }
    const limit = access.accountLimit;
    if (limit !== null && linked.data.length >= limit) {
      return NextResponse.json(
        {
          error: `Your plan syncs up to ${limit} account${limit === 1 ? "" : "s"}. Upgrade to link more.`,
          code: "SYNC_ACCOUNT_LIMIT",
        },
        { status: 403 }
      );
    }
  }

  // Ignorar también desvincula: así no ocupa cupo ni bloquea la cuenta ZenTrade
  const values =
    "ignored" in parsed.data
      ? { ignored: parsed.data.ignored, ...(parsed.data.ignored ? { account_id: null, linked_at: null } : {}) }
      : { account_id: accountId, linked_at: accountId ? new Date().toISOString() : null, ignored: false };

  const { data, error } = await supabaseAdmin
    .from("external_account_links")
    .update(values)
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "That ZenTrade account is already linked to another one" }, { status: 409 });
    }
    console.error("[sync/accounts]", error.message);
    return NextResponse.json({ error: "Could not update the detected account" }, { status: 500 });
  }
  if (data.length === 0) return NextResponse.json({ error: "Detected account not found" }, { status: 404 });
  if (!accountId) return NextResponse.json({ success: true, created: 0, heldForUpgrade: 0 });

  try {
    const { created, heldForUpgrade } = await syncUserTrades(user.id);
    return NextResponse.json({ success: true, created, heldForUpgrade });
  } catch (e) {
    // El vínculo quedó guardado; la próxima ejecución completa los trades
    console.error("[sync/accounts] error armando trades:", e);
    return NextResponse.json({ success: true, created: 0, heldForUpgrade: 0 });
  }
}
