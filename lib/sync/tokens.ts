import { createHash, randomInt } from "node:crypto";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MAX_REQUESTS_PER_MINUTE } from "@/lib/sync/rules";

const PREFIX = "zt_live_";
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SECRET_LENGTH = 43; // 43 caracteres base62 ≈ 256 bits

export const hashSyncToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** El token completo solo se devuelve aquí; en la base queda el hash y un prefijo para reconocerlo. */
export function generateSyncToken(): { token: string; hash: string; prefix: string } {
  const secret = Array.from({ length: SECRET_LENGTH }, () => BASE62[randomInt(BASE62.length)]).join("");
  const token = PREFIX + secret;
  return { token, hash: hashSyncToken(token), prefix: secret.slice(0, 8) };
}

export type SyncAuth = { ok: true; userId: string } | { ok: false; status: 401 | 429 | 500; error: string };

/** Autentica al Add-On por `Authorization: Bearer zt_live_…` y cuenta la petición. */
export async function authenticateSync(request: NextRequest): Promise<SyncAuth> {
  const match = /^Bearer (zt_live_[A-Za-z0-9]{43})$/.exec(request.headers.get("authorization")?.trim() ?? "");
  const invalid: SyncAuth = { ok: false, status: 401, error: "Invalid or revoked sync token" };
  if (!match) return invalid;

  const { data, error } = await supabaseAdmin.rpc("use_sync_token", { p_hash: hashSyncToken(match[1]) });
  if (error) {
    // 500 y no 401: el Add-On reintenta en vez de dar el token por malo
    console.error("[sync] use_sync_token:", error.message);
    return { ok: false, status: 500, error: "Internal server error" };
  }
  const row = (data as { user_id: string; requests: number }[] | null)?.[0];
  if (!row) return invalid;
  if (row.requests > MAX_REQUESTS_PER_MINUTE) {
    return { ok: false, status: 429, error: "Too many requests. Try again in a minute." };
  }
  return { ok: true, userId: row.user_id };
}
