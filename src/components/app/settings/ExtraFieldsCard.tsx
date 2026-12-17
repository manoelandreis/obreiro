import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface ExtraField { key: string; label: string; placeholder?: string; hint?: string }

/**
 * Campos de texto extra, guardados à parte (colunas da migração 20261217200000).
 * Se as colunas ainda não existirem, o cartão não aparece e nada falha.
 */
export function ExtraFieldsCard({ title, fields }: { title: string; fields: ExtraField[] }) {
  const { user } = useAppAuth();
  const [available, setAvailable] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const cols = fields.map((f) => f.key).join(', ');

  useEffect(() => {
    if (!user) return;
    void supabase.from('app_user_settings').select(cols as any).eq('user_id', user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        const d = (data as any) ?? {};
        setValues(Object.fromEntries(fields.map((f) => [f.key, d[f.key] ?? ''])));
        setAvailable(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, cols]);

  if (!available) return null;

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const patch = Object.fromEntries(fields.map((f) => [f.key, (values[f.key] ?? '').trim() || null]));
    const { error } = await supabase.from('app_user_settings').upsert({ user_id: user.id, ...patch } as any, { onConflict: 'user_id' });
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Guardado.');
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 md:p-6">
      <h2 className="text-card-title">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={`extra-${f.key}`}>{f.label}</Label>
            <Input id={`extra-${f.key}`} value={values[f.key] ?? ''} placeholder={f.placeholder}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
            {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
          </div>
        ))}
      </div>
      <Button size="sm" onClick={save} disabled={saving}>{saving ? 'A guardar...' : 'Guardar'}</Button>
    </section>
  );
}
