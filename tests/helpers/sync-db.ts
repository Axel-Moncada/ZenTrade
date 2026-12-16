import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Postgres en memoria con la migración 033 real sobre una versión reducida de las tablas y los
 * triggers de balance y resumen diario de producción (consultados en Supabase el 2026-12-16).
 */
const BASE_SCHEMA = `
create role anon; create role authenticated; create role service_role;
create table profiles (id uuid primary key, email text, timezone text, referred_by uuid);
create table subscriptions (user_id uuid, plan_key text, status text, current_period_end timestamptz);
create table accounts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, name text,
  starting_balance numeric not null default 50000, manual_adjustments numeric default 0,
  current_balance numeric not null default 50000, updated_at timestamptz default now());
create table instrument_specs (
  id uuid primary key default gen_random_uuid(), symbol varchar not null unique, name varchar not null,
  tick_size numeric not null, tick_value numeric not null, category varchar not null);
insert into instrument_specs (symbol, name, tick_size, tick_value, category) values
  ('MNQ', 'Micro Nasdaq', 0.25, 0.5, 'indices'), ('ES', 'S&P 500', 0.25, 12.5, 'indices');
create table trades (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  instrument_id uuid not null references instrument_specs(id) on delete restrict,
  trade_date date not null, contracts integer not null check (contracts > 0),
  side varchar not null check (side in ('long', 'short')), result numeric not null, exit_reason varchar,
  followed_plan boolean default true, emotions text[], notes text,
  entry_time varchar check (entry_time ~ '^\\d{2}:\\d{2}$'), exit_time varchar check (exit_time ~ '^\\d{2}:\\d{2}$'),
  created_at timestamptz not null default now());
create table email_unsubscribes (email text primary key);
create table daily_summaries (
  user_id uuid, account_id uuid, summary_date date, total_trades integer, net_pnl numeric, notes text,
  unique (user_id, account_id, summary_date));
create function update_account_balance() returns trigger language plpgsql as $$
declare a uuid := case when tg_op = 'DELETE' then old.account_id else new.account_id end;
begin
  update accounts set current_balance = starting_balance + coalesce(manual_adjustments, 0)
    + (select coalesce(sum(result), 0) from trades where account_id = a) where id = a;
  return null;
end $$;
create trigger trigger_update_account_balance after insert or delete or update of result, account_id on trades
  for each row execute function update_account_balance();
create function update_daily_summary() returns trigger language plpgsql as $$
declare r trades := case when tg_op = 'DELETE' then old else new end;
begin
  insert into daily_summaries (user_id, account_id, summary_date, total_trades, net_pnl)
  select r.user_id, r.account_id, r.trade_date, count(*)::integer, coalesce(sum(result), 0) from trades
   where user_id = r.user_id and account_id = r.account_id and trade_date = r.trade_date
  on conflict (user_id, account_id, summary_date)
  do update set total_trades = excluded.total_trades, net_pnl = excluded.net_pnl;
  delete from daily_summaries where user_id = r.user_id and account_id = r.account_id
    and summary_date = r.trade_date and total_trades = 0 and notes is null;
  return null;
end $$;
create trigger trigger_update_daily_summary after insert or delete or update on trades
  for each row execute function update_daily_summary();
grant select, insert, update, delete on profiles, trades, accounts, daily_summaries, instrument_specs to authenticated;
`;

export async function createSyncDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(BASE_SCHEMA);
  const migration = readFileSync("supabase/033_broker_sync.sql", "utf8");
  await db.exec(migration);
  await db.exec(migration); // debe poder ejecutarse dos veces
  return db;
}

type Row = Record<string, unknown>;
interface DbError {
  message: string;
  code?: string;
}
interface Result {
  data: unknown;
  error: DbError | null;
  count: number | null;
}

const param = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);

/** La parte de supabase-js que usa lib/sync, traducida a SQL. */
class Query implements PromiseLike<Result> {
  private columns = "*";
  private head = false;
  private filters: string[] = [];
  private params: unknown[] = [];
  private orders: string[] = [];
  private page = "";
  private write: { kind: "insert" | "update" | "delete"; rows: Row[]; conflict?: string } | null = null;
  private one: "no" | "maybe" | "single" = "no";

