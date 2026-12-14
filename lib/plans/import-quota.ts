import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import { currentImportMonth, importLimitFor } from "@/lib/plans/import-limits";

type PlanKey = Database["public"]["Tables"]["subscriptions"]["Row"]["plan_key"];

export interface ImportQuota {
  /** null = sin límite */
  limit: number | null;
  used: number;
  /** null = sin límite */
  remaining: number | null;
  month: string;
}

/** Solo servidor: cupo de import CSV del mes en curso. */
export async function getImportQuota(userId: string, plan: PlanKey): Promise<ImportQuota> {
  const month = currentImportMonth();
  const limit = importLimitFor(plan);
  if (limit === null) return { limit: null, used: 0, remaining: null, month };

  const { data, error } = await supabaseAdmin
    .from("import_usage")
    .select("trades_imported")
    .eq("user_id", userId)
    .eq("month", month)
    .maybeSingle();
  if (error) console.error("[import-quota] error leyendo el cupo:", error.message);

  const used = (data as { trades_imported: number } | null)?.trades_imported ?? 0;
  return { limit, used, remaining: Math.max(limit - used, 0), month };
}

/** Reserva hasta `requested` trades del cupo, de forma atómica. Devuelve cuántos se concedieron. */
export async function consumeImportQuota(
  userId: string,
  month: string,
  requested: number,
  limit: number,
): Promise<number> {
  const { data, error } = await supabaseAdmin.rpc("consume_import_quota", {
    p_user_id: userId,
    p_month: month,
    p_requested: requested,
    p_limit: limit,
  });
  if (error) throw new Error(`consume_import_quota: ${error.message}`);
  return typeof data === "number" ? data : 0;
}

export async function releaseImportQuota(userId: string, month: string, count: number): Promise<void> {
  if (count <= 0) return;
  const { error } = await supabaseAdmin.rpc("release_import_quota", {
    p_user_id: userId,
    p_month: month,
    p_count: count,
  });
  if (error) console.error("[import-quota] no se pudo liberar el cupo:", error.message);
}
