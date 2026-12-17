import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  /** Botões (ex.: «Limpar pesquisa» + «Novo cliente»). */
  actions?: ReactNode;
  /** `error` usa o tom destructive-soft no ícone. */
  tone?: 'default' | 'error';
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, actions, tone = 'default', className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-md',
          tone === 'error'
            ? 'bg-destructive-soft text-destructive-soft-foreground'
            : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="text-card-title mt-4">{title}</h2>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {actions && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{actions}</div>}
    </div>
  );
}
