import { supabase } from '@/integrations/supabase/client';

export const DEFAULT_QUOTE_PREFIX = 'ORC';

export const cleanPrefix = (v?: string | null) =>
  (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || DEFAULT_QUOTE_PREFIX;

export const formatQuoteNumber = (prefix: string, year: number, seq: number) =>
  `${cleanPrefix(prefix)}-${year}-${String(seq).padStart(3, '0')}`;

/** Maior sequência já usada no ano nos números guardados em company_snapshot.quote_number. */
export function maxSequence(numbers: (string | null | undefined)[], year: number): number {
  let max = 0;
  for (const n of numbers) {
    const m = /^[A-Z0-9]+-(\d{4})-(\d+)$/.exec(n ?? '');
    if (m && Number(m[1]) === year) max = Math.max(max, Number(m[2]));
  }
  return max;
}

/** Próximo número do utilizador (RLS limita as consultas aos orçamentos dele). */
export async function nextQuoteNumber(prefix?: string | null, now = new Date()): Promise<string> {
  const year = now.getFullYear();
  const { data } = await supabase
    .from('app_quotes')
    .select('company_snapshot')
    .gte('created_at', `${year}-01-01T00:00:00Z`);
  const numbers = (data ?? []).map((r: any) => r.company_snapshot?.quote_number);
  return formatQuoteNumber(cleanPrefix(prefix), year, maxSequence(numbers, year) + 1);
}
