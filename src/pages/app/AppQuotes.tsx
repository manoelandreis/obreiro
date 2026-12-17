import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Plus,
  Search,
  FileText,
  Share2,
  Mail,
  MessageCircle,
  Link2,
  MoreHorizontal,
  Pencil,
  CopyPlus,
  Trash2,
  CircleDot,
  Check,
  ChevronDown,
  History,
  ArrowLeft,
  ArrowRight,
  SearchX,
  RotateCw,
} from 'lucide-react';
import { SmartStatusBadge } from '@/components/app/QuoteStatusBadge';
import { MobilePrimaryAction } from '@/components/app/MobilePrimaryAction';
import { PageHeader } from '@/components/app/PageHeader';
import { EmptyState } from '@/components/app/EmptyState';
import {
  ReceivablesWidget,
  TrackingWidget,
  WidgetCarousel,
} from '@/components/app/QuotesOverview';
import {
  PERIOD_OPTIONS,
  computeReceivables,
  computeTracking,
  periodRange,
  type PeriodKey,
} from '@/lib/quoteOverview';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { toast } from 'sonner';
import { duplicateQuote } from '@/lib/duplicateQuote';
import { buildQuoteShareUrl } from '@/lib/quoteSharing';
import { expandInstallments, type PaymentTerms } from '@/lib/paymentTerms';


type Status = 'rascunho' | 'enviado' | 'visto' | 'aceite' | 'rejeitado' | 'expirado';

interface QuoteRow {
  id: string;
  title: string;
  total: number;
  created_at: string;
  sent_at: string | null;
  viewed_at: string | null;
  responded_at: string | null;
  status: Status;
  client_id: string | null;
  public_token: string | null;
  services: any;
  payment_terms: PaymentTerms | null;
  client_snapshot: any;
  app_clients?: { name: string } | null;
}

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'rascunho', label: 'Rascunho' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'visto', label: 'Visto' },
  { value: 'aceite', label: 'Aceite' },
  { value: 'rejeitado', label: 'Cancelado' },
  { value: 'expirado', label: 'Expirado' },
];

const fmt = (v: number) =>
  v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

const daysSince = (iso: string | Date) =>
  Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

const PAGE_SIZE = 10;

type StatusFilter = 'todos' | Status;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** Lista compacta de páginas: 1 2 3 … 8 9 10 */
function pageList(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, 2, 3, total - 2, total - 1, total, current - 1, current, current + 1]);
  const pages = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  pages.forEach((n, i) => {
    if (i > 0 && n - pages[i - 1] > 1) out.push('gap');
    out.push(n);
  });
  return out;
}

