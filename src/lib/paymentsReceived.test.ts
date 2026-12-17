import { describe, expect, it } from 'vitest';
import { parseReceived, receivedTotal, toggleReceived } from './paymentsReceived';

describe('paymentsReceived', () => {
  it('lê JSON inválido como lista vazia', () => {
    expect(parseReceived(null)).toEqual([]);
    expect(parseReceived(undefined)).toEqual([]);
    expect(parseReceived('x')).toEqual([]);
    expect(parseReceived([{ index: 'a', amount: 1 }, 3, null])).toEqual([]);
  });

  it('lê entradas válidas e ignora as inválidas', () => {
    const list = parseReceived([
      { index: 0, amount: 350.25, paid_at: '2026-12-17T10:00:00Z' },
      { index: -1, amount: 5 },
    ]);
    expect(list).toEqual([{ index: 0, amount: 350.25, paid_at: '2026-12-17T10:00:00Z' }]);
  });

  it('soma sem erros de vírgula flutuante', () => {
    expect(
      receivedTotal([
        { index: 0, amount: 0.1, paid_at: '' },
        { index: 1, amount: 0.2, paid_at: '' },
      ]),
    ).toBe(0.3);
  });

  it('marca e desmarca uma parcela', () => {
    const now = new Date('2026-12-17T10:00:00Z');
    const on = toggleReceived([], 1, 100, now);
    expect(on).toEqual([{ index: 1, amount: 100, paid_at: now.toISOString() }]);
    expect(toggleReceived(on, 1, 100, now)).toEqual([]);
  });
});
