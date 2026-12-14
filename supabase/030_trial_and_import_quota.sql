-- 030 — Bloque 3 (2026-12-14): 7 días de ZenMode al registrarse (T3.3b) y tope de import CSV (T3.3a).
-- Ejecutar en Supabase (SQL Editor) ANTES de desplegar. Es idempotente.
-- No toca políticas RLS existentes. Crea dos tablas nuevas con RLS activo y sin políticas:
-- solo el service role (API routes) las lee y escribe.

-- ── 1. Una prueba de ZenMode por email ──────────────────────────────────────
-- Se guarda el hash del email normalizado (sin +etiqueta y, en Gmail, sin puntos),
-- no el email. Si la cuenta se borra, el registro queda: la prueba no se reinicia.
CREATE TABLE IF NOT EXISTS public.trial_grants (
  email_hash  TEXT PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  plan_key    TEXT NOT NULL DEFAULT 'zenmode',
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at     TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.trial_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trial_grants FROM anon, authenticated;

-- ── 2. Contador mensual de trades importados por CSV ────────────────────────
CREATE TABLE IF NOT EXISTS public.import_usage (
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month            DATE NOT NULL,  -- primer día del mes (UTC)
  trades_imported  INTEGER NOT NULL DEFAULT 0 CHECK (trades_imported >= 0),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, month)
);

ALTER TABLE public.import_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.import_usage FROM anon, authenticated;

-- Reserva hasta p_requested trades del cupo del mes de forma atómica.
-- Devuelve cuántos se concedieron (0 si el cupo está agotado).
CREATE OR REPLACE FUNCTION public.consume_import_quota(
  p_user_id UUID, p_month DATE, p_requested INTEGER, p_limit INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used    INTEGER;
  v_granted INTEGER;
BEGIN
  IF p_requested <= 0 OR p_limit <= 0 THEN
    RETURN 0;
  END IF;

  INSERT INTO public.import_usage (user_id, month, trades_imported)
  VALUES (p_user_id, p_month, 0)
  ON CONFLICT (user_id, month) DO NOTHING;

  SELECT trades_imported INTO v_used
    FROM public.import_usage
   WHERE user_id = p_user_id AND month = p_month
   FOR UPDATE;

  v_granted := LEAST(p_requested, GREATEST(p_limit - v_used, 0));

  IF v_granted > 0 THEN
    UPDATE public.import_usage
       SET trades_imported = trades_imported + v_granted, updated_at = now()
     WHERE user_id = p_user_id AND month = p_month;
  END IF;

  RETURN v_granted;
END;
$$;

-- Devuelve cupo si la inserción de trades falló después de reservarlo.
CREATE OR REPLACE FUNCTION public.release_import_quota(
  p_user_id UUID, p_month DATE, p_count INTEGER
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.import_usage
     SET trades_imported = GREATEST(trades_imported - GREATEST(p_count, 0), 0), updated_at = now()
   WHERE user_id = p_user_id AND month = p_month;
$$;

REVOKE EXECUTE ON FUNCTION public.consume_import_quota(UUID, DATE, INTEGER, INTEGER) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_import_quota(UUID, DATE, INTEGER) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_import_quota(UUID, DATE, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_import_quota(UUID, DATE, INTEGER) TO service_role;

-- Verificación:
-- select * from public.trial_grants order by granted_at desc limit 20;
-- select * from public.import_usage order by updated_at desc limit 20;
-- Pruebas activas (sin bots):
-- select count(*) from public.subscriptions s join public.profiles p on p.id = s.user_id
--  where s.status = 'on_trial' and s.current_period_end > now() and not p.is_suspected_bot;
