-- Redesign dez/2026, passo 10: dados do onboarding e modelo por defeito.
-- Só acrescenta colunas a app_user_settings; as políticas RLS existentes
-- («own settings select/insert/update/delete», por user_id) continuam a aplicar-se.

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

-- Contas que já existem não passam pelo onboarding:
-- 1) as que têm linha de definições ficam marcadas como concluídas;
UPDATE public.app_user_settings
   SET onboarding_completed_at = COALESCE(created_at, now())
 WHERE onboarding_completed_at IS NULL;

-- 2) as que nunca guardaram definições (sem linha) ganham uma linha já concluída.
INSERT INTO public.app_user_settings (user_id, onboarding_completed_at)
SELECT u.id, now()
  FROM auth.users u
 WHERE NOT EXISTS (SELECT 1 FROM public.app_user_settings s WHERE s.user_id = u.id);
