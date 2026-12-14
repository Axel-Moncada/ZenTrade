-- 027_rls_hardening.sql — hallazgos del E2E del 2026-11-22
-- Ejecutar en Supabase (SQL Editor). Es idempotente.

-- ── 1. Límite de cuentas por plan también en la base de datos ───────────────
-- Antes solo lo validaba POST /api/accounts. Un usuario Free podía crear una
-- 2.ª cuenta llamando directo a la API REST de Supabase con su JWT (RLS lo permitía).
-- Debe coincidir con ACCOUNT_LIMITS en lib/lemonsqueezy/get-user-plan.ts:
--   free 1 · starter 2 · pro y zenmode sin límite.
create or replace function public.enforce_account_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan  text;
  v_limit integer;
  v_count integer;
begin
  -- Service role (webhooks, admin, SQL editor) no tiene límite
  if auth.uid() is null then
    return new;
  end if;

  -- Plan de mayor jerarquía entre las suscripciones activas (igual que getUserPlan)
  select s.plan_key into v_plan
  from public.subscriptions s
  where s.user_id = new.user_id
    and s.status in ('active', 'on_trial')
  order by case s.plan_key
             when 'zenmode' then 3
             when 'pro' then 2
             when 'starter' then 1
             else 0
           end desc
  limit 1;

  v_limit := case coalesce(v_plan, 'free')
               when 'free' then 1
               when 'starter' then 2
               else null
             end;

  if v_limit is null then
    return new;
  end if;

  -- Serializa inserciones concurrentes del mismo usuario
  perform pg_advisory_xact_lock(hashtext('account_limit:' || new.user_id::text));

  select count(*) into v_count from public.accounts where user_id = new.user_id;

  if v_count >= v_limit then
    raise exception 'PLAN_LIMIT_REACHED: your plan allows % account(s)', v_limit
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_account_limit() from anon, authenticated, public;

drop trigger if exists accounts_enforce_plan_limit on public.accounts;
create trigger accounts_enforce_plan_limit
  before insert on public.accounts
  for each row execute function public.enforce_account_limit();

-- ── 2. instrument_specs: tabla compartida, solo lectura para los usuarios ────
-- Cualquier usuario logueado podía editar tick_size / tick_value de todos.
-- Los símbolos nuevos del import CSV ahora se crean con service role
-- (app/api/trades/import/route.ts).
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'instrument_specs'
  loop
    execute format('drop policy if exists %I on public.instrument_specs', pol.policyname);
  end loop;
end $$;

alter table public.instrument_specs enable row level security;

create policy "instrument_specs_read_all"
  on public.instrument_specs
  for select
  to anon, authenticated
  using (true);

create policy "instrument_specs_service_role_all"
  on public.instrument_specs
  for all
  to service_role
  using (true)
  with check (true);

revoke insert, update, delete, truncate on public.instrument_specs from anon, authenticated;

-- ── Verificación ─────────────────────────────────────────────────────────────
-- select policyname, cmd, roles from pg_policies where tablename = 'instrument_specs';
-- select tgname from pg_trigger where tgrelid = 'public.accounts'::regclass and not tgisinternal;

-- ── 3. GA4: client_id y session_id guardados al iniciar el checkout ─────────
-- Permiten enviar `purchase` desde el servidor (Measurement Protocol) cuando el
-- pago se activa por webhook. Ver lib/analytics/measurement-protocol.ts.
alter table public.profiles add column if not exists ga_client_id  text check (char_length(ga_client_id)  <= 100);
alter table public.profiles add column if not exists ga_session_id text check (char_length(ga_session_id) <= 40);
