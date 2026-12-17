import { useState } from 'react';
import { Wrench, Package, Plus, Trash2, Check } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';
import { Textarea } from '@/components/ui/textarea';
import { hasDetails, type ServiceDetails } from '@/lib/quoteLayout';
import { cn } from '@/lib/utils';
import { ServiceDetailPresetBar, useDetailPresets } from './ServiceDetailPresets';

interface MaterialItem { id: string; name: string; quantity: number; unit: string; unitPrice: number; }
interface ServiceItem { id: string; name: string; description: string; pricePerHour: number; hours: number; materials: MaterialItem[]; details?: ServiceDetails; }
interface QuoteTemplate { id: string; name: string; unit: string | null; default_price: number | null; }

interface ServicesSectionProps {
  services: ServiceItem[];
  templates: QuoteTemplate[];
  subtotal: number;
  expanded: boolean;
  onToggle: () => void;
  onAddService: () => void;
  onRemoveService: (id: string) => void;
  onUpdateService: (id: string, field: keyof Omit<ServiceItem, 'id' | 'materials'>, value: string | number) => void;
  onAddMaterial: (serviceId: string) => void;
  onRemoveMaterial: (serviceId: string, materialId: string) => void;
  onUpdateMaterial: (serviceId: string, materialId: string, field: keyof MaterialItem, value: string | number) => void;
  onAddTemplateAsMaterial: (serviceId: string, template: QuoteTemplate) => void;
  showDetails?: boolean;
  onUpdateDetails?: (serviceId: string, field: keyof ServiceDetails, value: string) => void;
  onSetDetails?: (serviceId: string, details: ServiceDetails) => void;
  userId?: string;
}

const fmt = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

const DETAIL_FIELDS = [
  ['framing', 'Enquadramento', 'Ex: Remoção integral dos elementos existentes...'],
  ['objective', 'Objetivo', 'Ex: Libertar a divisão para a nova instalação...'],
  ['steps', 'Etapas do processo (uma por linha)', 'Proteção de pavimentos\nDesmontagem de móveis'],
  ['specs', 'Especificações (uma por linha)', 'Tampo 38 mm resistente à humidade'],
] as const;

interface DetailBoxProps {
  svc: ServiceItem;
  presets: ReturnType<typeof useDetailPresets>['presets'];
  onSavePreset: ReturnType<typeof useDetailPresets>['save'];
  onRemovePreset: ReturnType<typeof useDetailPresets>['remove'];
  /** Abre por defeito quando o modelo é «Detalhado» e o serviço já tem detalhe. */
  openByDefault: boolean;
  onUpdateDetails?: (serviceId: string, field: keyof ServiceDetails, value: string) => void;
  onSetDetails?: (serviceId: string, details: ServiceDetails) => void;
}

