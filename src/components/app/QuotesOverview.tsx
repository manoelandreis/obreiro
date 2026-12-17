import { useRef, useState, type ReactNode } from 'react';
import { Eye, FileText, Receipt, Wallet, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SEGMENTS = 20;

/** Barra de segmentos pequenos desenhada com divs. */
export function SegmentBar({
  value,
  total,
  tone,
  className,
}: {
  value: number;
  total: number;
  tone: 'primary' | 'info' | 'success';
  className?: string;
}) {
  const ratio = total > 0 ? value / total : 0;
  const filled = value > 0 ? Math.max(1, Math.round(ratio * SEGMENTS)) : 0;
  const toneClass = { primary: 'bg-primary', info: 'bg-info', success: 'bg-success' }[tone];
  return (
    <div
      className={cn('flex gap-0.5', className)}
      role="img"
      aria-label={`${value} de ${total}`}
    >
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span
          key={i}
          className={cn('h-6 flex-1 rounded-full', i < filled ? toneClass : 'bg-muted')}
        />
      ))}
    </div>
  );
}

export function WidgetCard({
  icon: Icon,
  title,
  subtitle,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex h-full flex-col rounded-lg border border-border bg-card', className)}>
      <header className="flex items-center gap-3 border-b border-border p-4 md:px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <h2 className="text-card-title truncate">{title}</h2>
          <p className="text-sm text-muted-foreground truncate">{subtitle}</p>
        </div>
      </header>
      <div className="flex flex-1 flex-col p-4 md:p-5">{children}</div>
    </section>
  );
}

interface TrackingProps {
  sent: number;
  viewed: number;
  accepted: number;
  awaiting: number;
  sentPct: number;
  viewedPct: number;
  acceptedPct: number;
  created: number;
  onShowViewed: () => void;
}

export function TrackingWidget({
  sent,
  viewed,
  accepted,
  awaiting,
  sentPct,
  viewedPct,
  acceptedPct,
  created,
  onShowViewed,
}: TrackingProps) {
  const columns = [
    { value: sent, noun: sent === 1 ? 'enviado' : 'enviados', pct: `${sentPct}% dos orçamentos`, tone: 'primary' as const, whole: created },
    { value: viewed, noun: viewed === 1 ? 'visto' : 'vistos', pct: `${viewedPct}% dos enviados`, tone: 'info' as const, whole: sent },
    { value: accepted, noun: accepted === 1 ? 'aceite' : 'aceites', pct: `${acceptedPct}% dos enviados`, tone: 'success' as const, whole: sent },
  ];
  return (
    <WidgetCard icon={Eye} title="Acompanhamento" subtitle="Do envio à resposta do cliente">
      <div className="grid grid-cols-3 gap-3 md:gap-6">
        {columns.map((c) => (
          <div key={c.noun} className="min-w-0 space-y-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-metric">{c.value}</span>
              <span className="text-sm text-muted-foreground">{c.noun}</span>
            </div>
            <SegmentBar value={c.value} total={c.whole} tone={c.tone} className="[&>span]:h-5 md:[&>span]:h-6" />
            <p className="text-xs md:text-sm text-muted-foreground">{c.pct}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/60 px-3 py-2.5">
          <p className="flex items-center gap-2 text-sm min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-info" aria-hidden />
            <span className="truncate">
              {awaiting > 0
                ? `${awaiting} ${awaiting === 1 ? 'cliente viu' : 'clientes viram'} o orçamento e ainda não ${awaiting === 1 ? 'respondeu' : 'responderam'}`
                : 'Nenhum cliente à espera de resposta sua'}
            </span>
          </p>
          {awaiting > 0 && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto shrink-0 p-0 text-sm"
              onClick={onShowViewed}
            >
              Ver vistos
            </Button>
          )}
        </div>
      </div>
    </WidgetCard>
  );
}

const eur = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

interface ReceivablesProps {
  approved: number;
  open: number;
  /**
   * Valor já recebido. `null` enquanto a app não registar pagamentos recebidos:
   * nesse caso a barra de progresso e a linha «Recebido» não são mostradas.
   */
  received: number | null;
}

export function ReceivablesWidget({ approved, open, received }: ReceivablesProps) {
  const hasReceived = received != null;
  const receivedPct = hasReceived && approved > 0 ? Math.round((received / approved) * 100) : 0;
  const pending = approved - (received ?? 0);
  return (
    <WidgetCard icon={Wallet} title="Recebimentos" subtitle="Quanto do aprovado já recebeu">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-metric">{eur(approved)}</span>
        <span className="text-sm text-muted-foreground">aprovado</span>
      </div>

      {hasReceived && (
        <div className="mt-3 flex items-center gap-3">
          <SegmentBar value={received} total={approved} tone="primary" className="flex-1 [&>span]:h-4" />
          <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
            {receivedPct}% recebido
          </span>
        </div>
      )}

      <dl className="mt-4 space-y-2 text-sm">
        {hasReceived && (
          <Row icon={Receipt} label="Recebido" value={eur(received)} valueClass="text-success-soft-foreground" />
        )}
        <Row icon={Wallet} label="Por receber" value={eur(pending)} valueClass="text-primary" />
        <Row icon={FileText} label="Em orçamentos abertos" value={eur(open)} />
      </dl>
    </WidgetCard>
  );
}

function Row({
  icon: Icon,
  label,
  value,
  valueClass,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-foreground">
        <Icon className="h-4 w-4 text-muted-foreground" />
        {label}
      </dt>
      <dd className={cn('font-semibold tabular-nums', valueClass)}>{value}</dd>
    </div>
  );
}

/**
 * Web: grelha 2/3 + 1/3 com a mesma altura.
 * Mobile: carrossel horizontal com snap e pontos.
 */
export function WidgetCarousel({ children }: { children: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const onScroll = () => {
    const el = ref.current;
    if (!el || el.children.length < 2) return;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement;
    const step = second.offsetLeft - first.offsetLeft || 1;
    setActive(Math.min(el.children.length - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  };

  return (
    <div>
      <div
        ref={ref}
        onScroll={onScroll}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children.map((child, i) => (
          <div
            key={i}
            className={cn(
              'w-[85%] shrink-0 snap-start md:w-auto md:shrink',
              i === 0 ? 'md:col-span-2' : 'md:col-span-1',
            )}
          >
            {child}
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
        {children.map((_, i) => (
          <span
            key={i}
            className={cn('h-2 rounded-full transition-all', i === active ? 'w-5 bg-primary' : 'w-2 bg-muted')}
          />
        ))}
      </div>
    </div>
  );
}
