-- 034 (2026-12-16): origen de cada prueba de ZenMode (T10.2, primeros 10 pagos).
-- Ejecutar en Supabase (SQL Editor) ANTES de correr scripts/reactivate-users.ts. Es idempotente.
-- No cambia políticas RLS ni borra datos. El código anterior funciona igual con esta migración aplicada.
-- 'reactivation' = cuentas antiguas a las que Axel escribe a mano: no entran en los correos de la prueba.

alter table public.trial_grants add column if not exists source text not null default 'signup';

alter table public.trial_grants drop constraint if exists trial_grants_source_check;
alter table public.trial_grants add constraint trial_grants_source_check check (source in ('signup', 'reactivation'));

-- Verificación: debe devolver 1
select count(*) from information_schema.columns
 where table_schema = 'public' and table_name = 'trial_grants' and column_name = 'source';