export default function AppQuotes() {
  const { user } = useAppAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [search, setSearch] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Pagamentos recebidos por orçamento. `null` enquanto a coluna não existir na base de dados.
  const [received, setReceived] = useState<Record<string, unknown> | null>(null);
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [page, setPage] = useState(1);
  const [sheet, setSheet] = useState<{ quote: QuoteRow; kind: 'actions' | 'share' } | null>(null);


  const load = async () => {
    const { data, error } = await supabase
      .from('app_quotes')
      .select(
        'id, title, total, created_at, sent_at, viewed_at, responded_at, status, client_id, public_token, services, payment_terms, client_snapshot, app_clients(name)',
      )
      .order('created_at', { ascending: false });
    if (error) {
      setFailed(true);
      setLoaded(true);
      toast.error('Não foi possível carregar os orçamentos.');
      return;
    }
    setFailed(false);
    if (data) setQuotes(data as any);
    setLoaded(true);
    // Consulta à parte: se a migração ainda não foi aplicada, a lista continua a funcionar.
    const { data: pay, error: payErr } = await supabase
      .from('app_quotes')
      .select('id, payments_received');
    setReceived(
      payErr || !pay ? null : Object.fromEntries(pay.map((r) => [r.id, r.payments_received])),
    );
  };
  useEffect(() => {
    if (user) void load();
  }, [user]);

  const handleDelete = async (id: string) => {
    if (!confirm('Eliminar este orçamento?')) return;
    const { error } = await supabase.from('app_quotes').delete().eq('id', id);
    if (error) return toast.error('Erro a eliminar.');
    toast.success('Eliminado.');
    void load();
  };

  const updateStatus = async (q: QuoteRow, status: Status) => {
    if (q.status === status) return;
    const patch: any = { status };
    if (status === 'enviado' && !q.sent_at) patch.sent_at = new Date().toISOString();
    if (status === 'visto' && !q.viewed_at) patch.viewed_at = new Date().toISOString();
    if ((status === 'aceite' || status === 'rejeitado') && !q.responded_at)
      patch.responded_at = new Date().toISOString();
    const { error } = await supabase.from('app_quotes').update(patch).eq('id', q.id);
    if (error) return toast.error('Erro a atualizar.');
    if (user) {
      await supabase.from('quote_status_history').insert({
        quote_id: q.id,
        user_id: user.id,
        status,
        source: 'manual',
      });
    }
    toast.success('Estado atualizado.');
    void load();
  };

  const copyLink = async (q: QuoteRow) => {
    if (!q.public_token) return toast.error('Sem link público.');
    const url = buildQuoteShareUrl(window.location.origin, q.public_token, 'copy_link');
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado.');
    } catch {
      toast.error('Não foi possível copiar.');
    }
  };

  const shareWhatsapp = (q: QuoteRow) => {
    if (!q.public_token) return toast.error('Sem link público.');
    const url = buildQuoteShareUrl(window.location.origin, q.public_token, 'whatsapp');
    const text = encodeURIComponent(`Olá! Aqui está o orçamento «${q.title}»: ${url}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const shareEmail = (q: QuoteRow) => {
    if (!q.public_token) return toast.error('Sem link público.');
    const url = buildQuoteShareUrl(window.location.origin, q.public_token, 'email');
    const subject = encodeURIComponent(`Orçamento: ${q.title}`);
    const body = encodeURIComponent(`Olá,\n\nSegue o orçamento «${q.title}»:\n${url}\n\nObrigado!`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const handleDuplicate = async (q: QuoteRow) => {
    if (!user) return;
    const res = await duplicateQuote(q.id, user.id);
    if (res.error === 'quota') {
      toast.error('Atingiu o limite de orçamentos deste mês. Veja os planos para continuar.');
      return;
    }
    if (res.error || !res.id) return toast.error('Não foi possível duplicar.');
    toast.success('Orçamento duplicado.');
    navigate(`/app/quotes/${res.id}`);
  };

  const range = useMemo(() => periodRange(period), [period]);
  const tracking = useMemo(() => computeTracking(quotes, range), [quotes, range]);
  const receivables = useMemo(
    () =>
      computeReceivables(
        quotes.map((q) => ({ ...q, payments_received: received?.[q.id] })),
        range,
      ),
    [quotes, range, received],
  );

  // Compute payment-due days for an accepted quote (oldest overdue installment)
  const paymentDueDays = (q: QuoteRow): number | null => {
    if (q.status !== 'aceite') return null;
    const anchor = q.responded_at ?? q.sent_at ?? q.created_at;
    const parts = expandInstallments(q.payment_terms ?? null, Number(q.total || 0), anchor);
    let max = 0;
    for (const p of parts) {
      const d = daysSince(p.dueDate);
      if (d >= 1 && d > max) max = d;
    }
    return max || null;
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { todos: quotes.length };
    for (const q of quotes) c[q.status] = (c[q.status] ?? 0) + 1;
    return c;
  }, [quotes]);

  const filtered = quotes.filter(
    (q) =>
      (statusFilter === 'todos' || q.status === statusFilter) &&
      [q.title, q.app_clients?.name, q.client_snapshot?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const filterOptions: { value: StatusFilter; label: string }[] = [
    { value: 'todos', label: 'Todos' },
    ...STATUS_OPTIONS,
  ];
  const activeFilterLabel = filterOptions.find((o) => o.value === statusFilter)?.label ?? 'Todos';

  const periodLabel = PERIOD_OPTIONS.find((o) => o.value === period)?.label ?? 'Este mês';

  const periodMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2">
          <History className="h-4 w-4" />
          {periodLabel}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {PERIOD_OPTIONS.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => setPeriod(o.value)}>
            <span className="flex-1">{o.label}</span>
            {period === o.value && <Check className="h-4 w-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const showViewed = () => {
    setStatusFilter('visto');
    setSearch('');
    setPage(1);
    document.getElementById('quotes-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-24 md:pb-0">
      <PageHeader
        title="Orçamentos"
        description="Crie, envie e acompanhe os seus orçamentos."
        trailing={periodMenu}
        actions={
          <Button asChild className="gap-2">
            <Link to="/app/quotes/new">
              <Plus className="h-4 w-4" /> Novo orçamento
            </Link>
          </Button>
        }
      />
      <MobilePrimaryAction
        label="Novo orçamento"
        onClick={() => navigate('/app/quotes/new')}
        to="/app/quotes/new"
        hideInline
      />

      {failed ? (
        <section className="rounded-lg border border-border bg-card">
          <EmptyState
            tone="error"
            icon={RotateCw}
            title="Algo correu mal…"
            description="Não foi possível carregar os orçamentos. Verifique a ligação e tente outra vez."
            actions={<Button onClick={() => void load()}>Tentar novamente</Button>}
          />
        </section>
      ) : loaded && quotes.length === 0 ? (
        <section className="rounded-lg border border-border bg-card px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-accent-soft text-accent-soft-foreground">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-h3 mt-4">Crie o seu primeiro orçamento</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Junte os serviços e materiais, envie o link ao cliente e acompanhe aqui quando o vir e responder.
          </p>
          <Button asChild className="mt-6 hidden gap-2 md:inline-flex">
            <Link to="/app/quotes/new">
              <Plus className="h-4 w-4" /> Novo orçamento
            </Link>
          </Button>
        </section>
      ) : (
        <>
          <WidgetCarousel>
            {[
              <TrackingWidget key="tracking" {...tracking} onShowViewed={showViewed} />,
              <ReceivablesWidget
                key="receivables"
                approved={receivables.approved}
                open={receivables.open}
                received={received ? receivables.received : null}
              />,
            ]}
          </WidgetCarousel>

          <section id="quotes-table" className="scroll-mt-24 rounded-lg border border-border bg-card">
            <header className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:px-5">
              <div className="hidden items-center gap-3 md:flex">
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-card">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </div>
                <h2 className="text-card-title">Orçamentos</h2>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                {/* Filtro — web: menu; mobile: chips */}
                <div className="hidden md:block">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-2">
                        {activeFilterLabel}
                        <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                          {counts[statusFilter] ?? 0}
                        </span>
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {filterOptions.map((o) => (
                        <DropdownMenuItem
                          key={o.value}
                          onClick={() => {
                            setStatusFilter(o.value);
                            setPage(1);
                          }}
                        >
                          <span className="flex-1">{o.label}</span>
                          <span className="text-xs text-muted-foreground">{counts[o.value] ?? 0}</span>
                          {statusFilter === o.value && <Check className="ml-2 h-4 w-4" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {filterOptions.map((o) => {
                    const on = statusFilter === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => {
                          setStatusFilter(o.value);
                          setPage(1);
                        }}
                        className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold ${
                          on
                            ? 'border-brand-dark bg-brand-dark text-primary-foreground'
                            : 'border-border bg-card text-foreground'
                        }`}
                      >
                        {o.label}
                        <span className={on ? 'opacity-80' : 'text-muted-foreground'}>{counts[o.value] ?? 0}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative md:w-72">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Pesquisar orçamentos"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className="pl-9"
                  />
                </div>
              </div>
            </header>

            {/* Cabeçalho das colunas (web) */}
            <div className="hidden border-y border-border bg-muted/50 px-5 py-3 text-xs text-muted-foreground md:grid md:grid-cols-[minmax(0,1fr)_96px_250px_110px_220px] md:gap-4">
              <div>Orçamento</div>
              <div>Data</div>
              <div>Estado</div>
              <div className="text-right">Valor</div>
              <div />
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="Nenhum orçamento encontrado"
                description="Experimente outro título ou cliente, ou limpe os filtros."
                className="border-t border-border"
                actions={
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setStatusFilter('todos');
                        setPage(1);
                      }}
                    >
                      Limpar pesquisa
                    </Button>
                    <Button asChild className="gap-2">
                      <Link to="/app/quotes/new">
                        <Plus className="h-4 w-4" /> Novo orçamento
                      </Link>
                    </Button>
                  </>
                }
              />
            ) : (
              <div className="divide-y divide-border">
                {pageRows.map((q) => {
                  const clientName = q.app_clients?.name ?? q.client_snapshot?.name ?? null;
                  const dueDays = paymentDueDays(q);
                  const date = new Date(q.created_at).toLocaleDateString('pt-PT');
                  return isMobile ? (
                    <div
                      key={q.id}
                      className="flex cursor-pointer items-start gap-3 px-4 py-3 active:bg-muted/50"
                      onClick={() => navigate(`/app/quotes/${q.id}`)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{q.title}</div>
                        <div className="mt-0.5 truncate text-sm text-muted-foreground">
                          {date}
                          {clientName ? ` · ${clientName}` : ''}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <div className="font-bold tabular-nums">{fmt(Number(q.total))}</div>
                        <SmartStatusBadge
                          status={q.status}
                          viewed_at={q.viewed_at}
                          payment_due_days={dueDays}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-mr-2 shrink-0"
                        aria-label="Ações"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSheet({ quote: q, kind: 'actions' });
                        }}
                      >
                        <MoreHorizontal className="h-5 w-5" />
                      </Button>
                    </div>
                  ) : (
                    <div
                      key={q.id}
                      className="grid cursor-pointer items-center gap-4 px-5 py-3 hover:bg-muted/30 md:grid-cols-[minmax(0,1fr)_96px_250px_110px_220px]"
                      onClick={() => navigate(`/app/quotes/${q.id}`)}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-muted-foreground">
                          {initials(clientName ?? q.title)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{q.title}</div>
                          <div className="truncate text-sm text-muted-foreground">{clientName ?? '—'}</div>
                        </div>
                      </div>

                      <div className="text-sm text-muted-foreground tabular-nums">{date}</div>

                      <div className="min-w-0">
                        <SmartStatusBadge
                          status={q.status}
                          viewed_at={q.viewed_at}
                          payment_due_days={dueDays}
                        />
                      </div>

                      <div className="text-right text-sm font-semibold tabular-nums">
                        {fmt(Number(q.total))}
                      </div>

                      <div
                        className="flex items-center justify-end gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="gap-2">
                              <MoreHorizontal className="h-4 w-4" /> Ações
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56">
                            <DropdownMenuItem onClick={() => navigate(`/app/quotes/${q.id}`)}>
                              <Pencil className="mr-2 h-4 w-4" /> Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(q)}>
                              <CopyPlus className="mr-2 h-4 w-4" /> Duplicar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="flex items-center gap-2 text-xs">
                              <CircleDot className="h-3.5 w-3.5" /> Mudar estado
                            </DropdownMenuLabel>
                            {STATUS_OPTIONS.map((st) => (
                              <DropdownMenuItem key={st.value} onClick={() => updateStatus(q, st.value)}>
                                <span className="flex-1">{st.label}</span>
                                {q.status === st.value && <Check className="h-3.5 w-3.5" />}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(q.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" className="gap-2">
                              <Share2 className="h-4 w-4" /> Partilhar
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => shareEmail(q)}>
                              <Mail className="mr-2 h-4 w-4" /> Enviar por email
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => shareWhatsapp(q)}>
                              <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => copyLink(q)}>
                              <Link2 className="mr-2 h-4 w-4" /> Copiar link
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pageCount > 1 && (
              <nav
                aria-label="Paginação"
                className="flex items-center justify-between gap-2 border-t border-border p-4 md:px-5"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Anterior</span>
                </Button>

                <div className="hidden items-center gap-2 md:flex">
                  {pageList(currentPage, pageCount).map((n, i) =>
                    n === 'gap' ? (
                      <span key={`gap-${i}`} className="px-1 text-muted-foreground">
                        …
                      </span>
                    ) : (
                      <Button
                        key={n}
                        variant={n === currentPage ? 'secondary' : 'outline'}
                        size="sm"
                        className="w-10 px-0"
                        aria-current={n === currentPage ? 'page' : undefined}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </Button>
                    ),
                  )}
                </div>
                <span className="text-sm text-muted-foreground md:hidden">
                  {currentPage} / {pageCount}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <span className="hidden sm:inline">Seguinte</span> <ArrowRight className="h-4 w-4" />
                </Button>
              </nav>
            )}
          </section>
        </>
      )}

      <Sheet open={!!sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl p-0 max-h-[90vh] overflow-y-auto"
        >
          {sheet && (
            <>
              <SheetHeader className="px-5 pt-5 pb-3 text-left">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
                <SheetTitle className="text-xl">
                  {sheet.kind === 'actions' ? 'Ações' : 'Partilhar'}
                </SheetTitle>
                <p className="text-sm text-muted-foreground truncate">
                  {sheet.quote.title}
                </p>
              </SheetHeader>

              <div className="px-2 pb-6">
                {sheet.kind === 'actions' ? (
                  <div className="flex flex-col">
                    <div className="px-3 pt-4 pb-2 text-overline text-muted-foreground flex items-center gap-2">
                      <CircleDot className="h-3.5 w-3.5" /> Mudar estado
                    </div>
                    {STATUS_OPTIONS.map((s) => (
                      <button
                        key={s.value}
                        onClick={async () => {
                          await updateStatus(sheet.quote, s.value);
                          setSheet(null);
                        }}
                        className="flex items-center justify-between h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted"
                      >
                        <span>{s.label}</span>
                        {sheet.quote.status === s.value && (
                          <Check className="h-5 w-5 text-primary" />
                        )}
                      </button>
                    ))}

                    <div className="h-px bg-border my-2 mx-3" />
                    <div className="px-3 pt-4 pb-2 text-overline text-muted-foreground flex items-center gap-2">
                      <Share2 className="h-3.5 w-3.5" /> Partilhar
                    </div>
                    <SheetButton
                      icon={Mail}
                      label="Enviar por email"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        shareEmail(q);
                      }}
                    />
                    <SheetButton
                      icon={MessageCircle}
                      label="WhatsApp"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        shareWhatsapp(q);
                      }}
                    />
                    <SheetButton
                      icon={Share2}
                      label="Copiar link"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        copyLink(q);
                      }}
                    />

                    <div className="h-px bg-border my-2 mx-3" />
                    <SheetButton
                      icon={Pencil}
                      label="Editar"
                      onClick={() => {
                        const id = sheet.quote.id;
                        setSheet(null);
                        navigate(`/app/quotes/${id}`);
                      }}
                    />
                    <SheetButton
                      icon={CopyPlus}
                      label="Duplicar"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        handleDuplicate(q);
                      }}
                    />
                    <SheetButton
                      icon={Trash2}
                      label="Eliminar"
                      destructive
                      onClick={() => {
                        const id = sheet.quote.id;
                        setSheet(null);
                        handleDelete(id);
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col">
                    <SheetButton
                      icon={Mail}
                      label="Enviar por email"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        shareEmail(q);
                      }}
                    />
                    <SheetButton
                      icon={MessageCircle}
                      label="WhatsApp"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        shareWhatsapp(q);
                      }}
                    />
                    <div className="h-px bg-border my-2 mx-3" />
                    <SheetButton
                      icon={Share2}
                      label="Copiar link"
                      onClick={() => {
                        const q = sheet.quote;
                        setSheet(null);
                        copyLink(q);
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SheetButton({
  icon: Icon,
  label,
  onClick,
  destructive,
}: {
  icon: any;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 h-14 px-3 rounded-lg text-base hover:bg-muted/50 active:bg-muted text-left ${
        destructive ? 'text-destructive' : ''
      }`}
    >
      <Icon className="h-5 w-5" />
      <span>{label}</span>
    </button>
  );
}
