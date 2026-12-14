import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Hitos del embudo que se cuentan UNA sola vez por usuario (T2.6).
 * El servidor marca la fecha en `profiles` con un UPDATE condicionado (`... IS NULL`), así que
 * aunque el cliente lo pida dos veces (recarga, otra pestaña, otro dispositivo) solo una
 * respuesta trae `fire: true`, y solo esa envía el evento a GA4/Vercel.
 */
export const milestoneSchema = z.object({
  event: z.enum(["first_login", "account_created", "first_trade"]),
  method: z.enum(["manual", "import"]).optional(),
});

export type MilestoneEvent = z.infer<typeof milestoneSchema>["event"];

const COLUMN: Record<MilestoneEvent, "first_login_at" | "first_account_at" | "first_trade_at"> = {
  first_login: "first_login_at",
  account_created: "first_account_at",
  first_trade: "first_trade_at",
};

/** El hito tiene que ser cierto en la base: no se cuenta un "primer trade" sin trades. */
async function conditionHolds(userId: string, event: MilestoneEvent): Promise<boolean> {
  if (event === "first_login") return true;
  const table = event === "account_created" ? "accounts" : "trades";
  const { count, error } = await supabaseAdmin
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return !error && (count ?? 0) > 0;
}

/** Marca el hito si es la primera vez. Devuelve true solo a quien lo marcó. */
export async function claimMilestone(userId: string, event: MilestoneEvent): Promise<boolean> {
  if (!(await conditionHolds(userId, event))) return false;
  const column = COLUMN[event];
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({ [column]: new Date().toISOString() })
    .eq("id", userId)
    .is(column, null)
    .select("id");
  if (error) {
    console.error("[milestones]", event, error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}
