import type { ReactNode } from 'react';
import { Loader2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MobileActionBarProps {
  primary: {
    label: string;
    icon?: LucideIcon;
    onClick: () => void;
    loading?: boolean;
    disabled?: boolean;
  };
  secondary?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  /** Conteúdo à esquerda das ações (ex.: o total do orçamento). */
  leading?: ReactNode;
}

/**
 * Rodapé fixo das páginas no mobile (< md). Escondido no web, onde as ações ficam no PageHeader.
 * A página deve acrescentar `pb-28 md:pb-0` ao seu contentor quando usa esta barra.
 */
export function MobileActionBar({ primary, secondary, leading }: MobileActionBarProps) {
  const PrimaryIcon = primary.icon;
  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border pt-3 px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3">
        {leading && <div className="min-w-0 shrink-0">{leading}</div>}
        {secondary && (
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0"
            onClick={secondary.onClick}
            disabled={secondary.disabled}
          >
            {secondary.label}
          </Button>
        )}
        <Button
          type="button"
          className="h-11 flex-1 min-w-0"
          onClick={primary.onClick}
          disabled={primary.disabled || primary.loading}
        >
          {primary.loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            PrimaryIcon && <PrimaryIcon className="h-4 w-4" />
          )}
          <span className="truncate">{primary.label}</span>
        </Button>
      </div>
    </div>
  );
}
