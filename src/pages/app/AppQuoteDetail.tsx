import { parseLayout } from '@/lib/quoteLayout';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { StatusBadge } from '@/components/app/QuoteStatusBadge';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';
import { QuoteAttachments } from '@/components/app/QuoteAttachments';
import { QuoteWorkView } from '@/components/app/QuoteWorkView';
import { FeatureGate } from '@/components/app/FeatureGate';
import {
  Download, Mail, Copy, CopyPlus, History, Sparkles, Loader2, ExternalLink,
  ChevronDown, Eye, EyeOff, MessageCircle, ImagePlus, Check, MoreHorizontal, Pencil, Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/app/PageHeader';
import { parseReceived, toggleReceived } from '@/lib/paymentsReceived';
import { toast } from 'sonner';
import { buildQuoteHtml, loadBrand, openPrintWindow, type QuoteRenderData } from '@/lib/quotePdf';
import { duplicateQuote } from '@/lib/duplicateQuote';
import { buildQuoteShareUrl } from '@/lib/quoteSharing';

import { type PaymentTerms, DEFAULT_PAYMENT_TERMS, installmentsSummary } from '@/lib/paymentTerms';
import { vatLabel } from '@/lib/vat';

type Status = 'rascunho' | 'enviado' | 'visto' | 'aceite' | 'rejeitado' | 'expirado';

interface QuoteRow {
  id: string;
  title: string;
  status: Status;
  public_token: string;
  company_snapshot: any;
  client_snapshot: any;
  services: any;
  notes: string | null;
  subtotal: number;
  iva: number;
  total: number;
  created_at: string;
  sent_at: string | null;
  viewed_at: string | null;
  responded_at: string | null;
  expires_at: string | null;
  client_message: string | null;
  payment_terms: PaymentTerms | null;
  /** Só existe depois de aplicada a migração dos pagamentos recebidos. */
  payments_received?: unknown;
}

interface HistoryRow { id: string; status: string; source: string; note: string | null; created_at: string }

const daysSince = (iso: string) =>
  Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

export default function AppQuoteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAppAuth();
  const { isPro, limits } = useSubscription();

  const [quote, setQuote] = useState<QuoteRow | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendOpen, setSendOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [generating, setGenerating] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);
  const [photoCount, setPhotoCount] = useState(0);
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState<PaymentTerms | null>(null);

  const publicUrl = useMemo(
    () => (quote ? `${window.location.origin}/q/${quote.public_token}` : ''),
    [quote]
  );

  const clientPhone: string | undefined = (quote?.client_snapshot as any)?.phone;
  const hasPhone = Boolean(clientPhone && String(clientPhone).replace(/\D/g, '').length >= 6);

  const load = async () => {
    if (!id || !user) return;
    setLoading(true);
    const [{ data: q }, { data: h }] = await Promise.all([
      supabase.from('app_quotes').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('quote_status_history')
        .select('id, status, source, note, created_at')
        .eq('quote_id', id)
        .order('created_at', { ascending: false }),
    ]);
    if (q) {
      setQuote(q as any);
      setRecipient((q.client_snapshot as any)?.email ?? '');
    }
    if (h) setHistory(h as any);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  // Load user's default payment terms (used as fallback for older quotes)
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('app_user_settings')
        .select('default_payment_terms' as any)
        .eq('user_id', user.id)
        .maybeSingle();
      const dpt = (data as any)?.default_payment_terms as PaymentTerms | null | undefined;
      setDefaultPaymentTerms(dpt ?? DEFAULT_PAYMENT_TERMS);
    })();
  }, [user]);

  const setExpiry = async () => {
    if (!quote) return;
    if (quote.expires_at) return;
    const { data: settings } = await supabase
      .from('app_user_settings')
      .select('quote_validity_days')
      .eq('user_id', user!.id)
      .maybeSingle();
    const days = settings?.quote_validity_days ?? 30;
    const d = new Date();
    d.setDate(d.getDate() + days);
    await supabase
      .from('app_quotes')
      .update({ expires_at: d.toISOString().slice(0, 10) })
      .eq('id', quote.id);
  };

  const buildHtml = async (inline = false): Promise<string | null> => {
    if (!quote || !user) return null;
    const brand = await loadBrand(user.id, isPro);
    const cs = quote.company_snapshot || {};
    const cl = quote.client_snapshot || {};

    const { data: settings } = await supabase
      .from('app_user_settings')
      .select(
        'payment_iban, payment_mbway, company_name, company_nif, company_email, company_phone, company_address' as any
      )
      .eq('user_id', user.id)
      .maybeSingle();
    const s = (settings as any) || {};

    let attachmentUrls: { url: string; caption: string | null }[] = [];
    if (limits.attachments) {
      const { data: atts } = await supabase
        .from('quote_attachments')
        .select('storage_path, caption')
        .eq('quote_id', quote.id)
        .order('sort_order');
      if (atts) {
        attachmentUrls = await Promise.all(
          atts.map(async (a) => {
            const { data: sig } = await supabase.storage
              .from('quote-attachments')
              .createSignedUrl(a.storage_path, 60 * 60);
            return { url: sig?.signedUrl ?? '', caption: a.caption };
          })
        );
        attachmentUrls = attachmentUrls.filter((a) => a.url);
      }
    }

    const data: QuoteRenderData = {
      title: quote.title,
      company: {
        name: cs.name ?? cs.company_name ?? s.company_name,
        nif: cs.nif ?? cs.company_nif ?? s.company_nif,
        email: cs.email ?? cs.company_email ?? s.company_email,
        phone: cs.phone ?? cs.company_phone ?? s.company_phone,
        address: cs.address ?? cs.company_address ?? s.company_address,
        iban: cs.iban ?? cs.payment_iban ?? s.payment_iban,
        mbway: cs.mbway ?? cs.payment_mbway ?? s.payment_mbway,
      },

      client: { name: cl.name, email: cl.email, phone: cl.phone, address: cl.address },
      services: quote.services || [],
      notes: quote.notes,
      subtotal: Number(quote.subtotal),
      iva: Number(quote.iva),
      total: Number(quote.total),
      createdAt: quote.created_at,
      expiresAt: quote.expires_at,
      status: quote.status,
      paymentTerms: quote.payment_terms ?? defaultPaymentTerms ?? null,
      paymentAnchor: quote.responded_at ?? quote.sent_at ?? quote.created_at,
      layout: parseLayout(cs.layout),
      vatLabel: vatLabel(cs),
      extras: cs.extras ?? null,
    };
    return buildQuoteHtml(data, {
      brand,
      withWatermark: !limits.removeWatermark,
      attachmentUrls,
      hideTotals: inline,
    });
  };

  const handleDownload = async () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return toast.error('Pop-up bloqueado.');
    setGenerating(true);
    const html = await buildHtml(false);
    setGenerating(false);
    if (!html) {
      printWindow.close();
      return toast.error('Não foi possível gerar o PDF.');
    }
    openPrintWindow(html, printWindow);
  };

  const recordSent = async (channel: 'email' | 'whatsapp') => {
    if (!quote || !user) return;
    await setExpiry();
    if (quote.status === 'rascunho') {
      await supabase
        .from('app_quotes')
        .update({ status: 'enviado', sent_at: new Date().toISOString() })
        .eq('id', quote.id);
      await supabase.from('quote_status_history').insert({
        quote_id: quote.id,
        user_id: user.id,
        status: 'enviado',
        source: 'owner',
        note: `Enviado por ${channel === 'email' ? 'email' : 'WhatsApp'}`,
      });
    }
    await load();
  };

  const handleSendByEmail = async () => {
    if (!recipient) return toast.error('Insira um email.');
    if (!quote) return;
    await recordSent('email');
    const subject = encodeURIComponent(`${quote.title} — ${(quote.company_snapshot as any)?.name || ''}`);
    const body = encodeURIComponent(
      `${messageBody || `Olá,\n\nSegue em anexo o orçamento solicitado.`}\n\n` +
      `Pode ver e responder ao orçamento aqui:\n${buildQuoteShareUrl(window.location.origin, quote.public_token, 'email')}\n\n` +
      `Obrigado.`
    );
    window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${subject}&body=${body}`;
    setSendOpen(false);
    toast.success('Email preparado. O seu cliente de email irá abrir.');
  };

  const handleSendByWhatsApp = async () => {
    if (!quote) return;
    if (!hasPhone) return toast.error('Cliente sem telefone preenchido.');
    const phone = String(clientPhone).replace(/\D/g, '');
    const clientName = (quote.client_snapshot as any)?.name ?? '';
    const companyName = (quote.company_snapshot as any)?.name ?? '';
    const text = encodeURIComponent(
      `Olá${clientName ? ` ${clientName}` : ''},\n\n` +
      `Segue o orçamento «${quote.title}»${companyName ? ` da ${companyName}` : ''}.\n` +
      `Pode ver e responder aqui: ${buildQuoteShareUrl(window.location.origin, quote.public_token, 'whatsapp')}\n\n` +
      `Obrigado.`
    );
    // Portuguese numbers without country code → prefix 351
    let digits = phone.replace(/^00/, '');
    if (digits.length === 9) digits = `351${digits}`;
    const url = `https://wa.me/${digits}?text=${text}`;
    // Open synchronously within the tap, otherwise mobile browsers block it
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener');
    }
    void recordSent('whatsapp');
  };

  const copyLink = async () => {
    if (!quote?.public_token) return;
    try {
      await navigator.clipboard.writeText(buildQuoteShareUrl(window.location.origin, quote.public_token, 'copy_link'));
      toast.success('Link copiado');
    } catch {
      toast.error('Não foi possível copiar.');
    }
  };

  const handleDelete = async () => {
    if (!quote) return;
    if (!confirm('Eliminar este orçamento?')) return;
    const { error } = await supabase.from('app_quotes').delete().eq('id', quote.id);
    if (error) return toast.error('Erro a eliminar.');
    toast.success('Eliminado.');
    navigate('/app/quotes');
  };

  const handleToggleReceived = async (index: number, amount: number) => {
    if (!quote) return;
    const next = toggleReceived(parseReceived(quote.payments_received), index, amount);
    const { error } = await supabase
      .from('app_quotes')
      .update({ payments_received: next as any })
      .eq('id', quote.id);
    if (error) return toast.error('Não foi possível guardar o pagamento.');
    setQuote({ ...quote, payments_received: next });
  };

  const updateStatus = async (status: Status) => {
    if (!quote || !user) return;
    await supabase.from('app_quotes').update({ status }).eq('id', quote.id);
    await supabase.from('quote_status_history').insert({
      quote_id: quote.id,
      user_id: user.id,
      status,
      source: 'owner',
    });
    toast.success('Estado atualizado.');
    await load();
  };

  const handleDuplicate = async () => {
    if (!quote || !user) return;
    const res = await duplicateQuote(quote.id, user.id);
    if (res.error === 'quota') {
      toast.error('Atingiu o limite de orçamentos deste mês. Veja os planos para continuar.');
      return;
    }
    if (res.error || !res.id) return toast.error('Não foi possível duplicar.');
    toast.success('Orçamento duplicado.');
    navigate(`/app/quotes/${res.id}`);
  };

  if (loading || !quote) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> A carregar...
      </div>
    );
  }

  const cl = quote.client_snapshot || {};

  // View indicator text (subtle)
  const viewIndicator = (() => {
    if (!limits.tracking) return null;
    if (quote.status === 'rascunho') return null;
    if (quote.viewed_at) {
      const d = daysSince(quote.viewed_at);
      return d === 0 ? 'Visto hoje' : `Visto há ${d} ${d === 1 ? 'dia' : 'dias'}`;
    }
    return 'Ainda não visualizado';
  })();

  const euroFmt = (v: number) =>
    Number(v).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

  const paymentsSummary = installmentsSummary(quote.payment_terms ?? defaultPaymentTerms);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-28 md:pb-0">
      <PageHeader
        title={quote.title}
        backTo="/app/quotes"
        titleExtra={
          <>
            {/* Compact status selector */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md hover:bg-muted/60 px-1 -mx-1 py-0.5 transition-colors"
                  aria-label="Alterar estado"
                >
                  <StatusBadge status={quote.status} />
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                  Automático: Enviado / Visto
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs">Marcar manualmente</DropdownMenuLabel>
                {(['rascunho', 'aceite', 'rejeitado', 'expirado'] as const).map((st) => (
                  <DropdownMenuItem key={st} onClick={() => updateStatus(st)} className="gap-2">
                    {quote.status === st && <Check className="h-3.5 w-3.5" />}
                    <span className={quote.status === st ? 'font-medium' : ''}>
                      {st === 'rascunho' ? 'Rascunho' : st === 'aceite' ? 'Aceite' : st === 'rejeitado' ? 'Rejeitado' : 'Expirado'}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {viewIndicator && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                {quote.viewed_at ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {viewIndicator}
              </span>
            )}
          </>
        }
        description={
          <>
            Criado em {new Date(quote.created_at).toLocaleDateString('pt-PT')}
            {cl.name ? ` · ${cl.name}` : ''}
            {quote.expires_at
              ? ` · Válido até ${new Date(quote.expires_at).toLocaleDateString('pt-PT')}`
              : ''}
          </>
        }
        actions={
          <>
            <div className="text-right mr-1">
              <div className="text-h2 text-foreground">{euroFmt(Number(quote.total))}</div>
              <div className="text-xs text-muted-foreground">
                com IVA{paymentsSummary ? ` · ${paymentsSummary}` : ''}
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Mais ações">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => navigate(`/app/quotes/${quote.id}/edit`)} className="gap-2">
                  <Pencil className="h-4 w-4" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleDuplicate} className="gap-2">
                  <CopyPlus className="h-4 w-4" /> Duplicar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleDownload} disabled={generating} className="gap-2">
                  <Download className="h-4 w-4" /> Descarregar PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSendOpen(true)} className="gap-2">
                  <Mail className="h-4 w-4" /> Enviar por email
                </DropdownMenuItem>
                <DropdownMenuItem onClick={copyLink} className="gap-2">
                  <Copy className="h-4 w-4" /> Copiar link
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={publicUrl} target="_blank" rel="noreferrer" className="gap-2">
                    <ExternalLink className="h-4 w-4" /> Ver como o cliente vê
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="gap-2 text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4" /> Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              onClick={handleSendByWhatsApp}
              disabled={!hasPhone}
              className="gap-2"
              title={hasPhone ? 'Enviar por WhatsApp' : 'Cliente sem telefone preenchido'}
            >
              <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
            </Button>
          </>
        }
      />

      {/* Work view */}
      <QuoteWorkView
        quoteId={quote.id}
        services={(quote.services as any) || []}
        client={{ name: cl.name, email: cl.email, phone: cl.phone }}
        subtotal={Number(quote.subtotal)}
        iva={Number(quote.iva)}
        vatLabel={vatLabel(quote.company_snapshot)}
        notes={quote.notes}
        paymentTerms={quote.payment_terms ?? defaultPaymentTerms}
        paymentAnchor={quote.responded_at ?? quote.sent_at ?? quote.created_at}
        paymentInfo={{
          mbway: (quote.company_snapshot as any)?.mbway ?? (quote.company_snapshot as any)?.payment_mbway,
          iban: (quote.company_snapshot as any)?.iban ?? (quote.company_snapshot as any)?.payment_iban,
        }}
        paymentsReceived={parseReceived(quote.payments_received)}
        onToggleReceived={quote.status === 'aceite' ? handleToggleReceived : undefined}
        onClientUpdated={load}
      />

      <CollapsibleSection
        icon={ImagePlus}
        title="Fotos"
        summary={photoCount ? `${photoCount}/12 fotos` : 'Opcional'}
        open={showAttachments}
        onToggle={() => setShowAttachments((v) => !v)}
      >
        {limits.attachments ? (
          <QuoteAttachments quoteId={quote.id} onCountChange={setPhotoCount} />
        ) : (
          <FeatureGate
            feature="attachments"
            title="Galeria de fotos e anexos"
            description="Adicione fotos antes/depois, referências e documentos. Disponível no plano Pro."
          >
            <div />
          </FeatureGate>
        )}
      </CollapsibleSection>

      {/* History */}
      {limits.tracking && history.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-overline text-muted-foreground mb-3">
              <History className="h-3.5 w-3.5" /> Histórico
            </div>
            <ul className="space-y-2">
              {history.map((h) => (
                <li key={h.id} className="flex items-center gap-3 text-sm">
                  <StatusBadge status={h.status as any} />
                  <span className="text-muted-foreground">
                    {h.source === 'client' ? 'pelo cliente' : 'por si'}
                  </span>
                  {h.note && <span className="text-muted-foreground text-xs">· {h.note}</span>}
                  <span className="text-muted-foreground ml-auto">
                    {new Date(h.created_at).toLocaleString('pt-PT')}
                  </span>
                </li>
              ))}
            </ul>
            {quote.client_message && (
              <div className="mt-4 rounded-lg bg-muted/40 p-3 text-sm">
                <div className="text-xs font-semibold text-muted-foreground mb-1">
                  Mensagem do cliente:
                </div>
                <div className="whitespace-pre-wrap">{quote.client_message}</div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!isPro && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="pt-5 flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5" />
            <div className="flex-1">
              <div className="font-semibold">PDF com a sua marca</div>
              <p className="text-sm text-muted-foreground">
                No plano Free o PDF leva uma pequena marca Obreiro. Faça upgrade para Pro para
                personalizar com o seu logo, cores, T&Cs e galeria de fotos.
              </p>
            </div>
            <Button size="sm" onClick={() => navigate('/app/planos')}>
              Ver planos
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Send dialog */}
      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar orçamento por email</DialogTitle>
            <DialogDescription>
              Abrimos o seu cliente de email com o link público do orçamento já incluído.
              O cliente pode visualizar, aceitar ou rejeitar diretamente no navegador.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Email do cliente</Label>
              <Input
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="cliente@exemplo.com"
              />
            </div>
            <div>
              <Label>Mensagem (opcional)</Label>
              <Textarea
                rows={4}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="Olá, segue o orçamento que falámos..."
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="text-muted-foreground truncate">{publicUrl}</span>
              <Button variant="ghost" size="sm" onClick={copyLink} className="gap-1 h-7">
                <Copy className="h-3.5 w-3.5" /> Copiar
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSendByEmail} className="gap-2">
              <Mail className="h-4 w-4" /> Abrir email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mobile: barra fixa com total, «⋯», PDF e WhatsApp (no web as ações estão no cabeçalho) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border pt-3 px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="flex items-end justify-between gap-3">
          <div className="leading-tight min-w-0">
            <div className="text-xs text-muted-foreground">Total c/ IVA</div>
            <div className="text-h2 text-foreground">{euroFmt(Number(quote.total))}</div>
          </div>
          {paymentsSummary && (
            <div className="text-sm text-muted-foreground shrink-0 pb-1">{paymentsSummary}</div>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Mais ações"
            className="h-11 w-11 shrink-0"
            onClick={() => setDetailSheetOpen(true)}
          >
            <MoreHorizontal className="h-5 w-5" />
          </Button>

          <Button
            variant="outline"
            onClick={handleDownload}
            disabled={generating}
            className="flex-1 h-11 gap-2"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            PDF
          </Button>

          <Button
            onClick={handleSendByWhatsApp}
            disabled={!hasPhone}
            className="flex-1 h-11 gap-2"
            title={hasPhone ? 'Enviar por WhatsApp' : 'Cliente sem telefone preenchido'}
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </Button>
        </div>
      </div>

      {/* Mobile actions bottom sheet */}
      <Sheet open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 max-h-[90vh] overflow-y-auto">
          <SheetHeader className="px-5 pt-5 pb-3 text-left">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
            <SheetTitle className="text-h3">Ações</SheetTitle>
            <p className="text-sm text-muted-foreground truncate">{quote.title}</p>
          </SheetHeader>
          <div className="px-2 pb-6 flex flex-col">
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setDetailSheetOpen(false)}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted"
            >
              <ExternalLink className="h-5 w-5 text-muted-foreground" />
              Ver como o cliente vê
            </a>
            <button
              onClick={() => { copyLink(); setDetailSheetOpen(false); }}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left"
            >
              <Copy className="h-5 w-5 text-muted-foreground" />
              Copiar link
            </button>
            <button
              onClick={() => { setSendOpen(true); setDetailSheetOpen(false); }}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left"
            >
              <Mail className="h-5 w-5 text-muted-foreground" />
              Enviar por email
            </button>
            <button
              onClick={() => { setDetailSheetOpen(false); navigate(`/app/quotes/${quote.id}/edit`); }}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left"
            >
              <Pencil className="h-5 w-5 text-muted-foreground" />
              Editar
            </button>
            <button
              onClick={() => { handleDuplicate(); }}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left"
            >
              <CopyPlus className="h-5 w-5 text-muted-foreground" />
              Duplicar
            </button>
            <button
              onClick={() => { setDetailSheetOpen(false); handleDelete(); }}
              className="flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left text-destructive"
            >
              <Trash2 className="h-5 w-5" />
              Eliminar
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
