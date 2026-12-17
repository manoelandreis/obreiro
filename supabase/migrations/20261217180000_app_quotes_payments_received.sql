-- Pagamentos recebidos por orçamento (parcelas marcadas como recebidas).
-- Formato: [{ "index": 0, "amount": 350.25, "paid_at": "2026-12-17T10:00:00Z" }, ...]
-- «index» é a posição da parcela em payment_terms.installments; «amount» guarda o valor
-- efetivamente recebido, para o total não mudar se as condições de pagamento forem editadas.
-- A RLS existente de app_quotes (own quotes select/update) já cobre a coluna; get_public_quote
-- devolve só campos listados, por isso a coluna não é exposta no link público.
ALTER TABLE public.app_quotes
  ADD COLUMN IF NOT EXISTS payments_received jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.app_quotes.payments_received IS
  'Parcelas recebidas: [{index, amount, paid_at}]. Privado ao dono do orçamento.';
