import { describe, expect, it } from 'vitest';
import { readReceivedPayments, receivedBalance, receivedPaymentSchema } from './paymentsReceived';
const payment = { id: 'd1047b90-b796-44ea-b0c0-9842873b84c3', label: 'Adiantamento', amount: 50, date: '2026-12-18' };
describe('pagamentos recebidos', () => {
  it('calcula recebido e saldo após uma parcela e após liquidação', () => {
    expect(receivedBalance(100, [payment])).toEqual({ received: 50, remaining: 50 });
    expect(receivedBalance(100, [payment, { ...payment, amount: 50 }])).toEqual({ received: 100, remaining: 0 });
  });
  it('calcula valores em cêntimos sem erros de precisão', () => {
    expect(receivedBalance(0.3, [{ ...payment, amount: 0.1 }, { ...payment, amount: 0.2 }])).toEqual({ received: 0.3, remaining: 0 });
  });
  it('rejeita valores não positivos, frações de cêntimo e datas impossíveis', () => {
    for (const amount of [0, -1, Infinity, 1.234]) expect(receivedPaymentSchema.safeParse({ ...payment, amount }).success).toBe(false);
    expect(receivedPaymentSchema.safeParse({ ...payment, date: '2026-02-30' }).success).toBe(false);
  });
  it('aceita ausência de histórico e nunca mostra dívida negativa após edição', () => {
    expect(readReceivedPayments(null)).toEqual([]);
    expect(receivedBalance(40, [payment])).toEqual({ received: 50, remaining: 0 });
  });
});