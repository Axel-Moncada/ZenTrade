-- T2.5 (Bloque 2, 2026-12-14): origen del registro. Completa la atribución de 025 con el
-- sitio que trajo la visita (solo el host, sin la URL ni la búsqueda) y el idioma del navegador.
-- Se llenan una sola vez al completar el registro (lib/analytics/save-signup-attribution.ts).
-- No toca RLS. Aplicar ANTES del deploy: sin estas columnas fallan el guardado de la atribución y los hitos.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referrer         TEXT CHECK (char_length(referrer)         <= 100);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS browser_language TEXT CHECK (char_length(browser_language) <= 20);

-- T2.6: hitos del embudo, una sola vez por usuario (lib/analytics/milestones.ts).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_login_at   TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_account_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_trade_at   TIMESTAMPTZ;

-- Los usuarios que ya existen no generan eventos nuevos: se marcan con la fecha real si se conoce
UPDATE profiles p SET first_login_at = coalesce(u.last_sign_in_at, now())
  FROM auth.users u
 WHERE u.id = p.id AND p.first_login_at IS NULL AND u.last_sign_in_at IS NOT NULL;

UPDATE profiles p SET first_account_at = a.first_at
  FROM (SELECT user_id, min(created_at) AS first_at FROM accounts GROUP BY user_id) a
 WHERE a.user_id = p.id AND p.first_account_at IS NULL;

UPDATE profiles p SET first_trade_at = t.first_at
  FROM (SELECT user_id, min(created_at) AS first_at FROM trades GROUP BY user_id) t
 WHERE t.user_id = p.id AND p.first_trade_at IS NULL;
