import { useEffect, useState } from 'react';
import { LayoutTemplate } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/app/SectionHeader';
import { QUOTE_LAYOUTS, parseLayout, type QuoteLayout } from '@/lib/quoteLayout';
import { cn } from '@/lib/utils';

/** «Modelo por defeito»: guarda default_layout (coluna criada no passo 10; o cartão esconde-se se não existir). */
export function DefaultLayoutCard() {
  const { user } = useAppAuth();
  const [available, setAvailable] = useState(false);
  const [layout, setLayout] = useState<QuoteLayout>('classic');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from('app_user_settings')
      .select('default_layout' as any)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        setLayout(parseLayout((data as any)?.default_layout));
        setAvailable(true);
      });
  }, [user]);

  if (!available) return null;

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('app_user_settings')
      .upsert({ user_id: user.id, default_layout: layout } as any, { onConflict: 'user_id' });
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Modelo por defeito atualizado.');
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 md:p-6">
      <SectionHeader icon={LayoutTemplate} title="Modelo por defeito" description="Cada orçamento novo abre com este modelo." />
      <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Modelo por defeito">
        {QUOTE_LAYOUTS.map((o) => {
          const active = layout === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setLayout(o.value)}
              className={cn(
                'rounded-lg border p-4 text-left transition-colors',
                active ? 'border-primary bg-accent-soft ring-1 ring-primary' : 'border-border hover:bg-muted/40',
              )}
            >
              <div className="text-sm font-semibold">{o.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{o.description}</p>
            </button>
          );
        })}
      </div>
      <Button onClick={save} disabled={saving} size="sm">{saving ? 'A guardar...' : 'Guardar modelo'}</Button>
    </section>
  );
}
