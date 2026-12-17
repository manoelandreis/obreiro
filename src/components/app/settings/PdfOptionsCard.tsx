import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cleanPrefix, formatQuoteNumber, nextQuoteNumber } from '@/lib/quoteNumber';

/** Opções de pagamento no PDF (mostrar IBAN/MB WAY, referência). Esconde-se se as colunas não existirem. */
export function PaymentDisplayCard() {
  const { user } = useAppAuth();
  const [available, setAvailable] = useState(false);
  const [showIban, setShowIban] = useState(true);
  const [showMbway, setShowMbway] = useState(true);
  const [reference, setReference] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    void supabase.from('app_user_settings').select('show_iban, show_mbway, payment_reference_required' as any)
      .eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
        if (error) return;
        const d = (data as any) ?? {};
        setShowIban(d.show_iban ?? true); setShowMbway(d.show_mbway ?? true); setReference(!!d.payment_reference_required);
        setAvailable(true);
      });
  }, [user]);

  if (!available) return null;

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from('app_user_settings').upsert(
      { user_id: user.id, show_iban: showIban, show_mbway: showMbway, payment_reference_required: reference } as any,
      { onConflict: 'user_id' });
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Guardado. Aplica-se aos orçamentos novos.');
  };

  const rows: [string, boolean, (v: boolean) => void][] = [
    ['Mostrar IBAN no orçamento', showIban, setShowIban],
    ['Mostrar MB WAY no orçamento', showMbway, setShowMbway],
    ['Pedir a referência do orçamento na transferência', reference, setReference],
  ];
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 md:p-6">
      <h2 className="text-card-title">No orçamento</h2>
      {rows.map(([label, v, set]) => (
        <label key={label} className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={v} onCheckedChange={(c) => set(c === true)} /> {label}
        </label>
      ))}
      <Button size="sm" onClick={save} disabled={saving}>{saving ? 'A guardar...' : 'Guardar'}</Button>
    </section>
  );
}

/** Numeração: prefixo e próximo número. Esconde-se se a coluna não existir. */
export function NumberingCard() {
  const { user } = useAppAuth();
  const [available, setAvailable] = useState(false);
  const [prefix, setPrefix] = useState('ORC');
  const [next, setNext] = useState('');
  const [saving, setSaving] = useState(false);

  const refreshNext = (p: string) => { void nextQuoteNumber(p).then(setNext).catch(() => setNext(formatQuoteNumber(p, new Date().getFullYear(), 1))); };

  useEffect(() => {
    if (!user) return;
    void supabase.from('app_user_settings').select('quote_number_prefix' as any).eq('user_id', user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        const p = cleanPrefix((data as any)?.quote_number_prefix);
        setPrefix(p); setAvailable(true); refreshNext(p);
      });
  }, [user]);

  if (!available) return null;

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const p = cleanPrefix(prefix);
    const { error } = await supabase.from('app_user_settings').upsert({ user_id: user.id, quote_number_prefix: p } as any, { onConflict: 'user_id' });
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    setPrefix(p); refreshNext(p);
    toast.success('Numeração atualizada.');
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 md:p-6">
      <h2 className="text-card-title">Numeração</h2>
      <div className="space-y-1.5">
        <Label htmlFor="quote-prefix">Prefixo</Label>
        <Input id="quote-prefix" value={prefix} maxLength={8} className="max-w-[160px]" onChange={(e) => setPrefix(e.target.value.toUpperCase())} />
        {next && <p className="text-xs text-muted-foreground">O próximo será {next}</p>}
      </div>
      <Button size="sm" onClick={save} disabled={saving}>{saving ? 'A guardar...' : 'Guardar'}</Button>
    </section>
  );
}
