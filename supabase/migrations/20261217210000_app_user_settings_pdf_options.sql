-- Redesign dez/2026: opções de apresentação do pagamento e numeração dos orçamentos.
-- RLS inalterada. Os valores são copiados para company_snapshot ao criar cada orçamento.
ALTER TABLE public.app_user_settings
  ADD COLUMN IF NOT EXISTS show_iban boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_mbway boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS payment_reference_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quote_number_prefix text NOT NULL DEFAULT 'ORC';
