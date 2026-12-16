import { supabaseAdmin } from "@/lib/supabase/admin";
import { countHeldExecutions, getUserSyncAccess } from "@/lib/sync/sync-user";
import { syncTrialDaysLeft, type SyncAccess } from "@/lib/sync/rules";

/** Solo servidor: lo que muestran /dashboard/integrations y el aviso del dashboard. */

export interface SyncTokenInfo {
  id: string;
  name: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

export interface DetectedAccount {
  id: string;
  external_account: string;
  connection_name: string | null;
  is_sim: boolean;
  account_id: string | null;
  ignored: boolean;
}

export interface SyncSummary {
  access: SyncAccess & { plan: string };
  /** null = sin prueba en curso (plan con auto-sync permanente o todavía sin ejecuciones) */
  daysLeft: number | null;
  syncedTrades: number;
  heldExecutions: number;
}

export interface SyncStatus extends SyncSummary {
  tokens: SyncTokenInfo[];
  accounts: DetectedAccount[];
  lastExecutionAt: string | null;
}

async function countSyncedTrades(userId: string): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("source", "ninjatrader");
  if (error) throw new Error(`trades: ${error.message}`);
  return count ?? 0;
}

export async function getSyncSummary(userId: string): Promise<SyncSummary> {
  const [{ allowed, accountLimit, trialEndsAt, plan }, syncedTrades] = await Promise.all([
    getUserSyncAccess(userId),
    countSyncedTrades(userId),
  ]);
  const access = { allowed, accountLimit, trialEndsAt, plan };
  return {
    access,
    daysLeft: trialEndsAt ? syncTrialDaysLeft(trialEndsAt) : null,
    syncedTrades,
    heldExecutions: await countHeldExecutions(userId, access),
  };
}

export async function getSyncStatus(userId: string): Promise<SyncStatus> {
  const [summary, tokens, accounts, last] = await Promise.all([
    getSyncSummary(userId),
    supabaseAdmin
      .from("sync_tokens")
      .select("id, name, token_prefix, created_at, last_used_at")
      .eq("user_id", userId)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("external_account_links")
      .select("id, external_account, connection_name, is_sim, account_id, ignored")
      .eq("user_id", userId)
      .order("first_seen_at"),
    supabaseAdmin
      .from("broker_executions")
      .select("received_at")
      .eq("user_id", userId)
      .order("received_at", { ascending: false })
      .range(0, 0),
  ]);
  for (const r of [tokens, accounts, last]) if (r.error) throw new Error(`sync status: ${r.error.message}`);
  return {
    ...summary,
    tokens: tokens.data as SyncTokenInfo[],
    accounts: accounts.data as DetectedAccount[],
    lastExecutionAt: (last.data as { received_at: string }[])[0]?.received_at ?? null,
  };
}
