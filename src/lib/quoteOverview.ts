import { parseReceived, receivedTotal } from '@/lib/paymentsReceived';

export type QuoteStatus = 'rascunho' | 'enviado' | 'visto' | 'aceite' | 'rejeitado' | 'expirado';

export type PeriodKey = 'month' | 'last_month' | '3months' | 'year';

export const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: 'month', label: 'Este mês' },
  { value: 'last_month', label: 'Mês passado' },
  { value: '3months', label: 'Últimos 3 meses' },
  { value: 'year', label: 'Este ano' },
];

/** Intervalo [start, end) do período escolhido. */
export function periodRange(period: PeriodKey, now: Date = new Date()): { start: Date; end: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case 'last_month':
      return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
    case '3months':
      return { start: new Date(y, m - 2, 1), end: new Date(y, m + 1, 1) };
    case 'year':
      return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
    case 'month':
    default:
      return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
  }
}

export interface OverviewQuote {
  status: QuoteStatus;
  created_at: string;
  sent_at: string | null;
  viewed_at: string | null;
  total: number | string;
  /** Parcelas recebidas (coluna payments_received); ausente se a coluna ainda não existir. */
  payments_received?: unknown;
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const inRange = (iso: string, range: { start: Date; end: Date }) => {
  const t = new Date(iso).getTime();
  return t >= range.start.getTime() && t < range.end.getTime();
};

const wasSent = (q: OverviewQuote) => q.sent_at != null || q.status !== 'rascunho';
const wasViewed = (q: OverviewQuote) =>
  q.viewed_at != null || q.status === 'visto' || q.status === 'aceite' || q.status === 'rejeitado';

/** Funil «do envio à resposta do cliente» para os orçamentos criados no período. */
export function computeTracking(quotes: OverviewQuote[], range: { start: Date; end: Date }) {
  const inPeriod = quotes.filter((q) => inRange(q.created_at, range));
  const sent = inPeriod.filter(wasSent);
  const viewed = sent.filter(wasViewed);
  const accepted = sent.filter((q) => q.status === 'aceite');
  const awaiting = sent.filter((q) => q.status === 'visto');
  return {
    created: inPeriod.length,
    sent: sent.length,
    viewed: viewed.length,
    accepted: accepted.length,
    awaiting: awaiting.length,
    sentPct: pct(sent.length, inPeriod.length),
    viewedPct: pct(viewed.length, sent.length),
    acceptedPct: pct(accepted.length, sent.length),
  };
}

/** Valores aprovados e em aberto para os orçamentos criados no período. */
export function computeReceivables(quotes: OverviewQuote[], range: { start: Date; end: Date }) {
  const inPeriod = quotes.filter((q) => inRange(q.created_at, range));
  const sum = (list: OverviewQuote[]) => list.reduce((a, q) => a + Number(q.total || 0), 0);
  const accepted = inPeriod.filter((q) => q.status === 'aceite');
  const approved = sum(accepted);
  // Nunca mais do que o aprovado, mesmo que um orçamento seja editado depois de receber.
  const received = Math.min(
    approved,
    accepted.reduce((a, q) => a + receivedTotal(parseReceived(q.payments_received)), 0),
  );
  return {
    approved,
    received: Math.round(received * 100) / 100,
    open: sum(inPeriod.filter((q) => q.status === 'enviado' || q.status === 'visto')),
  };
}
