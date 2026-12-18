import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readReceivedPayments, receivedBalance, receivedPaymentSchema, type ReceivedPayment } from '@/lib/paymentsReceived';
import { expandInstallments, type PaymentTerms } from '@/lib/paymentTerms';
import { toast } from 'sonner';

const euro = (n: number) => n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
export function ReceivedPaymentsCard({ quoteId, userId, total, value, terms, onSaved }: { quoteId: string; userId: string; total: number; value: unknown; terms: PaymentTerms; onSaved: () => void }) {
  const payments = readReceivedPayments(value);
  const balance = receivedBalance(total, payments);
  const parts = expandInstallments(terms, total, null);
  const [label, setLabel] = useState(parts[0]?.label || 'Pagamento');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => { const today = new Date(); return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`; });
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (next: ReceivedPayment[]) => {
      // Compare-and-swap avoids overwriting a payment recorded in another tab.
      const { data, error } = await supabase.from('app_quotes').update({ payments_received: next }).eq('id', quoteId).eq('user_id', userId).eq('payments_received', JSON.stringify(value ?? [])).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('O orçamento mudou. Atualize a página e tente novamente.');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['app_quotes'] });
      void queryClient.invalidateQueries({ queryKey: ['app_quote', quoteId] });
      setAmount(''); toast.success('Pagamentos atualizados.'); onSaved();
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível guardar o pagamento.'),
  });
  const add = () => {
    const parsed = receivedPaymentSchema.safeParse({ id: crypto.randomUUID(), label, amount: Number(amount.replace(',', '.')), date });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    save.mutate([...payments, parsed.data]);
  };
  return <Card><CardContent className="p-4 space-y-4">
    <h2 className="font-semibold">Pagamentos recebidos</h2>
    <p className="text-xs text-muted-foreground">Registo manual para seu controlo. Não cobra o cliente nem aparece no link público ou no PDF.</p>
    <div className="flex flex-wrap gap-6 text-sm"><span>Recebido: <strong>{euro(balance.received)}</strong></span><span>Por receber: <strong className="text-accent">{euro(balance.remaining)}</strong></span></div>
    {payments.map(p => <div key={p.id} className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
      <span className="flex-1">{p.label} · {new Date(`${p.date}T12:00:00`).toLocaleDateString('pt-PT')}</span><strong>{euro(p.amount)}</strong>
      <Button variant="ghost" size="sm" disabled={save.isPending} onClick={() => { if (window.confirm('Eliminar este registo de pagamento?')) save.mutate(payments.filter(item => item.id !== p.id)); }}>Eliminar</Button>
    </div>)}
    <div className="grid sm:grid-cols-3 gap-3">
      <div><Label htmlFor="received-label">Parcela</Label><Input id="received-label" list="received-parts" value={label} onChange={e => setLabel(e.target.value)} maxLength={120} /><datalist id="received-parts">{parts.map((p, i) => <option key={i} value={p.label} />)}</datalist></div>
      <div><Label htmlFor="received-amount">Valor recebido (€)</Label><Input id="received-amount" inputMode="decimal" placeholder="0,00" value={amount} onChange={e => setAmount(e.target.value)} /></div>
      <div><Label htmlFor="received-date">Data do pagamento</Label><Input id="received-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
    </div>
    <Button variant="accent" size="sm" disabled={save.isPending} onClick={add}>{save.isPending ? 'A guardar...' : 'Registar pagamento'}</Button>
  </CardContent></Card>;
}