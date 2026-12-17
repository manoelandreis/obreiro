import { describe, expect, it } from 'vitest';
import { computeReceivables, computeTracking, periodRange, type OverviewQuote } from './quoteOverview';

const now = new Date(2026, 11, 17); // 17 dez 2026

const q = (over: Partial<OverviewQuote>): OverviewQuote => ({
  status: 'rascunho',
  created_at: new Date(2026, 11, 3).toISOString(),
  sent_at: null,
  viewed_at: null,
  total: 100,
  ...over,
});

describe('periodRange', () => {
  it('cobre o mês atual, o passado, 3 meses e o ano', () => {
    expect(periodRange('month', now)).toEqual({ start: new Date(2026, 11, 1), end: new Date(2027, 0, 1) });
    expect(periodRange('last_month', now)).toEqual({ start: new Date(2026, 10, 1), end: new Date(2026, 11, 1) });
    expect(periodRange('3months', now)).toEqual({ start: new Date(2026, 9, 1), end: new Date(2027, 0, 1) });
    expect(periodRange('year', now)).toEqual({ start: new Date(2026, 0, 1), end: new Date(2027, 0, 1) });
  });
});

describe('computeTracking', () => {
  const range = periodRange('month', now);
  const quotes = [
    q({ status: 'rascunho' }),
    q({ status: 'enviado', sent_at: '2026-12-04T10:00:00Z' }),
    q({ status: 'visto', sent_at: '2026-12-04T10:00:00Z', viewed_at: '2026-12-05T10:00:00Z' }),
    q({ status: 'aceite', sent_at: '2026-12-04T10:00:00Z', viewed_at: '2026-12-05T10:00:00Z', total: 500 }),
    q({ status: 'enviado', created_at: new Date(2026, 5, 1).toISOString(), sent_at: '2026-06-02T10:00:00Z' }),
  ];

  it('conta só os orçamentos criados no período', () => {
    const t = computeTracking(quotes, range);
    expect(t.created).toBe(4);
    expect(t.sent).toBe(3);
    expect(t.viewed).toBe(2);
    expect(t.accepted).toBe(1);
    expect(t.awaiting).toBe(1);
  });

  it('calcula percentagens sobre o total e sobre os enviados', () => {
    const t = computeTracking(quotes, range);
    expect(t.sentPct).toBe(75);
    expect(t.viewedPct).toBe(67);
    expect(t.acceptedPct).toBe(33);
  });

  it('não divide por zero', () => {
    const t = computeTracking([], range);
    expect(t.sentPct).toBe(0);
    expect(t.viewedPct).toBe(0);
  });
});

describe('computeReceivables', () => {
  it('soma aprovados e orçamentos em aberto', () => {
    const range = periodRange('month', now);
    const r = computeReceivables(
      [
        q({ status: 'aceite', total: 500, payments_received: [{ index: 0, amount: 250, paid_at: '' }] }),
        q({ status: 'aceite', total: '250.5' }),
        q({ status: 'enviado', total: 80, payments_received: [{ index: 0, amount: 80, paid_at: '' }] }),
        q({ status: 'enviado', total: 100 }),
        q({ status: 'visto', total: 40 }),
        q({ status: 'rascunho', total: 999 }),
      ],
      range,
    );
    expect(r.approved).toBe(750.5);
    expect(r.open).toBe(220);
    expect(r.received).toBe(250);
  });
});
