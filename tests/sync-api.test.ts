import type { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSyncDb, fakeSupabase } from "./helpers/sync-db";

const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const ACCOUNT = "00000000-0000-4000-8000-0000000000a1";
const ACCOUNT_2 = "00000000-0000-4000-8000-0000000000a2";
const OTHER_ACCOUNT = "00000000-0000-4000-8000-0000000000b1";

const h = vi.hoisted(() => ({
  db: null as PGlite | null,
  sendEmail: vi.fn(async (_email: { to: string; html: string }, _options: unknown) => ({ error: null })),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: h.sendEmail };
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: fakeSupabase(() => h.db!) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    ...fakeSupabase(() => h.db!),
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
  }),
}));

import { POST as sendExecutions } from "@/app/api/sync/executions/route";
import { GET as ping } from "@/app/api/sync/ping/route";
import { GET as listTokens, POST as createToken } from "@/app/api/sync/tokens/route";
import { DELETE as revokeToken } from "@/app/api/sync/tokens/[id]/route";
import { PATCH as updateLink } from "@/app/api/sync/accounts/[id]/route";
import { PATCH as editTrade } from "@/app/api/trades/[id]/route";
import { syncUserTrades } from "@/lib/sync/sync-user";
import { getSyncStatus, getSyncSummary } from "@/lib/sync/status";
import { reminderWindow, sendSyncTrialReminders } from "@/lib/sync/trial-reminder";

let token = "";
const url = "https://www.zen-trader.com/api/sync";
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const query = async <T>(sql: string, values: unknown[] = []) => (await h.db!.query<T>(sql, values)).rows;

interface Exec {
  executionId: string;
  [key: string]: unknown;
}
let seq = 0;
function exec(side: "buy" | "sell", quantity: number, price: number, extra: Record<string, unknown> = {}): Exec {
  seq += 1;
  return {
    executionId: `e${seq}`,
    account: "APEX-1",
    connection: "Rithmic",
    instrument: "MNQ 03-27",
    side,
    quantity,
    price,
    commission: 0.5 * quantity,
    pointValue: 2,
    tickSize: 0.25,
    executedAt: new Date(Date.UTC(2026, 11, 16, 15, 0, seq)).toISOString(),
    ...extra,
  };
}
const es = { instrument: "ES 03-27", pointValue: 50 };

function send(executions: unknown, bearer = token) {
  return sendExecutions(
    new NextRequest(`${url}/executions`, {
      method: "POST",
      headers: { authorization: `Bearer ${bearer}` },
      body: JSON.stringify({ source: "ninjatrader", clientVersion: "1.0.0", executions }),
    })
  );
}
async function link(accountId: string | null, external = "APEX-1") {
  const [row] = await query<{ id: string }>("select id from external_account_links where external_account = $1", [external]);
  return updateLink(
    new NextRequest(`${url}/accounts/${row.id}`, { method: "PATCH", body: JSON.stringify({ account_id: accountId }) }),
    params(row.id)
  );
}
const results = async () =>
  (await query<{ result: string }>("select result from trades order by entry_time, created_at, result")).map((r) => Number(r.result));
const setPlan = (plan: string) =>
  query("insert into subscriptions values ($1, $2, 'active', null)", [USER, plan]);
const expireTrial = () =>
  query("update profiles set sync_trial_started_at = now() - interval '15 days' where id = $1", [USER]);

