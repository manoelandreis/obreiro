import { useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SheetSelectOption {
  value: string;
  label: string;
  /** Style as primary action (orange) — e.g. "+ Novo modelo" */
  primary?: boolean;
  /** Render a divider above this item */
  dividerBefore?: boolean;
}

interface Props {
  value: string;
  options: SheetSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  title?: string;
  triggerClassName?: string;
  /** Mensagem quando não há opções (ex.: «Nenhum cliente ainda.»). */
  emptyMessage?: string;
}

export function MobileSheetSelect({
  value,
  options,
  onChange,
  disabled,
  placeholder,
  title = 'Selecione uma opção',
  triggerClassName,
  emptyMessage,
}: Props) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  // Desktop: use the regular shadcn Select
  if (!isMobile) {
    return (
      <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className={triggerClassName}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.length === 0 && emptyMessage && (
            <div className="p-2 text-sm text-muted-foreground">{emptyMessage}</div>
          )}
          {options.map((opt, idx) => (
            <div key={opt.value}>
              {opt.dividerBefore && idx > 0 && <div className="my-1 border-t border-border" />}
              <SelectItem
                value={opt.value}
                className={opt.primary ? 'text-primary font-medium' : ''}
              >
                {opt.label}
              </SelectItem>
            </div>
          ))}
        </SelectContent>
      </Select>
    );
  }

  // Mobile: trigger + bottom Sheet
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={cn(
          'flex items-center justify-between gap-2 w-full h-10 px-3 rounded-md border border-input bg-background text-sm text-left disabled:opacity-50 disabled:cursor-not-allowed',
          triggerClassName,
        )}
      >
        <span className={cn('truncate', !selected && 'text-muted-foreground')}>
          {selected?.label ?? placeholder ?? 'Selecionar'}
        </span>
        <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl p-0 max-h-[90vh] overflow-y-auto"
        >
          <SheetHeader className="px-5 pt-5 pb-3 text-left">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
            <SheetTitle className="text-h3">{title}</SheetTitle>
          </SheetHeader>

          <div className="px-2 pb-[calc(24px+env(safe-area-inset-bottom))] flex flex-col">
            {options.length === 0 && emptyMessage && (
              <p className="px-3 py-3 text-sm text-muted-foreground">{emptyMessage}</p>
            )}
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              return (
                <div key={opt.value}>
                  {opt.dividerBefore && idx > 0 && (
                    <div className="h-px bg-border my-2 mx-3" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onChange(opt.value);
                    }}
                    className={cn(
                      'flex items-center justify-between gap-3 w-full h-12 px-3 rounded-lg text-base text-left hover:bg-muted/50 active:bg-muted',
                      opt.primary && 'text-primary font-medium',
                      isSelected && 'font-semibold',
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-5 w-5 text-primary shrink-0" />}
                  </button>
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
