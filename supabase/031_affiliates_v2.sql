-- 031 — Bloque A (2026-12-16): programa de afiliados con link ?ref=, regalo de ZenMode y comisiones.
-- Ejecutar en Supabase (SQL Editor) ANTES de desplegar. Es idempotente y no borra datos.
-- No cambia políticas RLS existentes.

-- ── A1. affiliate_codes pasa a ser la tabla de afiliados ────────────────────
ALTER TABLE public.affiliate_codes ALTER COLUMN code DROP NOT NULL; -- los afiliados nuevos usan slug
ALTER TABLE public.affiliate_codes ALTER COLUMN commission_percent SET DEFAULT 30;

ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS slug              TEXT;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS email             TEXT;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS paypal_email      TEXT;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS channel_url       TEXT;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS audience          TEXT;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS commission_months INTEGER NOT NULL DEFAULT 12 CHECK (commission_months BETWEEN 1 AND 120);
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS trial_days        INTEGER NOT NULL DEFAULT 30 CHECK (trial_days BETWEEN 7 AND 90);
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS activated_at      TIMESTAMPTZ;
ALTER TABLE public.affiliate_codes ADD COLUMN IF NOT EXISTS status            TEXT;

-- Los códigos de descuento viejos (p. ej. OSCAR, de prueba) quedan pausados; no se borran
UPDATE public.affiliate_codes SET status = 'paused', is_active = false WHERE status IS NULL;
ALTER TABLE public.affiliate_codes ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.affiliate_codes ALTER COLUMN status SET NOT NULL;

ALTER TABLE public.affiliate_codes DROP CONSTRAINT IF EXISTS affiliate_codes_status_check;
ALTER TABLE public.affiliate_codes ADD CONSTRAINT affiliate_codes_status_check
  CHECK (status IN ('pending', 'active', 'paused'));
ALTER TABLE public.affiliate_codes DROP CONSTRAINT IF EXISTS affiliate_codes_slug_check;
ALTER TABLE public.affiliate_codes ADD CONSTRAINT affiliate_codes_slug_check
  CHECK (slug IS NULL OR slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$');
ALTER TABLE public.affiliate_codes DROP CONSTRAINT IF EXISTS affiliate_codes_active_needs_slug;
ALTER TABLE public.affiliate_codes ADD CONSTRAINT affiliate_codes_active_needs_slug
  CHECK (status <> 'active' OR slug IS NOT NULL);

CREATE UNIQUE INDEX IF NOT EXISTS uq_affiliate_codes_slug  ON public.affiliate_codes (slug);
CREATE UNIQUE INDEX IF NOT EXISTS uq_affiliate_codes_email ON public.affiliate_codes (lower(email));

-- ── A1. Quién refirió a cada usuario ────────────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by UUID;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_at TIMESTAMPTZ;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_referred_by_fkey;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_referred_by_fkey
  FOREIGN KEY (referred_by) REFERENCES public.affiliate_codes(id);
CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON public.profiles (referred_by) WHERE referred_by IS NOT NULL;

-- El usuario puede editar su perfil, pero no a quién se le paga la comisión
CREATE OR REPLACE FUNCTION public.protect_profile_referral()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.referred_by := NULL;
      NEW.referred_at := NULL;
    ELSE
      NEW.referred_by := OLD.referred_by;
      NEW.referred_at := OLD.referred_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_referral ON public.profiles;
CREATE TRIGGER trg_protect_profile_referral
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_referral();

-- ── A1/A4. Comisiones: una fila por pago de PayPal ──────────────────────────
-- 'approved' no lo escribe nadie todavía: la A5 tratará como aprobadas las 'pending' con available_at pasado.
CREATE TABLE IF NOT EXISTS public.affiliate_commissions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id            UUID NOT NULL REFERENCES public.affiliate_codes(id),
  user_id                 UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  paypal_transaction_id   TEXT NOT NULL UNIQUE,
  paypal_subscription_id  TEXT,
  amount_paid_cents       INTEGER NOT NULL CHECK (amount_paid_cents > 0),
  commission_cents        INTEGER NOT NULL CHECK (commission_cents >= 0),
  currency                TEXT NOT NULL DEFAULT 'USD',
  status                  TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'void')),
  payment_at              TIMESTAMPTZ NOT NULL,
  available_at            TIMESTAMPTZ NOT NULL,
  paid_at                 TIMESTAMPTZ,
  voided_at               TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_aff_commissions_affiliate ON public.affiliate_commissions (affiliate_id, status);
CREATE INDEX IF NOT EXISTS idx_aff_commissions_user      ON public.affiliate_commissions (user_id, payment_at);

-- Sin políticas: solo el service role (webhook y admin) lee y escribe
ALTER TABLE public.affiliate_commissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.affiliate_commissions FROM anon, authenticated;

-- ── A2. El middleware valida ?ref= sin el service role ──────────────────────
-- Devuelve solo lo que se muestra en público ("Invited by <name>").
CREATE OR REPLACE FUNCTION public.get_active_affiliate(p_slug TEXT)
RETURNS TABLE (name TEXT, trial_days INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.name, a.trial_days FROM public.affiliate_codes a
   WHERE a.slug = p_slug AND a.status = 'active';
$$;
REVOKE ALL ON FUNCTION public.get_active_affiliate(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_affiliate(TEXT) TO anon, authenticated, service_role;

-- Verificación:
-- select slug, name, status from public.affiliate_codes;
-- select * from public.affiliate_commissions order by created_at desc limit 20;
