import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, Plus, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MobileSheetSelect, type SheetSelectOption } from '@/components/app/MobileSheetSelect';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';
import { supabase } from '@/integrations/supabase/client';
import {
  PAYMENT_PRESETS, presetById, expandInstallments, totalPercent,
  createEmptyTemplate,
  type PaymentPreset, type PaymentTerms, type CustomPaymentTemplate,
} from '@/lib/paymentTerms';
import { VAT_OPTIONS, type VatRegime } from '@/lib/vat';

interface PaymentSectionProps {
  total: number;
  paymentTerms: PaymentTerms;
  onPaymentTermsChange: (terms: PaymentTerms) => void;
  paymentTemplates: CustomPaymentTemplate[];
  onPaymentTemplatesChange: (templates: CustomPaymentTemplate[]) => void;
  selectedPaymentKey: string;
  onSelectedPaymentKeyChange: (key: string) => void;
  expanded: boolean;
  onToggle: () => void;
  userId?: string;
  vatRegime: VatRegime;
  onVatRegimeChange: (v: VatRegime) => void;
  /** IBAN e MB WAY vêm das Definições; aqui só se mostram. */
  iban?: string;
  mbway?: string;
  /** Mostrar «Guardar como padrão nas Definições» (primeiro orçamento da conta). */
  showSaveDefault?: boolean;
  saveAsDefault?: boolean;
  onSaveAsDefaultChange?: (v: boolean) => void;
}

