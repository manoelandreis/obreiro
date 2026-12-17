import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CollapsibleSectionProps {
  icon: LucideIcon;
  title: string;
  summary?: React.ReactNode;
  /** Mantido por compatibilidade: o resumo aparece sempre à direita do título. */
  inlineSummary?: boolean;
  open?: boolean;
  onToggle?: () => void;
  defaultOpen?: boolean;
  id?: string;
  children: React.ReactNode;
}

export function CollapsibleSection({
  icon: Icon,
  title,
  summary,
  open: controlledOpen,
  onToggle,
  defaultOpen = false,
  id,
  children,
}: CollapsibleSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalOpen((prev) => !prev);
  };

  return (
    <section id={id} className="scroll-mt-24 rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-3 p-4 text-left md:px-6"
      >
        <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="text-card-title shrink-0">{title}</span>
        {summary && (
          <span className="ml-auto min-w-0 truncate text-sm text-muted-foreground">{summary}</span>
        )}
        {isOpen ? (
          <ChevronUp className={`h-4 w-4 shrink-0 ${summary ? '' : 'ml-auto'}`} />
        ) : (
          <ChevronDown className={`h-4 w-4 shrink-0 ${summary ? '' : 'ml-auto'}`} />
        )}
      </button>
      {isOpen && <div className="p-4 pt-0 md:p-6 md:pt-0">{children}</div>}
    </section>
  );
}
