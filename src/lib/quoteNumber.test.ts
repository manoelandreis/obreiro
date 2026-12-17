import { describe, expect, it } from 'vitest';
import { cleanPrefix, formatQuoteNumber, maxSequence } from './quoteNumber';

describe('quoteNumber', () => {
  it('formata com zeros à esquerda', () => {
    expect(formatQuoteNumber('orc', 2026, 7)).toBe('ORC-2026-007');
  });
  it('limpa o prefixo', () => {
    expect(cleanPrefix(' a-b c!! ')).toBe('ABC');
    expect(cleanPrefix('')).toBe('ORC');
  });
  it('usa a maior sequência do ano', () => {
    expect(maxSequence(['ORC-2026-003', 'ORC-2026-010', 'ORC-2025-099', null, 'lixo'], 2026)).toBe(10);
    expect(maxSequence([], 2026)).toBe(0);
  });
});
