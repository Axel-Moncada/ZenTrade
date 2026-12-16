-- 035 (2026-12-16): registro de los correos de la prueba de ZenMode (T10.1, primeros 10 pagos).
-- Ejecutar en Supabase (SQL Editor). Requiere la 034. Es idempotente y no cambia políticas RLS existentes.
-- Mientras no se aplique, no sale ningún correo de la secuencia.

create table if not exists public.trial_emails (
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind    text not null check (kind in ('e0', 'e3', 'e5', 'e7', 'e8')),
  sent_at timestamptz not null default now(),
  primary key (user_id, kind)  -- cada correo sale una sola vez por usuario
);

-- Sin políticas: solo el servidor (service role) lee y escribe
alter table public.trial_emails enable row level security;
revoke all on public.trial_emails from anon, authenticated;
grant all on public.trial_emails to service_role;

-- Cuántos se enviaron por tipo (al aplicarla por primera vez no devuelve filas):
select kind, count(*) as enviados, max(sent_at) as ultimo from public.trial_emails group by kind order by kind;