  constructor(private db: () => PGlite, private table: string) {}

  private bind(v: unknown) {
    this.params.push(param(v));
    return `$${this.params.length}`;
  }
  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    this.columns = columns;
    this.head = !!opts?.head;
    return this;
  }
  eq(c: string, v: unknown) { this.filters.push(`${c} = ${this.bind(v)}`); return this; }
  neq(c: string, v: unknown) { this.filters.push(`${c} <> ${this.bind(v)}`); return this; }
  gte(c: string, v: unknown) { this.filters.push(`${c} >= ${this.bind(v)}`); return this; }
  lt(c: string, v: unknown) { this.filters.push(`${c} < ${this.bind(v)}`); return this; }
  is(c: string, _v: null) { this.filters.push(`${c} is null`); return this; }
  not(c: string, _op: string, _v: null) { this.filters.push(`${c} is not null`); return this; }
  in(c: string, v: readonly unknown[]) { this.filters.push(`${c} = any(${this.bind([...v])})`); return this; }
  order(c: string, opts?: { ascending?: boolean }) { this.orders.push(`${c} ${opts?.ascending === false ? "desc" : "asc"}`); return this; }
  range(from: number, to: number) { this.page = ` limit ${to - from + 1} offset ${from}`; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  single() { this.one = "single"; return this; }
  insert(rows: Row | Row[]) { this.write = { kind: "insert", rows: [rows].flat() }; return this; }
  upsert(rows: Row[], opts: { onConflict: string }) { this.write = { kind: "insert", rows, conflict: opts.onConflict }; return this; }
  delete() { this.write = { kind: "delete", rows: [] }; return this; }
  update(row: Row) { this.write = { kind: "update", rows: [row] }; return this; }

  private sql(): string {
    const where = () => (this.filters.length ? ` where ${this.filters.join(" and ")}` : "");
    if (this.write?.kind === "delete") return `delete from ${this.table}${where()} returning ${this.columns}`;
    if (this.write?.kind === "update") {
      const set = Object.entries(this.write.rows[0]).map(([k, v]) => `${k} = ${this.bind(v)}`).join(", ");
      return `update ${this.table} set ${set}${where()} returning ${this.columns}`;
    }
    if (this.write) {
      const keys = Object.keys(this.write.rows[0]);
      const values = this.write.rows.map((r) => `(${keys.map((k) => this.bind(r[k])).join(", ")})`).join(", ");
      const conflict = this.write.conflict ? ` on conflict (${this.write.conflict}) do nothing` : "";
      return `insert into ${this.table} (${keys.join(", ")}) values ${values}${conflict} returning ${this.columns}`;
    }
    const order = this.orders.length ? ` order by ${this.orders.join(", ")}` : "";
    return `select ${this.head ? "count(*)::integer as n" : this.columns} from ${this.table}${where()}${order}${this.page}`;
  }

  private async run(): Promise<Result> {
    try {
      const { rows } = await this.db().query<Row>(this.sql(), this.params);
      if (this.head) return { data: null, error: null, count: Number(rows[0].n) };
      // Las fechas llegan como texto, igual que en la API de Supabase
      const plain = rows.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]))
      );
      return { data: this.one === "no" ? plain : (plain[0] ?? null), error: null, count: null };
    } catch (e) {
      const err = e as DbError;
      return { data: null, error: { message: err.message, code: err.code }, count: null };
    }
  }
  then<A = Result, B = never>(ok?: ((r: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, fail);
  }
}

export function fakeSupabase(db: () => PGlite) {
  return {
    from: (table: string) => new Query(db, table),
    rpc: async (fn: string, args: Row) => {
      const names = Object.keys(args);
      const call = `${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")})`;
      try {
        const values = names.map((n) => (Array.isArray(args[n]) ? JSON.stringify(args[n]) : args[n]));
        const { rows } = await db().query<Row>(`select * from ${call}`, values);
        return { data: fn in (rows[0] ?? {}) ? rows[0][fn] : rows, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    },
  };
}
