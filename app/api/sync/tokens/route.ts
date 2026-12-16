import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { generateSyncToken } from "@/lib/sync/tokens";
import { MAX_ACTIVE_TOKENS } from "@/lib/sync/rules";

const createSchema = z.object({ name: z.string().trim().min(1).max(60).default("NinjaTrader 8") });
const PUBLIC_COLUMNS = "id, name, token_prefix, created_at, last_used_at";

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

const listActive = (userId: string) =>
  supabaseAdmin
    .from("sync_tokens")
    .select(PUBLIC_COLUMNS)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

/** GET: tokens activos del usuario (solo el prefijo). */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await listActive(userId);
  if (error) {
    console.error("[sync/tokens]", error.message);
    return NextResponse.json({ error: "Could not load your sync tokens" }, { status: 500 });
  }
  return NextResponse.json({ tokens: data });
}

/** POST: crea un token. Es la única respuesta que lo incluye completo. */
export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid token name" }, { status: 400 });

  const { data: active, error: listError } = await listActive(userId);
  if (listError) {
    console.error("[sync/tokens]", listError.message);
    return NextResponse.json({ error: "Could not create the token" }, { status: 500 });
  }
  if (active.length >= MAX_ACTIVE_TOKENS) {
    return NextResponse.json(
      { error: `You can have up to ${MAX_ACTIVE_TOKENS} active tokens. Revoke one first.` },
      { status: 409 }
    );
  }

  const { token, hash, prefix } = generateSyncToken();
  const { data, error } = await supabaseAdmin
    .from("sync_tokens")
    .insert({ user_id: userId, name: parsed.data.name, token_hash: hash, token_prefix: prefix })
    .select(PUBLIC_COLUMNS)
    .single();
  if (error) {
    console.error("[sync/tokens]", error.message);
    return NextResponse.json({ error: "Could not create the token" }, { status: 500 });
  }
  return NextResponse.json({ token, details: data }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
