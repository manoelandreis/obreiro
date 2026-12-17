import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Elementos junto ao título (ex.: estado do orçamento). No mobile ficam por baixo do título. */
  titleExtra?: ReactNode;
  /** Rota de voltar. Mostra a seta antes do título. */
  backTo?: string;
  /** Esconde a seta de voltar no web (ex.: sub-páginas que já têm navegação lateral). */
  backMobileOnly?: boolean;
  /** Ações da página. Só aparecem no web; no mobile vão para o MobileActionBar. */
  actions?: ReactNode;
  /** Elemento à direita do título (ex.: filtro «Este mês»). Aparece no web e no mobile. */
  trailing?: ReactNode;
  className?: string;
}

/**
 * Cabeçalho das páginas da app.
 * - Web (md+): título + descrição à esquerda, trailing e actions à direita, border-b.
 * - Mobile: título (até 2 linhas) com descrição por baixo; com backTo, seta + título numa
 *   só linha com truncate; trailing à direita do título; actions não aparecem.
 */
export function PageHeader({
  title,
  description,
  titleExtra,
  backTo,
  backMobileOnly,
  actions,
  trailing,
  className,
}: PageHeaderProps) {
  const backButton = backTo ? (
    <Button asChild variant="ghost" size="icon" className="shrink-0">
      <Link to={backTo} aria-label="Voltar">
        <ArrowLeft className="h-5 w-5" />
      </Link>
    </Button>
  ) : null;

  return (
    <header className={cn('md:pb-6 md:border-b md:border-border', className)}>
      {/* Web */}
      <div className="hidden md:flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {!backMobileOnly && backButton}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-h1 min-w-0">{title}</h1>
              {titleExtra}
            </div>
            {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
          </div>
        </div>
        {(trailing || actions) && (
          <div className="flex items-center gap-3 shrink-0">
            {trailing}
            {actions}
          </div>
        )}
      </div>

      {/* Mobile */}
      <div className="md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {backButton && <div className="-ml-2">{backButton}</div>}
            <h1 className={cn('text-h1 min-w-0', backTo ? 'truncate' : 'line-clamp-2')}>{title}</h1>
          </div>
          {trailing && <div className="shrink-0">{trailing}</div>}
        </div>
        {titleExtra && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">{titleExtra}</div>}
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
    </header>
  );
}
