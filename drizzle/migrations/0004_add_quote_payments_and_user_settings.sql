-- 1) Pagamentos recebidos por orçamento
ALTER TABLE public.app_quotes
  ADD COLUMN IF NOT EXISTS payments_received jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.app_quotes.payments_received IS
  'Parcelas recebidas: [{index, amount, paid_at}]. Privado ao dono do orçamento.';

-- 2) Onboarding e modelo por defeito
ALTER TABLE public.app_user_settings
  ADD COLUMN IF NOT EXISTS default_layout text NOT NULL DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS team_size text,
  ADD COLUMN IF NOT EXISTS trades text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS trades_other text,
  ADD COLUMN IF NOT EXISTS client_types text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS current_tools text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS monthly_volume text,
  ADD COLUMN IF NOT EXISTS whatsapp_contact_optin boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_contact_optin_at timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

ALTER TABLE public.app_user_settings
  DROP CONSTRAINT IF EXISTS app_user_settings_default_layout_check;
ALTER TABLE public.app_user_settings
  ADD CONSTRAINT app_user_settings_default_layout_check
  CHECK (default_layout IN ('classic', 'detailed', 'executive'));

-- Contas que já existem não passam pelo onboarding
UPDATE public.app_user_settings
   SET onboarding_completed_at = COALESCE(created_at, now())
 WHERE onboarding_completed_at IS NULL;

INSERT INTO public.app_user_settings (user_id, onboarding_completed_at)
SELECT u.id, now()
  FROM auth.users u
 WHERE NOT EXISTS (SELECT 1 FROM public.app_user_settings s WHERE s.user_id = u.id);

-- 3) Campos extra das Definições
ALTER TABLE public.app_user_settings
  ADD COLUMN IF NOT EXISTS company_license text,
  ADD COLUMN IF NOT EXISTS company_postal_code text,
  ADD COLUMN IF NOT EXISTS company_city text,
  ADD COLUMN IF NOT EXISTS payment_holder text,
  ADD COLUMN IF NOT EXISTS payment_other text,
  ADD COLUMN IF NOT EXISTS default_signer text;

-- 4) Opções de pagamento no PDF e numeração
ALTER TABLE public.app_user_settings
  ADD COLUMN IF NOT EXISTS show_iban boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_mbway boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS payment_reference_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quote_number_prefix text NOT NULL DEFAULT 'ORC';