/** «+ Detalhe técnico · opcional»: caixa inline no web, Sheet no mobile. Os detalhes guardam-se sempre. */
function ServiceDetailBox({ svc, presets, onSavePreset, onRemovePreset, openByDefault, onUpdateDetails, onSetDetails }: DetailBoxProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(openByDefault);
  const filled = hasDetails(svc.details);
  if (!onUpdateDetails) return null;

  const fields = (
    <div className="grid gap-3 md:grid-cols-2">
      {DETAIL_FIELDS.map(([k, label, ph]) => (
        <div key={k}>
          <Label htmlFor={`svc-${k}-${svc.id}`}>{label}</Label>
          <Textarea
            id={`svc-${k}-${svc.id}`}
            rows={k === 'steps' || k === 'specs' ? 4 : 3}
            placeholder={ph}
            value={svc.details?.[k] || ''}
            onChange={(e) => onUpdateDetails(svc.id, k, e.target.value)}
          />
        </div>
      ))}
    </div>
  );

  const presetBar = onSetDetails && (
    <ServiceDetailPresetBar
      serviceName={svc.name}
      details={svc.details}
      presets={presets}
      onApply={(d) => onSetDetails(svc.id, d)}
      onSave={onSavePreset}
      onRemove={onRemovePreset}
    />
  );

  return (
    <div className="border-t pt-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn('gap-2 px-2', filled && 'text-success-soft-foreground')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {filled ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        Detalhe técnico <span className="font-normal text-muted-foreground">· {filled ? 'preenchido' : 'opcional'}</span>
      </Button>

      {!isMobile && open && (
        <div className="mt-3 space-y-3 rounded-lg bg-primary/5 p-4">
          {presetBar}
          {fields}
        </div>
      )}

      {isMobile && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-lg">
            <SheetHeader>
              <SheetTitle className="text-h3">Detalhe técnico{svc.name ? ` · ${svc.name}` : ''}</SheetTitle>
            </SheetHeader>
            <div className="mt-4 space-y-3">
              {presetBar}
              {fields}
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => onSetDetails?.(svc.id, {})} disabled={!filled}>
                  Limpar
                </Button>
                <Button type="button" className="h-11 flex-1" onClick={() => setOpen(false)}>
                  Guardar detalhe
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function ServicesSection({
  services,
  templates,
  subtotal,
  expanded,
  onToggle,
  onAddService,
  onRemoveService,
  onUpdateService,
  onAddMaterial,
  onRemoveMaterial,
  onUpdateMaterial,
  onAddTemplateAsMaterial,
  showDetails,
  onUpdateDetails,
  onSetDetails,
  userId,
}: ServicesSectionProps) {
  const { presets, save, remove } = useDetailPresets(userId);
  const serviceLabor = (s: ServiceItem) => s.pricePerHour * s.hours;
  const serviceMats = (s: ServiceItem) => s.materials.reduce((a, m) => a + m.quantity * m.unitPrice, 0);
  const serviceTotal = (s: ServiceItem) => serviceLabor(s) + serviceMats(s);

  return (
    <CollapsibleSection
      icon={Wrench}
      title="Serviços e materiais"
      id="servicos"
      summary={subtotal > 0 ? fmt(subtotal) : undefined}
      open={expanded}
      onToggle={onToggle}
    >
      <div className="space-y-6">
        {services.map((svc, idx) => (
          <div key={svc.id} className="border rounded-lg p-4 space-y-4 bg-muted/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold"><Wrench className="h-4 w-4" /> Serviço {idx + 1}</div>
              {services.length > 1 && (
                <Button variant="ghost" size="icon" onClick={() => onRemoveService(svc.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_140px_140px] md:items-end">
              <div className="min-w-0">
                <Label htmlFor={`svc-name-${svc.id}`}>Serviço</Label>
                <Input id={`svc-name-${svc.id}`} value={svc.name} placeholder="Ex: Pintura Interior" onChange={(e) => onUpdateService(svc.id, 'name', e.target.value)} />
              </div>
              <div className="min-w-0 md:col-start-3 md:row-start-1">
                <Label htmlFor={`svc-price-${svc.id}`}>Preço por Hora (€)</Label>
                <Input id={`svc-price-${svc.id}`} type="number" min={0} step={0.01} value={svc.pricePerHour} onChange={(e) => onUpdateService(svc.id, 'pricePerHour', Number(e.target.value))} />
              </div>
              <div className="min-w-0 md:col-start-2 md:row-start-1">
                <Label htmlFor={`svc-hours-${svc.id}`}>Horas Aproximadas</Label>
                <Input id={`svc-hours-${svc.id}`} type="number" min={0.5} step={0.5} value={svc.hours} onChange={(e) => onUpdateService(svc.id, 'hours', Number(e.target.value))} />
              </div>
              <div className="min-w-0 md:col-span-3">
                <Label htmlFor={`svc-desc-${svc.id}`}>Descrição</Label>
                <Input id={`svc-desc-${svc.id}`} value={svc.description} onChange={(e) => onUpdateService(svc.id, 'description', e.target.value)} />
              </div>
            </div>
            <ServiceDetailBox
              svc={svc}
              presets={presets}
              onSavePreset={save}
              onRemovePreset={remove}
              openByDefault={!!showDetails && hasDetails(svc.details)}
              onUpdateDetails={onUpdateDetails}
              onSetDetails={onSetDetails}
            />
            <div className="text-right text-sm text-muted-foreground">
              Mão de obra: <span className="font-medium text-foreground">{fmt(serviceLabor(svc))}</span>
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center gap-2 mb-3">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Materiais</span>
              </div>

              {templates.length > 0 && (
                <div className="mb-3">
                  <Label className="text-muted-foreground text-xs mb-2 block">Adicionar template:</Label>
                  <div className="flex flex-wrap gap-2">
                    {templates.map((t) => (
                      <Button key={t.id} variant="outline" size="sm" onClick={() => onAddTemplateAsMaterial(svc.id, t)}>
                        + {t.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {svc.materials.map((mat) => (
                <div key={mat.id} className="grid grid-cols-12 gap-2 items-end mb-2">
                  <div className="col-span-12 md:col-span-4">
                    <Label htmlFor={`mat-name-${mat.id}`} className="text-xs">Material</Label>
                    <Input id={`mat-name-${mat.id}`} value={mat.name} onChange={(e) => onUpdateMaterial(svc.id, mat.id, 'name', e.target.value)} />
                  </div>
                  <div className="col-span-3 md:col-span-2">
                    <Label htmlFor={`mat-qty-${mat.id}`} className="text-xs">Qtd.</Label>
                    <Input id={`mat-qty-${mat.id}`} type="number" min={0} step={0.01} value={mat.quantity} onChange={(e) => onUpdateMaterial(svc.id, mat.id, 'quantity', Number(e.target.value))} />
                  </div>
                  <div className="col-span-3 md:col-span-2">
                    <Label htmlFor={`mat-unit-${mat.id}`} className="text-xs">Un.</Label>
                    <Input id={`mat-unit-${mat.id}`} value={mat.unit} onChange={(e) => onUpdateMaterial(svc.id, mat.id, 'unit', e.target.value)} />
                  </div>
                  <div className="col-span-4 md:col-span-3">
                    <Label htmlFor={`mat-price-${mat.id}`} className="text-xs">Preço Un. (€)</Label>
                    <Input id={`mat-price-${mat.id}`} type="number" min={0} step={0.01} value={mat.unitPrice} onChange={(e) => onUpdateMaterial(svc.id, mat.id, 'unitPrice', Number(e.target.value))} />
                  </div>
                  <div className="col-span-2 md:col-span-1 flex justify-end">
                    <Button variant="ghost" size="icon" onClick={() => onRemoveMaterial(svc.id, mat.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}

              <Button variant="outline" size="sm" onClick={() => onAddMaterial(svc.id)} className="gap-2 mt-2">
                <Plus className="h-4 w-4" /> Adicionar Material
              </Button>
            </div>

            <div className="text-right text-sm font-semibold">
              Total Serviço {idx + 1}: <span className="text-primary">{fmt(serviceTotal(svc))}</span>
            </div>
          </div>
        ))}
        <Button variant="outline" onClick={onAddService} className="w-full gap-2">
          <Plus className="h-4 w-4" /> Adicionar Serviço
        </Button>
      </div>
    </CollapsibleSection>
  );
}