const fmt = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export function PaymentSection({
  total,
  paymentTerms,
  onPaymentTermsChange,
  paymentTemplates,
  onPaymentTemplatesChange,
  selectedPaymentKey,
  onSelectedPaymentKeyChange,
  expanded,
  onToggle,
  userId,
  vatRegime,
  onVatRegimeChange,
  iban = '',
  mbway = '',
  showSaveDefault = false,
  saveAsDefault = true,
  onSaveAsDefaultChange,
}: PaymentSectionProps) {
  const [openNewPayment, setOpenNewPayment] = useState(false);
  const [paymentDraft, setPaymentDraft] = useState<CustomPaymentTemplate | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);

  const summaryLabel = paymentTerms.installments.map((i) => `${i.percent}%`).join(' + ');

  const handleValueChange = (v: string) => {
    if (v === '__new') {
      setPaymentDraft(createEmptyTemplate('Novo modelo'));
      setOpenNewPayment(true);
      return;
    }
    setOpenNewPayment(false);
    setPaymentDraft(null);
    if (v.startsWith('tpl:')) {
      const tpl = paymentTemplates.find((t) => t.id === v.slice(4));
      if (tpl) {
        onSelectedPaymentKeyChange(v);
        onPaymentTermsChange({ preset: 'custom', installments: tpl.installments.map((i) => ({ ...i })) });
      }
      return;
    }
    const p = presetById(v as PaymentPreset);
    onSelectedPaymentKeyChange(p.id);
    onPaymentTermsChange({ preset: p.id, installments: p.installments.map((i) => ({ ...i })) });
  };

  const handleSaveTemplate = async () => {
    if (!paymentDraft) return;
    const name = paymentDraft.name.trim();
    if (paymentTemplates.some((t) => t.name.trim().toLowerCase() === name.toLowerCase())) {
      toast.error('Já existe um modelo com esse nome.');
      return;
    }
    const cleaned: CustomPaymentTemplate = { ...paymentDraft, name };
    const nextTpls = [...paymentTemplates, cleaned];
    setSavingPayment(true);
    const { error } = userId ? await supabase
      .from('app_user_settings')
      .upsert({ user_id: userId, payment_term_templates: nextTpls } as any, { onConflict: 'user_id' }) : { error: null };
    setSavingPayment(false);
    if (error) {
      toast.error('Erro a guardar modelo.');
      return;
    }
    onPaymentTemplatesChange(nextTpls);
    onPaymentTermsChange({ preset: 'custom', installments: cleaned.installments.map((i) => ({ ...i })) });
    onSelectedPaymentKeyChange(`tpl:${cleaned.id}`);
    setOpenNewPayment(false);
    setPaymentDraft(null);
  };

  return (
    <>
      <CollapsibleSection
        icon={Wallet}
        title="Pagamento"
        summary={summaryLabel}
        open={expanded}
        onToggle={onToggle}
      >
        <div className="space-y-4">
          <div>
            <Label>Quando é pago</Label>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Quando é pago">
              {([
                ['100_end', 'Tudo no fim'],
                ['50_50', '50% + 50%'],
                ['30_70', '30% + 70%'],
                ['__new', 'Personalizado'],
              ] as const).map(([key, label]) => {
                const active = key === '__new'
                  ? openNewPayment || selectedPaymentKey === 'custom' || selectedPaymentKey.startsWith('tpl:')
                  : !openNewPayment && selectedPaymentKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleValueChange(key)}
                    className={cn(
                      'h-9 rounded-full border px-4 text-sm font-medium transition-colors',
                      active ? 'border-primary bg-accent-soft text-accent-soft-foreground' : 'border-border bg-card hover:bg-muted/40',
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Outros modelos</Label>
            <MobileSheetSelect
              value={openNewPayment ? '__new' : selectedPaymentKey}
              onChange={handleValueChange}
              title="Modelo de pagamento"
              options={[
                ...paymentTemplates.map<SheetSelectOption>((t) => ({ value: `tpl:${t.id}`, label: t.name })),
                ...PAYMENT_PRESETS.filter((p) => p.id !== 'custom').map<SheetSelectOption>((p, i) => ({
                  value: p.id,
                  label: p.label,
                  dividerBefore: i === 0 && paymentTemplates.length > 0,
                })),
                { value: '__new', label: '+ Novo modelo personalizado', primary: true, dividerBefore: true },
              ]}
            />
          </div>
          <div>
            <Label>Taxa de IVA</Label>
            <MobileSheetSelect
              value={vatRegime}
              onChange={(v) => onVatRegimeChange(v as VatRegime)}
              title="Taxa de IVA"
              options={VAT_OPTIONS.map<SheetSelectOption>((o) => ({ value: o.value, label: o.label }))}
            />
            {VAT_OPTIONS.find((o) => o.value === vatRegime)?.note && (
              <p className="text-xs text-muted-foreground mt-1">{VAT_OPTIONS.find((o) => o.value === vatRegime)?.note}</p>
            )}
          </div>
          </div>

          {!openNewPayment && <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Pré-visualização</div>
            <div className="space-y-1">
              {expandInstallments(paymentTerms, total, new Date()).map((p, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_7rem] items-center gap-3 text-sm">
                  <span className="truncate">{p.label} <span className="text-muted-foreground">({p.percent}%)</span></span>
                  <span className="font-semibold text-primary text-right">{fmt(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>}
          {!openNewPayment && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="quote-mbway">MB WAY</Label>
                  <Input id="quote-mbway" value={mbway} readOnly placeholder="Sem número definido" className="bg-muted/40" />
                </div>
                <div>
                  <Label htmlFor="quote-iban">IBAN</Label>
                  <Input id="quote-iban" value={iban} readOnly placeholder="Sem IBAN definido" className="bg-muted/40" />
                </div>
              </div>
              {userId && !iban.trim() && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft p-3 text-destructive-soft-foreground">
                  <div className="text-sm">
                    <p className="font-semibold">Falta o IBAN</p>
                    <p>Sem ele, o cliente não sabe para onde transferir.</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/settings/pagamentos">Adicionar IBAN</Link>
                  </Button>
                </div>
              )}
              {showSaveDefault && (
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox checked={saveAsDefault} onCheckedChange={(v) => onSaveAsDefaultChange?.(v === true)} />
                  Guardar como padrão nas Definições
                </label>
              )}
            </div>
          )}
          {openNewPayment && paymentDraft && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="payment-model-name" className="text-xs">Nome do modelo</Label>
                <Input
                  id="payment-model-name"
                  value={paymentDraft.name}
                  placeholder="Ex.: 30% adiantamento + 70% à entrega"
                  onChange={(e) => setPaymentDraft({ ...paymentDraft, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                {paymentDraft.installments.map((i, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_2rem] sm:grid-cols-[minmax(0,1fr)_5rem_7rem_2rem] gap-2 items-end">
                    <div className="col-span-3 sm:col-span-1">
                      <Label htmlFor={`payment-label-${idx}`} className="text-xs">Descrição</Label>
                      <Input id={`payment-label-${idx}`} value={i.label} onChange={(e) => {
                        const next = [...paymentDraft.installments];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setPaymentDraft({ ...paymentDraft, installments: next });
                      }} />
                    </div>
                    <div>
                      <Label htmlFor={`payment-percent-${idx}`} className="text-xs">%</Label>
                      <Input id={`payment-percent-${idx}`} type="number" min={0} max={100} value={i.percent} onChange={(e) => {
                        const next = [...paymentDraft.installments];
                        next[idx] = { ...next[idx], percent: Number(e.target.value) };
                        setPaymentDraft({ ...paymentDraft, installments: next });
                      }} />
                    </div>
                    <div>
                      <Label htmlFor={`payment-days-${idx}`} className="text-xs">Dias após aceitação</Label>
                      <Input id={`payment-days-${idx}`} type="number" min={0} value={i.due_offset_days} onChange={(e) => {
                        const next = [...paymentDraft.installments];
                        next[idx] = { ...next[idx], due_offset_days: Number(e.target.value) };
                        setPaymentDraft({ ...paymentDraft, installments: next });
                      }} />
                    </div>
                    <div className="flex justify-end">
                      {paymentDraft.installments.length > 1 && (
                        <Button variant="ghost" size="icon" aria-label={`Remover parcela ${idx + 1}`} onClick={() => {
                          const next = paymentDraft.installments.filter((_, n) => n !== idx);
                          setPaymentDraft({ ...paymentDraft, installments: next });
                        }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="gap-2" onClick={() => {
                  setPaymentDraft({
                    ...paymentDraft,
                    installments: [...paymentDraft.installments, { label: `Parcela ${paymentDraft.installments.length + 1}`, percent: 0, due_offset_days: 30 }],
                  });
                }}>
                  <Plus className="h-4 w-4" /> Adicionar parcela
                </Button>
                {totalPercent({ preset: 'custom', installments: paymentDraft.installments }) !== 100 && (
                  <p className="text-xs text-destructive">
                    Soma das percentagens: {totalPercent({ preset: 'custom', installments: paymentDraft.installments })}% (deve ser 100%).
                  </p>
                )}
              </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => { setOpenNewPayment(false); setPaymentDraft(null); }} disabled={savingPayment}>
              Cancelar
            </Button>
            <Button
              disabled={savingPayment || !paymentDraft || !paymentDraft.name.trim() || totalPercent({ preset: 'custom', installments: paymentDraft?.installments ?? [] }) !== 100}
              onClick={handleSaveTemplate}
            >
              {savingPayment ? 'A guardar...' : 'Adicionar e selecionar'}
            </Button>
          </div>
            </div>
          )}
        </div>
      </CollapsibleSection>
    </>
  );
}
