import { useEffect, useState } from 'react';
import { Briefcase } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChoiceChip } from '@/components/app/ChoiceChip';
import { SectionHeader } from '@/components/app/SectionHeader';
import { CLIENT_TYPES, TEAM_SIZES, TRADES_MAIN, TRADES_MORE, toggleIn } from '@/lib/onboardingOptions';

/**
 * Áreas de trabalho, equipa e tipo de clientes. As colunas são novas (passo 10): se ainda
 * não existirem na base de dados, o cartão não aparece e nada falha.
 */
export function BusinessProfileCard() {
  const { user } = useAppAuth();
  const [available, setAvailable] = useState(false);
  const [trades, setTrades] = useState<string[]>([]);
  const [tradesOther, setTradesOther] = useState('');
  const [teamSize, setTeamSize] = useState('');
  const [clientTypes, setClientTypes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from('app_user_settings')
      .select('trades, trades_other, team_size, client_types' as any)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return; // colunas ainda não existem
        const d = (data as any) ?? {};
        setTrades(Array.isArray(d.trades) ? d.trades : []);
        setTradesOther(d.trades_other ?? '');
        setTeamSize(d.team_size ?? '');
        setClientTypes(Array.isArray(d.client_types) ? d.client_types : []);
        setAvailable(true);
      });
  }, [user]);

  if (!available) return null;

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('app_user_settings')
      .upsert(
        {
          user_id: user.id,
          trades,
          trades_other: tradesOther.trim() || null,
          team_size: teamSize || null,
          client_types: clientTypes,
        } as any,
        { onConflict: 'user_id' },
      );
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Perfil atualizado.');
  };

  return (
    <section className="space-y-6 rounded-lg border border-border bg-card p-4 md:p-6">
      <SectionHeader icon={Briefcase} title="O seu trabalho" description="Ajuda-nos a sugerir serviços e modelos. Não aparece nos orçamentos." />

      <div className="space-y-2">
        <Label>Áreas de trabalho</Label>
        <div className="flex flex-wrap gap-2">
          {[...TRADES_MAIN, ...TRADES_MORE].map((t) => (
            <ChoiceChip key={t.value} label={t.label} selected={trades.includes(t.value)} onClick={() => setTrades(toggleIn(trades, t.value))} />
          ))}
        </div>
        <Input value={tradesOther} onChange={(e) => setTradesOther(e.target.value)} placeholder="Outra profissão" className="max-w-sm" />
      </div>

      <div className="space-y-2">
        <Label>Trabalha sozinho ou em equipa?</Label>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {TEAM_SIZES.map((o) => (
            <ChoiceChip key={o.value} role="radio" label={o.label} selected={teamSize === o.value} onClick={() => setTeamSize(o.value)} />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Trabalha sobretudo para…</Label>
        <div className="flex flex-wrap gap-2">
          {CLIENT_TYPES.map((o) => (
            <ChoiceChip key={o.value} label={o.label} selected={clientTypes.includes(o.value)} onClick={() => setClientTypes(toggleIn(clientTypes, o.value))} />
          ))}
        </div>
      </div>

      <Button onClick={save} disabled={saving} size="sm">{saving ? 'A guardar...' : 'Guardar perfil'}</Button>
    </section>
  );
}
