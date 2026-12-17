import { expandInstallments, presetById, type PaymentTerms } from '@/lib/paymentTerms';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Wallet } from 'lucide-react';
import { findReceived, type ReceivedPayment } from '@/lib/paymentsReceived';

interface Props {
  paymentTerms: PaymentTerms | null | undefined;
  total: number;
  anchor: string | Date | null | undefined;
  className?: string;
  mbway?: string | null;
  iban?: string | null;
  holder?: string | null;
  other?: string | null;
  /** Referência do orçamento a indicar na transferência. */
  reference?: string | null;
  /** Parcelas já recebidas. Só na app; o orçamento público não passa esta prop. */
  received?: ReceivedPayment[];
  /** Se existir, cada parcela mostra «Recebida» e permite marcar/desmarcar. */
  onToggleReceived?: (index: number, amount: number) => void;
}

const euro = (v: number) =>
  Number(v || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export function PaymentTermsCard({
  paymentTerms,
  total,
  anchor,
  className,
  mbway,
  iban,
  holder,
  other,
  reference,
  received,
  onToggleReceived,
}: Props) {
  if (!paymentTerms) return null;
  const parts = expandInstallments(paymentTerms, total, anchor ?? new Date());
  const presetLabel = presetById(paymentTerms.preset).label;
  const hasPaymentInfo = Boolean(mbway || iban || other);

  return (
    <Card
      className={
        'border-accent/40 bg-accent/5 ' + (className ?? '')
      }
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-accent/40">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-accent" />
            <span className="text-overline text-primary">
              Formato de pagamento
            </span>
          </div>
          <span className="text-xs font-semibold text-accent">{presetLabel}</span>
        </div>
        <div
          className={
            'space-y-1' + (hasPaymentInfo ? ' pb-3 border-b border-dashed border-accent/40' : '')
          }
        >
          {parts.map((p, idx) => {
            const paid = received ? findReceived(received, idx) : undefined;
            return (
              <div
                key={idx}
                className={
                  onToggleReceived
                    ? 'grid grid-cols-[1fr_auto_6rem] items-center gap-3 text-sm'
                    : 'grid grid-cols-[1fr_6rem] items-center gap-3 text-sm'
                }
              >
                <span className="truncate">
                  {p.label} <span className="text-muted-foreground">({p.percent}%)</span>
                </span>
                {onToggleReceived && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={Boolean(paid)}
                      onCheckedChange={() => onToggleReceived(idx, p.amount)}
                      aria-label={`Marcar ${p.label} como recebida`}
                    />
                    {paid && paid.paid_at
                      ? `Recebida a ${new Date(paid.paid_at).toLocaleDateString('pt-PT')}`
                      : 'Recebida'}
                  </label>
                )}
                <span
                  className={
                    paid
                      ? 'font-semibold text-success-soft-foreground text-right'
                      : 'font-semibold text-accent text-right'
                  }
                >
                  {euro(p.amount)}
                </span>
              </div>
            );
          })}
        </div>
        {hasPaymentInfo && (
          <div className="space-y-2 text-sm">
            {mbway && (
              <div className="flex flex-wrap gap-x-2.5">
                <span>MBWAY:</span>
                <span className="font-medium break-all">{mbway}</span>
              </div>
            )}
            {iban && (
              <div className="flex flex-wrap gap-x-2.5">
                <span>IBAN:</span>
                <span className="font-medium break-all">{iban}</span>
              </div>
            )}
            {iban && holder && (
              <div className="flex flex-wrap gap-x-2.5"><span>Titular:</span><span className="font-medium">{holder}</span></div>
            )}
            {other && (
              <div className="flex flex-wrap gap-x-2.5"><span>Outro:</span><span className="font-medium">{other}</span></div>
            )}
            {reference && (
              <p className="text-muted-foreground">Indique a referência <span className="font-medium text-foreground">{reference}</span> na transferência.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
