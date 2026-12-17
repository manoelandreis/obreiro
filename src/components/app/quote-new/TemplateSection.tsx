import { LayoutTemplate, Check, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';
import { cn } from '@/lib/utils';
import { QUOTE_LAYOUTS, type QuoteLayout } from '@/lib/quoteLayout';

// Public demo quotes showing each template as the client sees it.
const EXAMPLE_LINKS: Record<QuoteLayout, string> = {
  classic: '/q/0722d1c9-fe21-4d68-9e6f-c9289e0b7eae',
  detailed: '/q/6789c20f-307b-4fb5-86c9-a59ff55cd4e0',
  executive: '/q/0a1b2c3d-4e5f-4a6b-8c9d-0e1f2a3b4c5d',
};

interface Props {
  layout: QuoteLayout;
  onLayoutChange: (l: QuoteLayout) => void;
  /** Modelo definido nas Definições (se existir). */
  defaultLayout?: QuoteLayout | null;
  expanded: boolean;
  onToggle: () => void;
  /** Nº de serviços com nome mas sem detalhe técnico (só relevante no modelo «Detalhado»). */
  missingDetails: number;
  onShowServices: () => void;
  onFillWithAssistant: () => void;
  filling: boolean;
  canFill: boolean;
}

export function TemplateSection({
  layout, onLayoutChange, defaultLayout, expanded, onToggle,
  missingDetails, onShowServices, onFillWithAssistant, filling, canFill,
}: Props) {
  const current = QUOTE_LAYOUTS.find((o) => o.value === layout) ?? QUOTE_LAYOUTS[0];
  const def = QUOTE_LAYOUTS.find((o) => o.value === (defaultLayout ?? 'classic')) ?? QUOTE_LAYOUTS[0];

  return (
    <CollapsibleSection icon={LayoutTemplate} title="Modelo" summary={current.label} open={expanded} onToggle={onToggle}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Por defeito: {def.label} · muda-se em Definições → Orçamentos e PDF
        </p>

        <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Modelo do orçamento">
          {QUOTE_LAYOUTS.map((o) => {
            const active = layout === o.value;
            return (
              <div key={o.value} className="flex flex-col gap-1.5">
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onLayoutChange(o.value)}
                  className={cn(
                    'h-full rounded-lg border p-4 text-left transition-colors',
                    active ? 'border-primary bg-accent-soft ring-1 ring-primary' : 'border-border hover:bg-muted/40',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                    {o.label}
                    {active && <Check className="h-4 w-4 text-primary" />}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{o.description}</p>
                </button>
                <a
                  href={EXAMPLE_LINKS[o.value]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 self-start px-1 text-xs font-medium text-primary hover:underline"
                >
                  Ver exemplo <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            );
          })}
        </div>

        {layout === 'detailed' && missingDetails > 0 && (
          <div className="rounded-lg border border-warning/30 bg-warning-soft p-4 text-warning-soft-foreground">
            <p className="text-sm font-semibold">
              {missingDetails === 1 ? '1 serviço sem detalhe técnico' : `${missingDetails} serviços sem detalhe técnico`}
            </p>
            <p className="mt-1 text-sm">
              O modelo Detalhado mostra o detalhe técnico de cada serviço. Pode preenchê-lo à mão ou pedir ao assistente.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onShowServices}>Ver serviços</Button>
              <Button type="button" size="sm" className="gap-2" onClick={onFillWithAssistant} disabled={filling || !canFill}>
                {filling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Preencher com o assistente
              </Button>
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}
