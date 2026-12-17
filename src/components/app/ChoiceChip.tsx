import { cn } from '@/lib/utils';

interface ChoiceChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  /** «radio» para escolha única, «checkbox» para escolha múltipla. */
  role?: 'radio' | 'checkbox';
}

export function ChoiceChip({ label, selected, onClick, role = 'checkbox' }: ChoiceChipProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'h-9 rounded-full border px-4 text-sm font-medium transition-colors',
        selected ? 'border-primary bg-accent-soft text-accent-soft-foreground' : 'border-border bg-card hover:bg-muted/40',
      )}
    >
      {label}
    </button>
  );
}
