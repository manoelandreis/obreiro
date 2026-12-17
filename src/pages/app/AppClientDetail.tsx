import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileText, Mail, MapPin, Phone, Plus, RotateCw, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/app/PageHeader';
import { MobileActionBar } from '@/components/app/MobileActionBar';
import { EmptyState } from '@/components/app/EmptyState';
import { SmartStatusBadge } from '@/components/app/QuoteStatusBadge';
import { ClientFormSheet, type CreatedClient } from '@/components/app/ClientFormSheet';
import { parseReceived, receivedTotal } from '@/lib/paymentsReceived';
import type { QuoteStatus } from '@/lib/quoteOverview';

interface ClientRow extends CreatedClient {
  created_at: string;
}

interface ClientQuote {
  id: string;
  title: string;
  total: number;
  created_at: string;
  status: QuoteStatus;
  viewed_at: string | null;
  payments_received?: unknown;
}

const eur = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

const monthYear = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });

export default function AppClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAppAuth();
  const [client, setClient] = useState<ClientRow | null>(null);
  const [quotes, setQuotes] = useState<ClientQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const load = async () => {
    if (!id || !user) return;
    setLoading(true);
    setFailed(false);
    const [c, q] = await Promise.all([
      supabase.from('app_clients').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('app_quotes')
        .select('id, title, total, created_at, status, viewed_at')
        .eq('client_id', id)
        .order('created_at', { ascending: false }),
    ]);
    if (c.error || q.error) {
      setFailed(true);
      toast.error('Não foi possível carregar o cliente.');
      setLoading(false);
      return;
    }
    setClient((c.data as ClientRow | null) ?? null);
    const rows = (q.data ?? []) as ClientQuote[];
    // Pagamentos recebidos: consulta à parte, para funcionar antes de a migração ser aplicada.
    const { data: pay, error: payErr } = await supabase
      .from('app_quotes')
      .select('id, payments_received')
      .eq('client_id', id);
    const byId = payErr || !pay ? null : Object.fromEntries(pay.map((r) => [r.id, r.payments_received]));
    setQuotes(rows.map((r) => ({ ...r, payments_received: byId?.[r.id] })));
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  const totals = useMemo(() => {
    const sent = quotes.filter((q) => q.status !== 'rascunho');
    const accepted = quotes.filter((q) => q.status === 'aceite');
    const sum = (list: ClientQuote[]) => list.reduce((a, q) => a + Number(q.total || 0), 0);
    const received = accepted.reduce(
      (a, q) => a + Math.min(Number(q.total || 0), receivedTotal(parseReceived(q.payments_received))),
      0,
    );
    return { quoted: sum(sent), accepted: sum(accepted), pending: Math.max(0, sum(accepted) - received) };
  }, [quotes]);

  if (loading) {
    return <div className="text-sm text-muted-foreground">A carregar...</div>;
  }

  if (failed) {
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Cliente" backTo="/app/clients" />
        <EmptyState
          tone="error"
          icon={RotateCw}
          title="Algo correu mal…"
          description="Não foi possível carregar este cliente. Verifique a ligação e tente outra vez."
          actions={<Button onClick={() => void load()}>Tentar novamente</Button>}
        />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Cliente" backTo="/app/clients" />
        <EmptyState
          icon={UserX}
          title="Cliente não encontrado"
          description="Este cliente pode ter sido eliminado."
          actions={
            <Button asChild variant="outline">
              <Link to="/app/clients">Ver clientes</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const newQuote = () => navigate(`/app/quotes/new?client=${client.id}`);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-0">
      <PageHeader
        title={client.name}
        description={`Cliente desde ${monthYear(client.created_at)} · ${quotes.length} ${quotes.length === 1 ? 'orçamento' : 'orçamentos'}`}
        backTo="/app/clients"
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Editar cliente
            </Button>
            <Button className="gap-2" onClick={newQuote}>
              <Plus className="h-4 w-4" /> Novo orçamento
            </Button>
          </>
        }
      />

      <section className="rounded-lg border border-border bg-card p-4 md:p-6">
        <h2 className="text-overline text-muted-foreground mb-3">Contactos</h2>
        <ul className="grid gap-3 text-sm md:grid-cols-2">
          <li className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            {client.phone ?? <span className="text-muted-foreground">Sem telefone</span>}
          </li>
          <li className="flex items-center gap-2 min-w-0">
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
            {client.email ? <span className="truncate">{client.email}</span> : <span className="text-muted-foreground">Sem email</span>}
          </li>
          <li className="flex items-center gap-2 md:col-span-2">
            <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
            {client.address ?? <span className="text-muted-foreground">Sem morada</span>}
          </li>
        </ul>
      </section>

      <div className="grid grid-cols-3 gap-3 md:gap-4">
        {[
          { label: 'Orçado', value: totals.quoted },
          { label: 'Aceite', value: totals.accepted },
          { label: 'Por receber', value: totals.pending },
        ].map((t) => (
          <div key={t.label} className="rounded-lg border border-border bg-card p-3 md:p-4">
            <div className="text-overline text-muted-foreground">{t.label}</div>
            <div className="mt-2 text-lg font-semibold tabular-nums md:text-metric">{eur(t.value)}</div>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-border bg-card">
        <header className="flex items-center gap-3 p-4 md:px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border">
            <FileText className="h-4 w-4 text-muted-foreground" />
          </div>
          <h2 className="text-card-title">Orçamentos</h2>
        </header>
        {quotes.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Ainda sem orçamentos"
            description="Crie o primeiro orçamento para este cliente."
            className="border-t border-border"
            actions={
              <Button className="hidden gap-2 md:inline-flex" onClick={newQuote}>
                <Plus className="h-4 w-4" /> Novo orçamento
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {quotes.map((q) => (
              <li key={q.id}>
                <Link
                  to={`/app/quotes/${q.id}`}
                  className="flex flex-col gap-2 px-4 py-3 hover:bg-muted/30 md:grid md:grid-cols-[minmax(0,1fr)_96px_250px_110px] md:items-center md:gap-4 md:px-5"
                >
                  <span className="truncate text-sm font-medium">{q.title}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {new Date(q.created_at).toLocaleDateString('pt-PT')}
                  </span>
                  <span className="min-w-0">
                    <SmartStatusBadge status={q.status} viewed_at={q.viewed_at} />
                  </span>
                  <span className="text-sm font-semibold tabular-nums md:text-right">{eur(Number(q.total))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MobileActionBar
        secondary={{ label: 'Editar', onClick: () => setEditOpen(true) }}
        primary={{ label: 'Novo orçamento', icon: Plus, onClick: newQuote }}
      />

      <ClientFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        userId={user?.id}
        client={client}
        onUpdated={(c) => setClient({ ...client, ...c })}
      />
    </div>
  );
}
