-- 032 (2026-12-16): quien cancela conserva su plan hasta el final del período pagado.
-- Ejecutar en Supabase (SQL Editor) ANTES de desplegar. Es idempotente.
-- No cambia políticas RLS. El código anterior funciona igual con esta migración aplicada.

-- ── 1. Overrides manuales del admin ya retirados ────────────────────────────
-- Estaban en 'cancelled' con fecha futura. Pasan a 'expired' para que no recuperen el plan.
update public.subscriptions
   set status = 'expired', updated_at = now()
 where status = 'cancelled'
   and variant_id = 'manual_override';

-- ── 2. Límite de cuentas: misma regla que getUserPlan ───────────────────────
-- Igual que en la 027, más 'cancelled' con período vigente; una prueba vencida ya no cuenta.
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

  -- Plan de mayor jerarquía entre las suscripciones vigentes (igual que getUserPlan)
  select s.plan_key into v_plan
  from public.subscriptions s
  where s.user_id = new.user_id
    and (s.status = 'active'
         or (s.status in ('on_trial', 'cancelled') and s.current_period_end > now()))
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
