import { z } from 'zod';

export const receivedPaymentSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(1, 'Indique a parcela.').max(120),
  amount: z.number().finite().positive('O valor deve ser superior a zero.').refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 0.000001, 'Use no máximo duas casas decimais.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique uma data válida.').refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v, 'Indique uma data válida.'),
});
export type ReceivedPayment = z.infer<typeof receivedPaymentSchema>;
export function readReceivedPayments(value: unknown): ReceivedPayment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(v => { const parsed = receivedPaymentSchema.safeParse(v); return parsed.success ? [parsed.data] : []; });
}
export function receivedBalance(total: number, payments: ReceivedPayment[]) {
  const received = payments.reduce((sum, p) => sum + Math.round(p.amount * 100), 0);
  return { received: received / 100, remaining: Math.max(0, Math.round(total * 100) - received) / 100 };
}