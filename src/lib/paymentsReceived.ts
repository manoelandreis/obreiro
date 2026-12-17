export interface ReceivedPayment {
  /** Posição da parcela em payment_terms.installments. */
  index: number;
  /** Valor efetivamente recebido (EUR). */
  amount: number;
  /** Quando foi marcada como recebida (ISO). */
  paid_at: string;
}

/** Lê o JSON da base de dados de forma tolerante (coluna em falta, null ou lixo → lista vazia). */
export function parseReceived(value: unknown): ReceivedPayment[] {
  if (!Array.isArray(value)) return [];
  const out: ReceivedPayment[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const index = Number(r.index);
    const amount = Number(r.amount);
    if (!Number.isInteger(index) || index < 0 || !Number.isFinite(amount)) continue;
    out.push({ index, amount, paid_at: typeof r.paid_at === 'string' ? r.paid_at : '' });
  }
  return out;
}

export function receivedTotal(list: ReceivedPayment[]): number {
  return Math.round(list.reduce((a, p) => a + p.amount, 0) * 100) / 100;
}

export function findReceived(list: ReceivedPayment[], index: number): ReceivedPayment | undefined {
  return list.find((p) => p.index === index);
}

/** Marca ou desmarca uma parcela. Devolve uma lista nova, ordenada por parcela. */
export function toggleReceived(
  list: ReceivedPayment[],
  index: number,
  amount: number,
  now: Date = new Date(),
): ReceivedPayment[] {
  if (findReceived(list, index)) return list.filter((p) => p.index !== index);
  return [...list, { index, amount, paid_at: now.toISOString() }].sort((a, b) => a.index - b.index);
}
