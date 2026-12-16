import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUserPlan } from "@/lib/lemonsqueezy/get-user-plan";
import { getZonedClock, getZonedDate } from "@/lib/live-session/discipline-rules";
import { buildTrades, type BuildItem, type Fill } from "@/lib/sync/build-trades";
import { getSyncAccess, type SyncAccess } from "@/lib/sync/rules";

/** Solo servidor: convierte en trades las ejecuciones pendientes de un usuario. */

const PAGE = 1000; // máximo de filas por consulta de Supabase
const TRADES_PER_CALL = 50;
const FALLBACK_TIMEZONE = "America/Bogota";

interface LinkRow {
  source: string;
  external_account: string;
  account_id: string | null;
  ignored: boolean;
}

interface ExecutionRow {
  id: number;
  execution_id: string;
  instrument_raw: string;
  root_symbol: string;
  side: "buy" | "sell";
  quantity: number;
  allocated_quantity: number;
  price: number | string;
  commission: number | string;
  point_value: number | string;
  tick_size: number | string;
  position_after: number | null;
  executed_at: string;
  received_at: string;
}

export interface SyncResult {
  created: number;
  /** Cuentas externas que el usuario todavía no vinculó ni ignoró */
  pendingLink: string[];
  /** Ejecuciones guardadas que esperan un plan superior */
  heldForUpgrade: number;
  /** Parece faltar una ejecución reciente: conviene volver a llamar en un minuto */
  waiting: boolean;
}

export async function getUserSyncAccess(
  userId: string
): Promise<SyncAccess & { plan: string; timezone: string; email: string }> {
  const [plan, profile] = await Promise.all([
    getUserPlan(supabaseAdmin, userId),
    supabaseAdmin.from("profiles").select("timezone, email, sync_trial_started_at").eq("id", userId).maybeSingle(),
  ]);
  if (profile.error) throw new Error(`profiles: ${profile.error.message}`);
  const row = profile.data as { timezone: string | null; email: string; sync_trial_started_at: string | null } | null;
  return {
    ...getSyncAccess(plan.planKey, row?.sync_trial_started_at ?? null),
    plan: plan.planKey,
    timezone: row?.timezone || FALLBACK_TIMEZONE,
    email: row?.email ?? "",
  };
}

async function readOpenExecutions(userId: string, link: LinkRow): Promise<ExecutionRow[]> {
  const rows: ExecutionRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseAdmin
      .from("broker_executions")
      .select(
        "id, execution_id, instrument_raw, root_symbol, side, quantity, allocated_quantity, price, commission, point_value, tick_size, position_after, executed_at, received_at"
      )
      .eq("user_id", userId)
      .eq("source", link.source)
      .eq("external_account", link.external_account)
      .eq("is_open", true)
      .order("executed_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`broker_executions: ${error.message}`);
    rows.push(...(data as ExecutionRow[]));
    if (data.length < PAGE) return rows;
  }
}

async function countOpenExecutions(userId: string, link: LinkRow): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("broker_executions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("source", link.source)
    .eq("external_account", link.external_account)
    .eq("is_open", true);
  if (error) throw new Error(`broker_executions: ${error.message}`);
  return count ?? 0;
}

/** Símbolo → id de instrument_specs. Los que faltan se crean con el tick real que informó la plataforma. */
async function resolveInstruments(rows: ExecutionRow[]): Promise<Map<string, string>> {
  const bySymbol = new Map(rows.map((r) => [r.root_symbol, r]));
  const read = async () => {
    const { data, error } = await supabaseAdmin
      .from("instrument_specs")
      .select("id, symbol")
      .in("symbol", [...bySymbol.keys()]);
    if (error) throw new Error(`instrument_specs: ${error.message}`);
    return new Map((data as { id: string; symbol: string }[]).map((i) => [i.symbol, i.id]));
  };

  const found = await read();
  const missing = [...bySymbol].filter(([symbol]) => !found.has(symbol));
  if (missing.length === 0) return found;

  const { error } = await supabaseAdmin.from("instrument_specs").upsert(
    missing.map(([symbol, r]) => ({
      symbol,
      name: symbol,
      tick_size: Number(r.tick_size),
      tick_value: Number(r.tick_size) * Number(r.point_value),
      category: "custom",
    })),
    { onConflict: "symbol", ignoreDuplicates: true }
  );
  if (error) throw new Error(`instrument_specs: ${error.message}`);
  return read();
}

const toFill = (r: ExecutionRow): Fill => ({
  id: r.id,
  executionId: r.execution_id,
  contract: r.instrument_raw,
  rootSymbol: r.root_symbol,
  side: r.side,
  quantity: r.quantity,
  allocated: r.allocated_quantity,
  price: Number(r.price),
  commission: Number(r.commission),
  pointValue: Number(r.point_value),
  executedAt: r.executed_at,
  positionAfter: r.position_after,
  receivedAt: r.received_at,
});

