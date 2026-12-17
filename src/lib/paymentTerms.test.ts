import { describe, expect, it } from 'vitest';
import { installmentsSummary, type PaymentTerms } from './paymentTerms';

const terms = (percents: number[]): PaymentTerms => ({
  preset: 'custom',
  installments: percents.map((percent, i) => ({ label: `Parcela ${i + 1}`, percent, due_offset_days: i * 30 })),
});

describe('installmentsSummary', () => {
  it('descreve pagamento único, parcelas iguais e parcelas diferentes', () => {
    expect(installmentsSummary(terms([100]))).toBe('Pagamento único');
    expect(installmentsSummary(terms([50, 50]))).toBe('2 parcelas de 50%');
    expect(installmentsSummary(terms([30, 70]))).toBe('2 parcelas');
  });
  it('devolve null sem condições', () => {
    expect(installmentsSummary(null)).toBeNull();
    expect(installmentsSummary(terms([]))).toBeNull();
  });
});
