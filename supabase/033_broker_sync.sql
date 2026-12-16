-- 033 (2026-12-16): auto-sync con plataformas (NinjaTrader 8 primero).
-- Ejecutar en Supabase (SQL Editor) ANTES de desplegar. Es idempotente y no borra datos.
-- No cambia políticas RLS existentes. El código anterior funciona igual con esta migración aplicada.

-- ── 1. Tokens del Add-On (solo se guarda el hash) ───────────────────────────
create table if not exists public.sync_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  name         text not null,
  token_prefix text not null,
  token_hash   text not null unique,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz,
  window_start timestamptz,
  window_count integer not null default 0
);
create index if not exists idx_sync_tokens_user on public.sync_tokens (user_id);

-- ── 2. Cuentas de la plataforma y su cuenta ZenTrade ────────────────────────
create table if not exists public.external_account_links (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  source           text not null,
  external_account text not null,
  connection_name  text,
  is_sim           boolean not null default false,
  account_id       uuid references public.accounts(id) on delete set null,
  ignored          boolean not null default false,
  linked_at        timestamptz,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  unique (user_id, source, external_account)
);
-- Una cuenta ZenTrade recibe trades de una sola cuenta externa
create unique index if not exists uq_external_links_account
  on public.external_account_links (account_id) where account_id is not null;

-- ── 3. Ejecuciones tal como llegan ──────────────────────────────────────────
-- allocated_quantity: contratos ya usados en un trade u omitidos. Una ejecución que da vuelta
-- la posición se reparte entre dos trades, por eso no basta con trade_id.
create table if not exists public.broker_executions (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references public.profiles(id) on delete cascade,
  source             text not null,
  external_account   text not null,
  connection_name    text,
  is_sim             boolean not null default false,
  execution_id       text not null,
  order_id           text,
  instrument_raw     text not null,
  root_symbol        text not null,
  side               text not null check (side in ('buy', 'sell')),
  quantity           integer not null check (quantity > 0),
  price              numeric not null,
  commission         numeric not null default 0,
  point_value        numeric not null check (point_value > 0),
  tick_size          numeric not null check (tick_size > 0),
  position_after     integer,
  executed_at        timestamptz not null,
  raw                jsonb,
  trade_id           uuid references public.trades(id) on delete set null,
  allocated_quantity integer not null default 0,
  skip_reason        text,
  received_at        timestamptz not null default now(),
  is_open            boolean generated always as (allocated_quantity < quantity) stored,
  check (allocated_quantity between 0 and quantity),
  unique (user_id, source, external_account, execution_id)
);
create index if not exists idx_broker_exec_open
  on public.broker_executions (user_id, source, external_account, executed_at, id) where is_open;
create index if not exists idx_broker_exec_trade
  on public.broker_executions (trade_id) where trade_id is not null;