function clockTime(iso: string, timezone: string): string {
  const { minutes } = getZonedClock(new Date(iso), timezone);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function toRecord(item: BuildItem, link: LinkRow, instruments: Map<string, string>, timezone: string) {
  if ("skip" in item) return { trade: null, skip: item.skip, fills: item.fills };
  return {
    skip: null,
    fills: item.fills,
    trade: {
      account_id: link.account_id,
      instrument_id: instruments.get(item.rootSymbol),
      // El resultado cuenta el día en que se cierra la posición
      trade_date: getZonedDate(new Date(item.exitAt), timezone),
      side: item.side,
      contracts: item.contracts,
      result: item.result,
      commission: item.commission,
      entry_price: item.entryPrice,
      exit_price: item.exitPrice,
      entry_time: clockTime(item.entryAt, timezone),
      exit_time: clockTime(item.exitAt, timezone),
      source: link.source,
      external_ref: item.externalRef,
    },
  };
}

async function syncLink(userId: string, link: LinkRow, timezone: string): Promise<{ created: number; waiting: boolean }> {
  const rows = await readOpenExecutions(userId, link);
  const { items, waiting } = buildTrades(rows.map(toFill));
  if (items.length === 0) return { created: 0, waiting };
  const instruments = await resolveInstruments(rows);
  const records = items.map((item) => toRecord(item, link, instruments, timezone));

  let created = 0;
  for (let i = 0; i < records.length; i += TRADES_PER_CALL) {
    const { data, error } = await supabaseAdmin.rpc("record_synced_trades", {
      p_user_id: userId,
      p_items: records.slice(i, i + TRADES_PER_CALL),
    });
    if (error) throw new Error(`record_synced_trades: ${error.message}`);
    created += Number(data ?? 0);
  }
  return { created, waiting };
}

async function readActiveLinks(userId: string): Promise<LinkRow[]> {
  const { data, error } = await supabaseAdmin
    .from("external_account_links")
    .select("source, external_account, account_id, ignored")
    .eq("user_id", userId)
    .order("linked_at");
  if (error) throw new Error(`external_account_links: ${error.message}`);
  return (data as LinkRow[]).filter((l) => !l.ignored);
}

/** Si bajó de plan, siguen activas las primeras cuentas que vinculó. */
const activeLinkCount = (access: SyncAccess, linked: number): number =>
  access.allowed ? (access.accountLimit ?? linked) : 0;

async function countHeld(userId: string, linked: LinkRow[], active: number): Promise<number> {
  const held = await Promise.all(linked.slice(active).map((l) => countOpenExecutions(userId, l)));
  return held.reduce((a, b) => a + b, 0);
}

/** Ejecuciones de cuentas vinculadas que esperan un plan superior. */
export async function countHeldExecutions(userId: string, access: SyncAccess): Promise<number> {
  const linked = (await readActiveLinks(userId)).filter((l) => l.account_id);
  return countHeld(userId, linked, activeLinkCount(access, linked.length));
}

/** Se puede llamar las veces que haga falta: cada ejecución se usa una sola vez. */
export async function syncUserTrades(userId: string): Promise<SyncResult> {
  const links = await readActiveLinks(userId);
  const pendingLink = links.filter((l) => !l.account_id).map((l) => l.external_account);
  const linked = links.filter((l) => l.account_id);
  if (linked.length === 0) return { created: 0, pendingLink, heldForUpgrade: 0, waiting: false };

  const access = await getUserSyncAccess(userId);
  const activeCount = activeLinkCount(access, linked.length);

  let created = 0;
  let waiting = false;
  for (const link of linked.slice(0, activeCount)) {
    const result = await syncLink(userId, link, access.timezone);
    created += result.created;
    waiting = waiting || result.waiting;
  }
  return { created, pendingLink, heldForUpgrade: await countHeld(userId, linked, activeCount), waiting };
}

/**
 * Tras activar un plan: convierte lo retenido sin demorar la respuesta. Nunca lanza: el plan ya
 * quedó activo, y si esto falla, la siguiente ejecución que envíe el Add-On lo completa.
 */
export function releaseHeldTrades(userId: string): void {
  const run = async () => {
    try {
      const { created } = await syncUserTrades(userId);
      if (created > 0) console.log(`[sync] ${created} trades liberados para ${userId}`);
    } catch (e) {
      console.error("[sync] no se pudieron liberar los trades retenidos:", e);
    }
  };
  try {
    after(run);
  } catch {
    void run(); // fuera de una petición (scripts, tests)
  }
}
