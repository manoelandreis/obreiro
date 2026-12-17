-- Redesign dez/2026: campos extra das Definições (Empresa, Pagamentos, Orçamentos e PDF).
-- RLS inalterada (políticas «own settings ...» por user_id).
ALTER TABLE public.app_user_settings
  ADD COLUMN IF NOT EXISTS company_license text,
  ADD COLUMN IF NOT EXISTS company_postal_code text,
  ADD COLUMN IF NOT EXISTS company_city text,
  ADD COLUMN IF NOT EXISTS payment_holder text,
  ADD COLUMN IF NOT EXISTS payment_other text,
  ADD COLUMN IF NOT EXISTS default_signer text;