describe("API de auto-sync sobre la migración 033", () => {
  beforeAll(async () => {
    h.db = await createSyncDb();
  }, 60_000);

  beforeEach(async () => {
    await h.db!.exec("truncate profiles, accounts, subscriptions, daily_summaries cascade; truncate sync_tokens, external_account_links, broker_executions, trades cascade");
    await query("insert into profiles (id, email, timezone) values ($1, 'a@x.com', 'America/New_York'), ($2, 'b@x.com', null)", [USER, OTHER]);
    await query("insert into accounts (id, user_id) values ($1, $3), ($2, $3), ($4, $5)", [ACCOUNT, ACCOUNT_2, USER, OTHER_ACCOUNT, OTHER]);
    const res = await createToken(new NextRequest(`${url}/tokens`, { method: "POST", body: "{}" }));
    token = (await res.json()).token;
  });

  it("token: se muestra una vez, se guarda con hash y al revocarlo devuelve 401", async () => {
    expect(token).toMatch(/^zt_live_[A-Za-z0-9]{43}$/);
    const listed = await (await listTokens()).json();
    expect(JSON.stringify(listed)).not.toContain(token);
    expect(JSON.stringify(await query("select * from sync_tokens"))).not.toContain(token);

    const call = () => ping(new NextRequest(`${url}/ping`, { headers: { authorization: `Bearer ${token}` } }));
    expect(await (await call()).json()).toEqual({ ok: true, email: "a@x.com", plan: "free" });
    expect((await revokeToken(new NextRequest(url), params(listed.tokens[0].id))).status).toBe(200);
    expect((await call()).status).toBe(401);
    expect((await send([exec("buy", 1, 100)])).status).toBe(401);
  });

  it("guarda, espera el vínculo, arma los trades al vincular y no duplica al reenviar", async () => {
    const batch = [exec("buy", 2, 100), exec("sell", 1, 105), exec("sell", 1, 110)];
    expect(await (await send(batch)).json()).toEqual({ accepted: 3, duplicates: 0, pendingLink: ["APEX-1"], heldForUpgrade: 0, recheckInSeconds: null });
    expect(await results()).toEqual([]);

    expect(await (await link(ACCOUNT)).json()).toMatchObject({ success: true, created: 1 });
    expect(await results()).toEqual([28]); // 15 pts × $2 − $2
    expect(await (await send(batch)).json()).toEqual({ accepted: 0, duplicates: 3, pendingLink: [], heldForUpgrade: 0, recheckInSeconds: null });
    expect(await results()).toEqual([28]);

    const [trade] = await query<Record<string, unknown>>("select *, trade_date::text as day from trades");
    expect(trade).toMatchObject({ source: "ninjatrader", day: "2026-12-16", entry_time: "10:00", external_ref: batch.map((e) => e.executionId) });
    const [account] = await query<{ current_balance: string }>("select current_balance from accounts where id = $1", [ACCOUNT]);
    expect(Number(account.current_balance)).toBe(50028);
    expect(await query("select total_trades from daily_summaries")).toEqual([{ total_trades: 1 }]);
  });

  it("fixture de 30 ejecuciones: parciales, reversal y dos instrumentos, en lotes cortados a la mitad de un trade", async () => {
    const fixture = [
      exec("buy", 1, 21000), exec("buy", 1, 20990), exec("sell", 2, 21005), //                       +20 pts → 40 − 2 = 38
      exec("sell", 1, 6000, es), exec("sell", 1, 6002, es), exec("buy", 2, 6005, es), //             −8 pts → −400 − 2 = −402
      exec("buy", 2, 21010), exec("sell", 3, 21020), exec("buy", 1, 21015), //       reversal: 40 − 2 = 38 y 10 − 1 = 9
      exec("buy", 3, 21000), exec("sell", 1, 21010), exec("sell", 1, 21020), exec("sell", 1, 20995), // +25 → 50 − 3 = 47
      exec("buy", 1, 6010, es), exec("sell", 1, 6010, es), //                                           0 − 1 = −1
      exec("sell", 1, 21000), exec("buy", 1, 21001.25), //                                         −1.25 → −2.5 − 1 = −3.5
      exec("buy", 1, 21000), exec("buy", 1, 21001), exec("buy", 1, 21002), exec("buy", 1, 21003), // scale-in
      exec("sell", 4, 21010), //                                                           84040 − 84006 = 34 → 68 − 4 = 64
      exec("buy", 1, 6000, es), exec("sell", 2, 6001, es), exec("buy", 1, 6000, es), //    50 − 1 = 49 y 50 − 1 = 49
      exec("sell", 1, 20900), exec("sell", 1, 20905), exec("buy", 2, 20900), //                    +5 → 10 − 2 = 8
      exec("buy", 1, 20950), exec("sell", 1, 20949.75), //                                       −0.25 → −0.5 − 1 = −1.5
    ];
    expect(fixture).toHaveLength(30);
    await send([fixture[0]]);
    await link(ACCOUNT);
    for (let i = 1; i < fixture.length; i += 4) expect((await send(fixture.slice(i, i + 4))).status).toBe(200);

    const sorted = (n: number[]) => [...n].sort((a, b) => a - b);
    expect(sorted(await results())).toEqual(sorted([38, -402, 38, 9, 47, -1, -3.5, 64, 49, 49, 8, -1.5]));
    expect(await query("select id from broker_executions where is_open or trade_id is null")).toEqual([]);
  });

  it("dos envíos simultáneos no duplican trades", async () => {
    await send([exec("buy", 1, 100), exec("sell", 1, 110)]);
    await query("update external_account_links set account_id = $1, linked_at = now()", [ACCOUNT]);
    await Promise.all([syncUserTrades(USER), syncUserTrades(USER), syncUserTrades(USER)]);
    expect(await results()).toEqual([19]);
  });

  it("un instrumento nuevo se crea con el tick de la plataforma", async () => {
    await send([exec("buy", 1, 1.1, { instrument: "6E 03-27", pointValue: 125000, tickSize: 0.00005 })]);
    await link(ACCOUNT);
    await send([exec("sell", 1, 1.101, { instrument: "6E 03-27", pointValue: 125000, tickSize: 0.00005 })]);
    expect(await results()).toEqual([124]);
    const [spec] = await query<{ tick_value: string }>("select tick_value from instrument_specs where symbol = '6E'");
    expect(Number(spec.tick_value)).toBe(6.25);
  });

  it.each(["free", "starter"])("%s: pasado el día 14 retiene y Professional lo libera", async (plan) => {
    if (plan !== "free") await setPlan(plan);
    await send([exec("buy", 1, 100), exec("sell", 1, 110)]);
    await link(ACCOUNT);
    await expireTrial();
    expect(await (await send([exec("buy", 1, 100), exec("sell", 1, 120)])).json()).toMatchObject({ accepted: 2, heldForUpgrade: 2 });
    expect(await results()).toEqual([19]);
    expect(await getSyncSummary(USER)).toMatchObject({ daysLeft: 0, syncedTrades: 1, heldExecutions: 2 });

    await setPlan("pro");
    await syncUserTrades(USER); // lo que ejecuta releaseHeldTrades al activarse el plan
    expect(await results()).toEqual([19, 39]);
    expect(await getSyncSummary(USER)).toMatchObject({ daysLeft: null, syncedTrades: 2, heldExecutions: 0 });
  });

  it("estado de la página: sin usar, y con cuentas, token y días de prueba", async () => {
    expect(await getSyncStatus(USER)).toMatchObject({ daysLeft: null, accounts: [], lastExecutionAt: null, tokens: [{ last_used_at: null }] });
    await send([exec("buy", 1, 100)]);
    const status = await getSyncStatus(USER);
    expect(status).toMatchObject({ daysLeft: 14, heldExecutions: 0, accounts: [{ external_account: "APEX-1", account_id: null }] });
    expect(status.lastExecutionAt).not.toBeNull();
    expect(status.tokens[0].last_used_at).not.toBeNull();
    expect((await getSyncStatus(OTHER)).accounts).toEqual([]);
  });

  it("aviso del día 11: lo recibe quien usó la prueba, no quien ya paga ni quien se dio de baja", async () => {
    vi.stubEnv("COMPANY_POSTAL_ADDRESS", "1 Test St");
    vi.stubEnv("EMAIL_UNSUBSCRIBE_SECRET", "test");
    h.sendEmail.mockClear();
    const now = new Date(); // relativo a hoy: los días restantes usan el reloj real
    const start = () => query("update profiles set sync_trial_started_at = $1", [reminderWindow(now).from]);
    await start();
    expect(await sendSyncTrialReminders(now)).toBe(0); // sin trades sincronizados
    await send([exec("buy", 1, 100), exec("sell", 1, 110)]);
    await link(ACCOUNT);
    expect(await sendSyncTrialReminders(now)).toBe(1);
    expect(h.sendEmail.mock.calls[0][0]).toMatchObject({ to: "a@x.com" });
    expect(h.sendEmail.mock.calls[0][0].html).toContain("<strong>1 trade</strong>");

    await query("insert into email_unsubscribes values ('a@x.com')");
    expect(await sendSyncTrialReminders(now)).toBe(0);
    await query("delete from email_unsubscribes");
    await setPlan("pro");
    expect(await sendSyncTrialReminders(now)).toBe(0);
    vi.unstubAllEnvs();
  });

  it("aviso del día 11: cada inicio de prueba entra en un solo día del cron", () => {
    const started = "2026-12-16T23:59:00.000Z";
    const hits = Array.from({ length: 20 }, (_, d) => new Date(Date.UTC(2026, 11, 16 + d, 14))).filter((now) => {
      const { from, to } = reminderWindow(now);
      return started >= from && started < to;
    });
    expect(hits.map((d) => d.toISOString().slice(0, 10))).toEqual(["2026-12-27"]);
  });

  it("límite de cuentas por plan, y nunca la cuenta de otro usuario", async () => {
    await send([exec("buy", 1, 100), exec("buy", 1, 100, { account: "APEX-2" })]);
    expect((await link(OTHER_ACCOUNT)).status).toBe(404);
    expect((await link(ACCOUNT)).status).toBe(200);
    expect((await link(ACCOUNT_2, "APEX-2")).status).toBe(403);
    await setPlan("pro");
    expect((await link(ACCOUNT, "APEX-2")).status).toBe(409);
    expect((await link(ACCOUNT_2, "APEX-2")).status).toBe(200);
  });

  it("errores claros: 413 por tamaño, 422 por datos y 429 por exceso", async () => {
    expect((await send(Array.from({ length: 201 }, () => exec("buy", 1, 100)))).status).toBe(413);
    expect((await send([exec("buy", 1, 100, { orderId: "x".repeat(300_000) })])).status).toBe(413);
    const bad = await send([exec("buy", 1, 100), exec("buy", 0, 100)]);
    expect(bad.status).toBe(422);
    expect((await bad.json()).details[0].path).toEqual(["executions", 1, "quantity"]);
    await query("update sync_tokens set window_start = now(), window_count = 60");
    expect((await send([exec("buy", 1, 100)])).status).toBe(429);
    await query("update sync_tokens set window_start = now() - interval '2 minutes'");
    expect((await send([exec("buy", 1, 100)])).status).toBe(200);
  });

  it("borrar un trade lo quita del balance, conserva las ejecuciones y no reaparece", async () => {
    const batch = [exec("buy", 1, 100), exec("sell", 1, 110)];
    await send(batch);
    await link(ACCOUNT);
    await query("delete from trades");
    await send(batch);
    expect(await results()).toEqual([]);
    expect(await query("select id from broker_executions")).toHaveLength(2);
    const [account] = await query<{ current_balance: string }>("select current_balance from accounts where id = $1", [ACCOUNT]);
    expect(Number(account.current_balance)).toBe(50000);
  });

  it("editar un trade sincronizado: 403 si toca datos de la plataforma, sin tocar nada", async () => {
    await send([exec("buy", 1, 100), exec("sell", 1, 110)]);
    await link(ACCOUNT);
    const [trade] = await query<{ id: string }>("select id from trades");
    const res = await editTrade(
      new NextRequest(url, { method: "PATCH", body: JSON.stringify({ result: 500, notes: "x" }) }),
      params(trade.id)
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "SYNCED_TRADE_READ_ONLY", fields: ["result"] });
    expect(await query("select result::float, notes from trades")).toEqual([{ result: 19, notes: null }]);
  });

  it("ni con acceso directo a la base el usuario falsifica un trade, reinicia la prueba o lee tokens", async () => {
    await send([exec("buy", 1, 100), exec("sell", 1, 110)]);
    await link(ACCOUNT);
    await h.db!.exec("set role authenticated");
    try {
      await expect(query("update trades set result = 9999")).rejects.toThrow("SYNCED_TRADE_READ_ONLY");
      await query("update trades set notes = 'my note', source = 'manual'");
      await query("update profiles set sync_trial_started_at = null where id = $1", [USER]);
      await query(
        "insert into trades (user_id, account_id, instrument_id, trade_date, contracts, side, result, source) select user_id, account_id, instrument_id, trade_date, 1, 'long', 5, 'ninjatrader' from trades"
      );
      await expect(query("select * from sync_tokens")).rejects.toThrow("permission denied");
      await expect(query("select * from use_sync_token('x')")).rejects.toThrow("permission denied");
      await expect(query("select ingest_broker_executions($1, 'x', '[]')", [USER])).rejects.toThrow("permission denied");
    } finally {
      await h.db!.exec("reset role");
    }
    expect(await query("select source, notes from trades order by result")).toEqual([
      { source: "manual", notes: null },
      { source: "ninjatrader", notes: "my note" },
    ]);
    const [profile] = await query<{ sync_trial_started_at: Date | null }>("select sync_trial_started_at from profiles where id = $1", [USER]);
    expect(profile.sync_trial_started_at).not.toBeNull();
  });
});