-- Sin políticas: solo el servidor (service role) lee y escribe; la app usa /api/sync/*
alter table public.sync_tokens            enable row level security;
alter table public.external_account_links enable row level security;
alter table public.broker_executions      enable row level security;
revoke all on public.sync_tokens, public.external_account_links, public.broker_executions from anon, authenticated;
grant all on public.sync_tokens, public.external_account_links, public.broker_executions to service_role;

-- ── 4. Origen y precios del trade ───────────────────────────────────────────
alter table public.trades add column if not exists source       text not null default 'manual';
alter table public.trades add column if not exists external_ref text[];
alter table public.trades add column if not exists entry_price  numeric;
alter table public.trades add column if not exists exit_price   numeric;
alter table public.trades add column if not exists commission   numeric;

-- Los datos que vienen de la plataforma no los cambia el usuario, ni siquiera directo contra Supabase
create or replace function public.protect_synced_trade()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.source := 'manual';
    new.external_ref := null;
    new.entry_price := null;
    new.exit_price := null;
    new.commission := null;
    return new;
  end if;
  new.source := old.source;
  new.external_ref := old.external_ref;
  new.entry_price := old.entry_price;
  new.exit_price := old.exit_price;
  new.commission := old.commission;
  if old.source <> 'manual' and
     (new.user_id, new.account_id, new.instrument_id, new.trade_date, new.contracts, new.side, new.result, new.entry_time, new.exit_time)
     is distinct from
     (old.user_id, old.account_id, old.instrument_id, old.trade_date, old.contracts, old.side, old.result, old.entry_time, old.exit_time)
  then
    raise exception 'SYNCED_TRADE_READ_ONLY' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_synced_trade on public.trades;
create trigger trg_protect_synced_trade
  before insert or update on public.trades
  for each row execute function public.protect_synced_trade();

-- ── 5. Inicio de la prueba de 14 días de auto-sync ──────────────────────────
alter table public.profiles add column if not exists sync_trial_started_at timestamptz;

create or replace function public.protect_profile_sync_trial()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.sync_trial_started_at := null;
    else
      new.sync_trial_started_at := old.sync_trial_started_at;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_profile_sync_trial on public.profiles;
create trigger trg_protect_profile_sync_trial
  before insert or update on public.profiles
  for each row execute function public.protect_profile_sync_trial();

-- ── 6. Token → usuario, con contador de peticiones por minuto ───────────────
create or replace function public.use_sync_token(p_hash text)
returns table (user_id uuid, requests integer)
language sql
security definer
set search_path = public
as $$
  update public.sync_tokens t
     set last_used_at = now(),
         window_count = case when t.window_start > now() - interval '1 minute' then t.window_count + 1 else 1 end,
         window_start = case when t.window_start > now() - interval '1 minute' then t.window_start else now() end
   where t.token_hash = p_hash and t.revoked_at is null
  returning t.user_id, t.window_count;
$$;

-- ── 7. Guardar un lote (reenviarlo no duplica nada) ─────────────────────────
create or replace function public.ingest_broker_executions(p_user_id uuid, p_source text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_accepted integer;
begin
  insert into public.external_account_links as l (user_id, source, external_account, connection_name, is_sim)
  select distinct on (r->>'external_account')
         p_user_id, p_source, r->>'external_account', r->>'connection_name', coalesce((r->>'is_sim')::boolean, false)
    from jsonb_array_elements(p_rows) r
   order by r->>'external_account'
  on conflict (user_id, source, external_account)
  do update set last_seen_at = now(), connection_name = coalesce(excluded.connection_name, l.connection_name);

  insert into public.broker_executions
    (user_id, source, external_account, connection_name, is_sim, execution_id, order_id, instrument_raw, root_symbol,
     side, quantity, price, commission, point_value, tick_size, position_after, executed_at, raw)
  select p_user_id, p_source, r->>'external_account', r->>'connection_name', coalesce((r->>'is_sim')::boolean, false),
         r->>'execution_id', r->>'order_id', r->>'instrument_raw', r->>'root_symbol',
         r->>'side', (r->>'quantity')::integer, (r->>'price')::numeric, coalesce((r->>'commission')::numeric, 0),
         (r->>'point_value')::numeric, (r->>'tick_size')::numeric, (r->>'position_after')::integer,
         (r->>'executed_at')::timestamptz, r->'raw'
    from jsonb_array_elements(p_rows) with ordinality as t(r, n)
   order by n
  on conflict (user_id, source, external_account, execution_id) do nothing;
  get diagnostics v_accepted = row_count;

  if v_accepted > 0 then
    update public.profiles set sync_trial_started_at = now()
     where id = p_user_id and sync_trial_started_at is null;
  end if;
  return v_accepted;
end;
$$;

-- ── 8. Registrar trades y marcar sus ejecuciones, todo o nada por trade ─────
-- p_items: [{ "trade": {...} | null, "skip": text | null, "fills": [{ "id", "from", "qty" }] }]
-- Si otra petición ya usó alguna de esas ejecuciones, ese elemento se omite.
create or replace function public.record_synced_trades(p_user_id uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item    jsonb;
  v_trade   jsonb;
  v_id      uuid;
  v_matched integer;
  v_created integer := 0;
begin
  for v_item in select value from jsonb_array_elements(p_items) loop
    perform 1 from public.broker_executions b
      where b.user_id = p_user_id
        and b.id in (select (f->>'id')::bigint from jsonb_array_elements(v_item->'fills') f)
      order by b.id
      for update;

    select count(*) into v_matched
      from jsonb_array_elements(v_item->'fills') f
      join public.broker_executions b on b.id = (f->>'id')::bigint
     where b.user_id = p_user_id
       and b.allocated_quantity = (f->>'from')::integer
       and b.allocated_quantity + (f->>'qty')::integer <= b.quantity;
    continue when v_matched = 0 or v_matched <> jsonb_array_length(v_item->'fills');

    v_id := null;
    v_trade := v_item->'trade';
    if jsonb_typeof(v_trade) = 'object' then
      insert into public.trades
        (user_id, account_id, instrument_id, trade_date, side, contracts, result, commission,
         entry_price, exit_price, entry_time, exit_time, followed_plan, source, external_ref)
      select p_user_id, a.id, (v_trade->>'instrument_id')::uuid, (v_trade->>'trade_date')::date, v_trade->>'side',
             (v_trade->>'contracts')::integer, (v_trade->>'result')::numeric, (v_trade->>'commission')::numeric,
             (v_trade->>'entry_price')::numeric, (v_trade->>'exit_price')::numeric,
             v_trade->>'entry_time', v_trade->>'exit_time', true, v_trade->>'source',
             array(select jsonb_array_elements_text(v_trade->'external_ref'))
        from public.accounts a
       where a.id = (v_trade->>'account_id')::uuid and a.user_id = p_user_id
      returning id into v_id;
      continue when v_id is null;
      v_created := v_created + 1;
    end if;

    update public.broker_executions b
       set allocated_quantity = b.allocated_quantity + (f->>'qty')::integer,
           trade_id = coalesce(v_id, b.trade_id),
           skip_reason = coalesce(v_item->>'skip', b.skip_reason)
      from jsonb_array_elements(v_item->'fills') f
     where b.id = (f->>'id')::bigint and b.user_id = p_user_id;
  end loop;
  return v_created;
end;
$$;

revoke all on function public.use_sync_token(text) from public, anon, authenticated;
revoke all on function public.ingest_broker_executions(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.record_synced_trades(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.use_sync_token(text) to service_role;
grant execute on function public.ingest_broker_executions(uuid, text, jsonb) to service_role;
grant execute on function public.record_synced_trades(uuid, jsonb) to service_role;

-- Verificación: debe devolver 3 tablas y 5 columnas
select (select count(*) from information_schema.tables
         where table_schema = 'public'
           and table_name in ('sync_tokens', 'external_account_links', 'broker_executions')) as tablas,
       (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'trades'
           and column_name in ('source', 'external_ref', 'entry_price', 'exit_price', 'commission')) as columnas;
