-- T2.3 (Bloque 2, 2026-12-14): marcar cuentas bot sin borrarlas, para excluirlas de las métricas.
-- No toca RLS. Solo agrega una columna en profiles y una función que la recalcula.
--
-- Criterio de "bot sospechoso" (tareas SEO/GEO, T2.3):
--   registrada desde el 29-nov-2026, sin nombre, sin confirmar el email y sin ningún login,
--   y con más de 48 h de antigüedad (para no marcar a una persona que aún no abre el email).

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_suspected_bot BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.refresh_suspected_bots()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  marked integer;
BEGIN
  -- Quien confirmó, inició sesión o puso nombre deja de ser sospechoso
  UPDATE public.profiles p
     SET is_suspected_bot = false
    FROM auth.users u
   WHERE u.id = p.id
     AND p.is_suspected_bot
     AND (u.email_confirmed_at IS NOT NULL
          OR u.last_sign_in_at IS NOT NULL
          OR coalesce(trim(p.full_name), '') <> '');

  UPDATE public.profiles p
     SET is_suspected_bot = true
    FROM auth.users u
   WHERE u.id = p.id
     AND NOT p.is_suspected_bot
     AND u.created_at >= '2026-11-29'
     AND u.created_at < now() - interval '48 hours'
     AND u.email_confirmed_at IS NULL
     AND u.last_sign_in_at IS NULL
     AND coalesce(trim(p.full_name), '') = '';

  SELECT count(*) INTO marked FROM public.profiles WHERE is_suspected_bot;
  RETURN marked;
END;
$$;

-- Solo el servidor (service role) la ejecuta: desde el panel de métricas del admin
REVOKE ALL ON FUNCTION public.refresh_suspected_bots() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_suspected_bots() TO service_role;

SELECT public.refresh_suspected_bots();

-- ─── Consulta documentada: usuarios reales ─────────────────────────────────────
-- SELECT
--   count(*)                                              AS usuarios_totales,
--   count(*) FILTER (WHERE p.is_suspected_bot)            AS bots_sospechosos,
--   count(*) FILTER (WHERE NOT p.is_suspected_bot)        AS usuarios_reales,
--   count(*) FILTER (WHERE NOT p.is_suspected_bot
--                      AND u.email_confirmed_at IS NOT NULL) AS reales_confirmados
-- FROM public.profiles p
-- JOIN auth.users u ON u.id = p.id;
