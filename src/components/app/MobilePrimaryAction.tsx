import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Mic, Plus, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  icon?: LucideIcon;
  to?: string;
  onClick?: () => void;
  /** Botão inline personalizado para md+ (ex.: um DialogTrigger com um Button). */
  children?: ReactNode;
  /** Chamado pelo FAB. Se não existir, usa onClick. */
  onFloatingClick?: () => void;
  /** Não desenha o botão inline no web (usar quando a ação já está no PageHeader). */
  hideInline?: boolean;
  /** Botão de ditar (microfone): fica na mesma linha que o FAB, à direita, 52x52. */
  dictation?: {
    onClick: () => void;
    label?: string;
    active?: boolean;
  };
  className?: string;
}

const fabClass =
  'h-[52px] w-full rounded-full bg-primary text-primary-foreground gap-2 text-base font-semibold shadow-[var(--shadow-accent)] hover:bg-primary/90';

/**
 * Ação principal das listas.
 * - Mobile (< md): FAB em largura total, fixo em baixo (bottom-6 left-4 right-4, 52px), com o
 *   botão de ditar à direita quando existe. A página deve acrescentar `pb-24 md:pb-0`.
 * - Web (md+): botão inline (a não ser que hideInline), para páginas sem PageHeader.
 */
export function MobilePrimaryAction({
  label,
  icon: Icon = Plus,
  to,
  onClick,
  children,
  onFloatingClick,
  hideInline,
  dictation,
  className,
}: Props) {
  const inlineButton =
    children ??
    (to ? (
      <Button asChild className="gap-2">
        <Link to={to}>
          <Icon className="h-4 w-4" /> {label}
        </Link>
      </Button>
    ) : (
      <Button className="gap-2" onClick={onClick}>
        <Icon className="h-4 w-4" /> {label}
      </Button>
    ));

  const handleFab = onFloatingClick ?? onClick;

  const fab =
    to && !onFloatingClick ? (
      <Button asChild className={fabClass}>
        <Link to={to} aria-label={label}>
          <Icon className="h-5 w-5" /> {label}
        </Link>
      </Button>
    ) : (
      <Button type="button" onClick={handleFab} aria-label={label} className={fabClass}>
        <Icon className="h-5 w-5" /> {label}
      </Button>
    );

  return (
    <>
      {!hideInline && <div className={cn('hidden md:block', className)}>{inlineButton}</div>}

      <div className="md:hidden fixed bottom-6 left-4 right-4 z-40 flex items-center gap-2">
        <div className="flex-1 min-w-0">{fab}</div>
        {dictation && (
          <Button
            type="button"
            variant="outline"
            onClick={dictation.onClick}
            aria-label={dictation.label ?? 'Ditar'}
            aria-pressed={dictation.active}
            className={cn(
              'h-[52px] w-[52px] shrink-0 rounded-full p-0 shadow-sm',
              dictation.active && 'bg-accent-soft text-accent-soft-foreground border-primary',
            )}
          >
            <Mic className="h-5 w-5" />
          </Button>
        )}
      </div>
    </>
  );
}
