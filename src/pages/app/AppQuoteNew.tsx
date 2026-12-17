import { useEffect, useState } from 'react';
import { PromptAssistant, type PromptQuoteResult } from '@/components/app/quote-new/PromptAssistant';
import { useNavigate, useParams } from 'react-router-dom';
import { CollapsibleSection } from '@/components/app/CollapsibleSection';
import { QuoteAttachments } from '@/components/app/QuoteAttachments';
import { Image as ImageIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { FeatureGate } from '@/components/app/FeatureGate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Building2, ArrowLeft, Eye, Save, Sparkles, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/app/PageHeader';
import { MobileActionBar } from '@/components/app/MobileActionBar';
import { ClientFormSheet } from '@/components/app/ClientFormSheet';
import { ClientSection } from '@/components/app/quote-new/ClientSection';
import { ServicesSection } from '@/components/app/quote-new/ServicesSection';
import { PaymentSection } from '@/components/app/quote-new/PaymentSection';
import { NotesSection } from '@/components/app/quote-new/NotesSection';
import { PhotosSection, type DraftPhoto } from '@/components/app/quote-new/PhotosSection';
import { TemplateSection } from '@/components/app/quote-new/TemplateSection';
import { hasDetails, parseLayout, type QuoteExtras, type QuoteLayout, type ServiceDetails } from '@/lib/quoteLayout';
import { parseVatRegime, vatRate, type VatRegime } from '@/lib/vat';
import { nextQuoteNumber } from '@/lib/quoteNumber';
import { uploadDraftPhotos } from '@/lib/draftPhotoUpload';
import { saveGuestDraft, loadGuestDraft, clearGuestDraft } from '@/lib/guestDraft';
import {
  DEFAULT_PAYMENT_TERMS,
  type PaymentTerms, type CustomPaymentTemplate,
} from '@/lib/paymentTerms';

interface MaterialItem { id: string; name: string; quantity: number; unit: string; unitPrice: number; }
interface ServiceItem { id: string; name: string; description: string; pricePerHour: number; hours: number; materials: MaterialItem[]; details?: ServiceDetails; }
interface ClientRow { id: string; name: string; email: string | null; phone: string | null; address: string | null; }
interface QuoteTemplate { id: string; name: string; unit: string | null; default_price: number | null; }

const emptyMaterial = (): MaterialItem => ({ id: crypto.randomUUID(), name: '', quantity: 1, unit: 'un', unitPrice: 0 });
const emptyService = (): ServiceItem => ({ id: crypto.randomUUID(), name: '', description: '', pricePerHour: 0, hours: 1, materials: [] });
const fmt = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export default function AppQuoteNew() {
  const { user } = useAppAuth();
  const { limits, loading: subLoading } = useSubscription();
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const isEdit = !!editId;
  const [photoCount, setPhotoCount] = useState(0);

  // Company snapshot (from settings)
  const [company, setCompany] = useState({ name: '', email: '', phone: '', address: '', nif: '', iban: '', mbway: '', description: '' });

  // Clients
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [openNewClient, setOpenNewClient] = useState(false);

  // Quote
  const [title, setTitle] = useState('Orçamento');
  const [services, setServices] = useState<ServiceItem[]>([emptyService()]);
  const [notes, setNotes] = useState('');
  const [vatRegime, setVatRegime] = useState<VatRegime>('normal');
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(DEFAULT_PAYMENT_TERMS);
  const [paymentTemplates, setPaymentTemplates] = useState<CustomPaymentTemplate[]>([]);
  const [selectedPaymentKey, setSelectedPaymentKey] = useState<string>('100_end');
  const [templates, setTemplates] = useState<QuoteTemplate[]>([]);
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [layout, setLayout] = useState<QuoteLayout>('classic');
  const [extras, setExtras] = useState<QuoteExtras>({});
  const [expanded, setExpanded] = useState({ client: true, services: true, payment: false, notes: false, model: false, photos: false });
  const [defaultLayout, setDefaultLayout] = useState<QuoteLayout | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [mobileView, setMobileView] = useState<'form' | 'chat'>('form');
  const [isFirstQuote, setIsFirstQuote] = useState(false);
  const [saveAsDefault, setSaveAsDefault] = useState(true);
  const [fillingDetails, setFillingDetails] = useState(false);
  const [companyConfigured, setCompanyConfigured] = useState(true);
  const [quotaReached, setQuotaReached] = useState(false);

  const trackEvent = (event_type: string) => {
    void supabase.from('quote_events').insert({ event_type, session_id: crypto.randomUUID(), metadata: { user_id: user?.id } } as never);
  };

  // Free plan monthly quota — only blocks starting a NEW quote; editing is always free
  useEffect(() => {
    if (!user || isEdit || subLoading || limits.monthlyQuotes == null) { setQuotaReached(false); return; }
    const now = new Date();
    const monthRef = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
    void (async () => {
      const { data } = await supabase.from('quote_usage_monthly').select('quotes_created').eq('user_id', user.id).eq('month_ref', monthRef).maybeSingle();
      const reached = (data?.quotes_created ?? 0) >= (limits.monthlyQuotes as number);
      setQuotaReached(reached);
      if (reached) trackEvent('quota_limit_reached');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isEdit, subLoading, limits.monthlyQuotes]);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const [{ data: settings }, { data: cs }, { data: tpl }] = await Promise.all([
        supabase.from('app_user_settings').select('full_name, company_name, company_nif, company_email, company_phone, company_address, payment_iban, payment_mbway, company_description, default_payment_terms, payment_term_templates' as any).eq('user_id', user.id).maybeSingle(),
        supabase.from('app_clients').select('id, name, email, phone, address').order('name'),
        supabase.from('quote_templates').select('id, name, unit, default_price').eq('is_active', true),
      ]);
      if (settings) {
        const s = settings as any;
        setCompany({
          name: s.company_name || s.full_name || '',
          nif: s.company_nif || '',
          email: s.company_email || '',
          phone: s.company_phone || '',
          address: s.company_address || '',
          iban: s.payment_iban || '',
          mbway: s.payment_mbway || '',
          description: s.company_description || '',
        });
        setCompanyConfigured(!!(s.company_name || s.company_nif || s.company_email));
        const tpls: CustomPaymentTemplate[] = Array.isArray(s.payment_term_templates) ? s.payment_term_templates : [];
        setPaymentTemplates(tpls);
        if (s.default_payment_terms) {
          const dpt = s.default_payment_terms as PaymentTerms;
          setPaymentTerms(dpt);
          if (dpt.preset === 'custom') {
            const match = tpls.find((t) => JSON.stringify(t.installments) === JSON.stringify(dpt.installments));
            setSelectedPaymentKey(match ? `tpl:${match.id}` : (tpls[0] ? `tpl:${tpls[0].id}` : '100_end'));
          } else {
            setSelectedPaymentKey(dpt.preset);
          }
        }
      } else {
        setCompanyConfigured(false);
      }
      let clientList: ClientRow[] = cs || [];
      if (tpl) setTemplates(tpl as QuoteTemplate[]);
      const draft = !editId ? loadGuestDraft() : null;
      if (draft) {
        clearGuestDraft();
        setTitle(draft.title || 'Orçamento');
        if (Array.isArray(draft.services) && draft.services.length) setServices(draft.services as ServiceItem[]);
        setNotes(draft.notes || '');
        if (draft.paymentTerms) setPaymentTerms(draft.paymentTerms as PaymentTerms);
        if (draft.selectedPaymentKey) setSelectedPaymentKey(draft.selectedPaymentKey);
        setLayout(parseLayout(draft.layout));
        setVatRegime(parseVatRegime((draft as any).vatRegime));
        if (draft.extras) setExtras(draft.extras as QuoteExtras);
        if (draft.client) {
          const { data: nc } = await supabase.from('app_clients').insert({
            user_id: user.id, ...draft.client, rgpd_consent: true, rgpd_consent_at: new Date().toISOString(),
          }).select('id, name, email, phone, address').single();
          if (nc) { clientList = [...clientList, nc]; setSelectedClientId(nc.id); }
        }
        toast.success('Conta pronta! Reveja o orçamento e carregue em «Guardar Orçamento».');
      }
      setClients(clientList);
      // Modelo por defeito (Definições) e «primeiro orçamento»: consultas à parte e tolerantes a erro,
      // porque a coluna default_layout pode ainda não existir na base de dados.
      void (async () => {
        const { data: dl, error: dlErr } = await supabase.from('app_user_settings').select('default_layout' as any).eq('user_id', user.id).maybeSingle();
        const dv = !dlErr ? (dl as any)?.default_layout : null;
        if (dv) {
          setDefaultLayout(parseLayout(dv));
          if (!editId && !draft) setLayout(parseLayout(dv));
        }
        if (!editId) {
          const { count, error: cErr } = await supabase.from('app_quotes').select('id', { count: 'exact', head: true }).eq('user_id', user.id);
          if (!cErr && count === 0) setIsFirstQuote(true);
        }
      })();
      if (!editId) {
        // «Novo orçamento» a partir do detalhe de um cliente: /app/quotes/new?client=<id>
        const pre = new URLSearchParams(window.location.search).get('client');
        if (pre && clientList.some((c) => c.id === pre)) setSelectedClientId(pre);
      }
      if (editId) {
        const { data: q } = await supabase.from('app_quotes').select('title, client_id, services, notes, payment_terms, company_snapshot').eq('id', editId).maybeSingle();
        if (!q) { toast.error('Orçamento não encontrado.'); navigate('/app/quotes'); return; }
        setTitle(q.title || 'Orçamento');
        if (q.client_id) setSelectedClientId(q.client_id);
        const svc = Array.isArray(q.services) ? (q.services as any[]) : [];
        setServices(svc.length ? svc.map((s) => ({
          id: s.id || crypto.randomUUID(), name: s.name || '', description: s.description || '',
          pricePerHour: Number(s.pricePerHour) || 0, hours: Number(s.hours) || 0,
          details: s.details || undefined,
          materials: (s.materials || []).map((m: any) => ({ id: m.id || crypto.randomUUID(), name: m.name || '', quantity: Number(m.quantity) || 0, unit: m.unit || 'un', unitPrice: Number(m.unitPrice) || 0 })),
        })) : [emptyService()]);
        const snap = (q.company_snapshot || {}) as any;
        setLayout(parseLayout(snap.layout));
        setVatRegime(parseVatRegime(snap.vat_regime));
        if (snap.extras) setExtras(snap.extras);
        setNotes(q.notes || '');
        if (q.payment_terms) {
          const pt = q.payment_terms as unknown as PaymentTerms;
          setPaymentTerms(pt);
          setSelectedPaymentKey(pt.preset === 'custom' ? 'custom' : pt.preset);
        }
      }
    })();
  }, [user, editId]);

  // Service helpers
  const applyPrompt = (r: PromptQuoteResult) => {
    const newSvcs: ServiceItem[] = r.services.map((s) => ({
      id: crypto.randomUUID(), name: s.name, description: s.description,
      pricePerHour: Number(s.pricePerHour) || 0, hours: Number(s.hours) || 1,
      materials: s.materials.map((m) => ({ id: crypto.randomUUID(), name: m.name, quantity: Number(m.quantity) || 1, unit: m.unit || 'un', unitPrice: Number(m.unitPrice) || 0 })),
      details: { framing: s.framing, objective: s.objective, steps: s.steps, specs: s.specs },
    }));
    setServices((prev) => {
      const kept = prev.filter((s) => s.name.trim() || s.materials.length);
      return [...kept, ...newSvcs];
    });
    if (r.title && (!title || title === 'Orçamento')) setTitle(r.title);
    if (r.importantNotes) setNotes((prev) => prev.trim() ? prev : r.importantNotes);
    setExpanded((e) => ({ ...e, services: true }));
    setMobileView('form');
  };

  // Serviços com nome mas sem detalhe técnico (relevante no modelo «Detalhado»)
  const missingDetailsCount = services.filter((s) => s.name.trim() && !hasDetails(s.details)).length;

  const showServices = () => {
    setExpanded((e) => ({ ...e, services: true }));
    setMobileView('form');
    setTimeout(() => document.getElementById('servicos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Preenche só o detalhe técnico em falta, sem tocar em preços, horas ou materiais.
  const fillMissingDetails = async () => {
    const missing = services.filter((s) => s.name.trim() && !hasDetails(s.details));
    if (!missing.length) return;
    setFillingDetails(true);
    const text = missing
      .map((s, i) => `${i + 1}. ${s.name}${s.description ? ` — ${s.description}` : ''}`)
      .join('\n');
    const { data, error } = await supabase.functions.invoke('quote-from-prompt', {
      body: { text: `Serviços a detalhar (um por linha):\n${text}`, layout: 'detailed' },
    });
    setFillingDetails(false);
    if (error || !Array.isArray(data?.services)) {
      toast.error('Não foi possível preencher o detalhe técnico. Tente novamente.');
      return;
    }
    const results = data.services as PromptQuoteResult['services'];
    const byId = new Map<string, ServiceDetails>();
    missing.forEach((svc, i) => {
      const r = results[i];
      if (r) byId.set(svc.id, { framing: r.framing, objective: r.objective, steps: r.steps, specs: r.specs });
    });
    setServices((prev) => prev.map((s) => (byId.has(s.id) && !hasDetails(s.details) ? { ...s, details: byId.get(s.id) } : s)));
    toast.success('Detalhe técnico preenchido. Reveja os textos antes de guardar.');
  };

  const addService = () => setServices([...services, emptyService()]);
  const removeService = (id: string) => setServices(services.filter((s) => s.id !== id));
  const updateService = (id: string, field: keyof Omit<ServiceItem, 'id' | 'materials'>, value: string | number) =>
    setServices(services.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  const updateDetails = (id: string, field: keyof ServiceDetails, value: string) =>
    setServices(services.map((s) => (s.id === id ? { ...s, details: { ...(s.details || {}), [field]: value } } : s)));
  const addMaterial = (sid: string) =>
    setServices(services.map((s) => s.id === sid ? { ...s, materials: [...s.materials, emptyMaterial()] } : s));
  const removeMaterial = (sid: string, mid: string) =>
    setServices(services.map((s) => s.id === sid ? { ...s, materials: s.materials.filter((m) => m.id !== mid) } : s));
  const updateMaterial = (sid: string, mid: string, field: keyof MaterialItem, value: string | number) =>
    setServices(services.map((s) => s.id === sid
      ? { ...s, materials: s.materials.map((m) => (m.id === mid ? { ...m, [field]: value } : m)) }
      : s));
  const addTemplateAsMaterial = (sid: string, t: QuoteTemplate) =>
    setServices(services.map((s) => s.id === sid
      ? { ...s, materials: [...s.materials, { id: crypto.randomUUID(), name: t.name, quantity: 1, unit: t.unit || 'un', unitPrice: Number(t.default_price) || 0 }] }
      : s));

  // Totals
  const serviceTotal = (s: ServiceItem) => s.pricePerHour * s.hours + s.materials.reduce((a, m) => a + m.quantity * m.unitPrice, 0);
  const subtotal = services.reduce((a, s) => a + serviceTotal(s), 0);
  const iva = Math.round(subtotal * vatRate(vatRegime)) / 100;
  const total = subtotal + iva;

  const toggle = (k: keyof typeof expanded) => setExpanded((p) => ({ ...p, [k]: !p[k] }));

  // Rebuild the job's groups/tasks/materials from current services, keeping done/obtained by matching text
  const syncJobItems = async (jobId: string) => {
    if (!user) return;
    const uid = user.id;
    const doneSet = new Set<string>();
    const obtainedSet = new Set<string>();
    const { data: oldGroups } = await supabase.from('app_job_groups').select('id').eq('job_id', jobId);
    const gids = (oldGroups || []).map((g) => g.id);
    if (gids.length) {
      const [{ data: ot }, { data: om }] = await Promise.all([
        supabase.from('app_job_tasks').select('description, done').in('group_id', gids),
        supabase.from('app_job_materials').select('description, obtained').in('group_id', gids),
      ]);
      (ot || []).forEach((t) => t.done && doneSet.add(t.description));
      (om || []).forEach((m) => m.obtained && obtainedSet.add(m.description));
      await supabase.from('app_job_tasks').delete().in('group_id', gids);
      await supabase.from('app_job_materials').delete().in('group_id', gids);
      await supabase.from('app_job_groups').delete().in('id', gids);
    }
    const validServices = services.filter((s) => s.name.trim());
    for (let i = 0; i < validServices.length; i++) {
      const s = validServices[i];
      const { data: group } = await supabase
        .from('app_job_groups')
        .insert({ user_id: uid, job_id: jobId, name: s.name.trim(), sort_order: i })
        .select('id')
        .maybeSingle();
      if (!group) continue;

      const tasks: { user_id: string; group_id: string; description: string; sort_order: number; done: boolean }[] = [];
      if (s.description?.trim()) {
        tasks.push({ user_id: uid, group_id: group.id, description: s.description.trim(), sort_order: 0, done: doneSet.has(s.description.trim()) });
      }
      if (s.hours > 0) {
        tasks.push({
          user_id: uid,
          group_id: group.id,
          description: `Mão de obra: ${s.hours}h × ${s.pricePerHour.toFixed(2)} €/h`,
          sort_order: tasks.length,
          done: doneSet.has(`Mão de obra: ${s.hours}h × ${s.pricePerHour.toFixed(2)} €/h`),
        });
      }
      if (tasks.length) await supabase.from('app_job_tasks').insert(tasks);

      if (s.materials.length) {
        await supabase.from('app_job_materials').insert(
          s.materials
            .filter((m) => m.name.trim())
            .map((m, idx) => ({
              user_id: uid,
              group_id: group.id,
              description: `${m.name} — ${m.quantity} ${m.unit || 'un'} × ${Number(m.unitPrice).toFixed(2)} €`,
              sort_order: idx,
              obtained: obtainedSet.has(`${m.name} — ${m.quantity} ${m.unit || 'un'} × ${Number(m.unitPrice).toFixed(2)} €`),
            }))
        );
      }
    }

  };

  // Campos extra das Definições copiados para o snapshot do orçamento novo. Consulta tolerante: sem as colunas, devolve só o número.
  const loadSnapshotExtras = async (): Promise<Record<string, unknown>> => {
    if (!user) return {};
    const { data, error } = await supabase
      .from('app_user_settings')
      .select('company_license, company_postal_code, company_city, payment_holder, payment_other, default_signer, show_iban, show_mbway, payment_reference_required, quote_number_prefix' as any)
      .eq('user_id', user.id).maybeSingle();
    const d = !error ? ((data as any) ?? {}) : {};
    const out: Record<string, unknown> = {
      license: d.company_license || undefined, postal_code: d.company_postal_code || undefined, city: d.company_city || undefined,
      payment_holder: d.payment_holder || undefined, payment_other: d.payment_other || undefined, signer: d.default_signer || undefined,
      show_iban: d.show_iban ?? true, show_mbway: d.show_mbway ?? true, payment_reference: !!d.payment_reference_required,
    };
    try { out.quote_number = await nextQuoteNumber(d.quote_number_prefix); } catch { /* sem número */ }
    return out;
  };

  const handleSave = async () => {
    if (!user) {
      if (!selectedClientId) return toast.error('Crie um cliente para o orçamento.');
      if (services.every((s) => !s.name.trim())) return toast.error('Adicione pelo menos um serviço.');
      const c = clients.find((x) => x.id === selectedClientId);
      saveGuestDraft({ vatRegime, title, services, notes, paymentTerms, selectedPaymentKey, layout, extras, client: c ? { name: c.name, email: c.email, phone: c.phone, address: c.address } : null });
      toast.success('Crie a sua conta grátis para guardar o orçamento.');
      navigate('/app/signup');
      return;
    }
    if (!selectedClientId) return toast.error('Selecione ou crie um cliente.');
    if (services.every((s) => !s.name.trim())) return toast.error('Adicione pelo menos um serviço.');
    const selectedClient = clients.find((c) => c.id === selectedClientId);
    setSaving(true);

    if (isEdit) {
      const { data: prev } = await supabase.from('app_quotes').select('company_snapshot').eq('id', editId!).maybeSingle();
      const prevSnap = ((prev?.company_snapshot as any) || {});
      const { data: updated, error: upErr } = await supabase.from('app_quotes').update({
        client_id: selectedClientId,
        title: title.trim() || 'Orçamento',
        client_snapshot: selectedClient as any,
        company_snapshot: { ...prevSnap, ...(company.description ? { description: company.description } : {}), layout, extras: null, vat_regime: vatRegime } as any,
        services: services as any,
        notes: notes.trim() || null,
        payment_terms: paymentTerms as any,
        subtotal, iva, total,
      }).eq('id', editId!).select('job_id').maybeSingle();
      if (upErr || !updated) { setSaving(false); return toast.error('Erro a atualizar orçamento.'); }
      if (updated.job_id) {
        await syncJobItems(updated.job_id);
        await supabase.from('app_jobs').update({ title: title.trim() || 'Orçamento', estimated_value: total, client_id: selectedClientId }).eq('id', updated.job_id);
      }
      setSaving(false);
      toast.success('Orçamento atualizado.');
      navigate(`/app/quotes/${editId}`);
      return;
    }

    const snapshotExtras = await loadSnapshotExtras();
    const { data: job, error: jobErr } = await supabase
      .from('app_jobs')
      .insert({
        user_id: user.id,
        client_id: selectedClientId,
        title: title.trim() || 'Orçamento',
        status: 'orcamento',
        estimated_value: total,
      })
      .select('id')
      .maybeSingle();

    if (jobErr || !job) {
      setSaving(false);
      return toast.error('Erro a criar trabalho associado.');
    }

    const { data: quote, error } = await supabase
      .from('app_quotes')
      .insert({
        user_id: user.id,
        client_id: selectedClientId,
        job_id: job.id,
        title: title.trim() || 'Orçamento',
        company_snapshot: { ...company, ...snapshotExtras, layout, extras: null, vat_regime: vatRegime } as any,
        client_snapshot: selectedClient as any,
        services: services as any,
        notes: notes.trim() || null,
        payment_terms: paymentTerms as any,
        subtotal,
        iva,
        total,
      })
      .select('id')
      .maybeSingle();

    if (error || !quote) {
      setSaving(false);
      return toast.error('Erro a guardar orçamento.');
    }

    await syncJobItems(job.id);

    // Primeiro orçamento: guardar o que foi preenchido em Pagamento e Notas como padrão (colunas já existentes).
    if (isFirstQuote && saveAsDefault) {
      const patch: Record<string, unknown> = { user_id: user.id, default_payment_terms: paymentTerms };
      if (notes.trim()) patch.company_terms = notes.trim();
      const { error: defErr } = await supabase.from('app_user_settings').upsert(patch as any, { onConflict: 'user_id' });
      if (defErr) toast.error('O orçamento foi guardado, mas não foi possível guardar o padrão nas Definições.');
    }

    const failedPhotos = limits.attachments ? await uploadDraftPhotos(user.id, quote.id, photos) : photos;
    setSaving(false);
    if (failedPhotos.length) {
      toast.error(`Orçamento guardado, mas ${failedPhotos.length} foto(s) não foram carregadas. Adicione-as novamente no detalhe do orçamento.`);
      navigate(`/app/quotes/${quote.id}`);
    } else {
      toast.success('Orçamento guardado e tarefas criadas.');
      navigate('/app/quotes');
    }
  };

  if (!isEdit && quotaReached) {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-6">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/app/quotes')}>
          <ArrowLeft className="h-4 w-4" /> Voltar aos orçamentos
        </Button>
        <div onClickCapture={(e) => { if ((e.target as HTMLElement).closest('a')) trackEvent('quota_upgrade_clicked'); }}>
          <FeatureGate
            feature="attachments"
            fallback={undefined}
            title="Atingiu os 5 orçamentos deste mês"
            description="Os seus orçamentos e clientes continuam todos disponíveis. Para criar mais este mês, faça upgrade para o Pro."
            forceLocked
          ><></></FeatureGate>
        </div>
      </div>
    );
  }

  const formSections = (
    <div className="min-w-0 space-y-4">
      <div className="rounded-lg border border-border bg-card p-4 md:px-6">
        <Label htmlFor="quote-title" className="text-card-title">Título</Label>
        <Input id="quote-title" className="mt-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Orçamento Pintura Sala" />
      </div>

      {user && isFirstQuote && (
        <div className="flex items-start gap-3 rounded-lg border border-info/30 bg-info-soft p-4 text-info-soft-foreground">
          <Info className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="text-sm">
            <strong>Primeiro orçamento:</strong> o que preencher em Pagamento e Notas fica guardado nas Definições para os próximos.
          </p>
        </div>
      )}

      {user && !companyConfigured && (
        <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-soft p-4">
          <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-warning-soft-foreground" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-warning-soft-foreground">Dados da empresa em falta</div>
            <p className="mt-1 text-sm text-warning-soft-foreground/90">
              Configure os dados da sua empresa em <strong>Definições</strong> para aparecerem automaticamente nos orçamentos.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/app/settings/empresa')}>Ir para Definições</Button>
        </div>
      )}

      <ClientSection
        clients={clients}
        selectedClientId={selectedClientId}
        onSelectClient={setSelectedClientId}
        onNewClient={() => setOpenNewClient(true)}
        expanded={expanded.client}
        onToggle={() => toggle('client')}
      />

      <ServicesSection
        services={services}
        templates={templates}
        subtotal={subtotal}
        expanded={expanded.services}
        onToggle={() => toggle('services')}
        onAddService={addService}
        onRemoveService={removeService}
        onUpdateService={updateService}
        onAddMaterial={addMaterial}
        onRemoveMaterial={removeMaterial}
        onUpdateMaterial={updateMaterial}
        onAddTemplateAsMaterial={addTemplateAsMaterial}
        showDetails={layout === 'detailed'}
        onUpdateDetails={updateDetails}
        onSetDetails={(id, d) => setServices((prev) => prev.map((s) => (s.id === id ? { ...s, details: d } : s)))}
        userId={user?.id}
      />

      <PaymentSection
        total={total}
        paymentTerms={paymentTerms}
        onPaymentTermsChange={setPaymentTerms}
        paymentTemplates={paymentTemplates}
        onPaymentTemplatesChange={setPaymentTemplates}
        selectedPaymentKey={selectedPaymentKey}
        onSelectedPaymentKeyChange={setSelectedPaymentKey}
        expanded={expanded.payment}
        onToggle={() => toggle('payment')}
        userId={user?.id}
        vatRegime={vatRegime}
        onVatRegimeChange={setVatRegime}
        iban={company.iban}
        mbway={company.mbway}
        showSaveDefault={!!user && isFirstQuote}
        saveAsDefault={saveAsDefault}
        onSaveAsDefaultChange={setSaveAsDefault}
      />

      <NotesSection
        notes={notes}
        onNotesChange={setNotes}
        expanded={expanded.notes}
        onToggle={() => toggle('notes')}
      />

      <TemplateSection
        layout={layout}
        onLayoutChange={setLayout}
        defaultLayout={defaultLayout}
        expanded={expanded.model}
        onToggle={() => toggle('model')}
        missingDetails={missingDetailsCount}
        onShowServices={showServices}
        onFillWithAssistant={() => void fillMissingDetails()}
        filling={fillingDetails}
        canFill={!!user}
      />

      {isEdit ? (
        <CollapsibleSection icon={ImageIcon} title="Fotos" summary={photoCount ? `${photoCount}/12 fotos` : 'Opcional'} open={expanded.photos} onToggle={() => toggle('photos')}>
          {limits.attachments ? (
            <QuoteAttachments quoteId={editId!} onCountChange={setPhotoCount} />
          ) : (
            <FeatureGate feature="attachments" title="Fotos disponíveis no plano Pro" description="Anexe fotos do trabalho aos seus orçamentos com o plano Pro."><></></FeatureGate>
          )}
        </CollapsibleSection>
      ) : limits.attachments ? (
        <PhotosSection
          photos={photos}
          onChange={setPhotos}
          expanded={expanded.photos}
          onToggle={() => toggle('photos')}
          disabled={saving}
        />
      ) : (
        <CollapsibleSection icon={ImageIcon} title="Fotos" summary="Plano Pro" open={expanded.photos} onToggle={() => toggle('photos')}>
          <FeatureGate feature="attachments" title="Fotos disponíveis no plano Pro" description="Anexe fotos do trabalho aos seus orçamentos com o plano Pro."><></></FeatureGate>
        </CollapsibleSection>
      )}
    </div>
  );

  return (
    <div className={cn('mx-auto space-y-6 pb-28 md:pb-0', assistantOpen ? 'max-w-7xl' : 'max-w-5xl')}>
      <PageHeader
        title={isEdit ? 'Editar orçamento' : 'Novo orçamento'}
        description="Preencha os dados do cliente, serviços e materiais."
        backTo={isEdit ? `/app/quotes/${editId}` : '/app/quotes'}
        actions={
          <>
            <div className="mr-2 text-right">
              <div className="text-h2 text-foreground">{fmt(total)}</div>
              <div className="text-xs text-muted-foreground">
                com IVA ({vatRate(vatRegime)}%) · {fmt(iva)}
              </div>
            </div>
            {!assistantOpen && (
              <Button variant="outline" className="gap-2" onClick={() => setAssistantOpen(true)}>
                <Sparkles className="h-4 w-4" /> Assistente
              </Button>
            )}
            <Button
              variant="outline"
              className="gap-2"
              disabled={saving || !isEdit}
              title={isEdit ? undefined : 'Guarde o orçamento para o pré-visualizar.'}
              onClick={() => navigate(`/app/quotes/${editId}/preview`)}
            >
              <Eye className="h-4 w-4" /> Pré-visualizar
            </Button>
            <Button className="gap-2" disabled={saving} onClick={handleSave}>
              <Save className="h-4 w-4" /> {saving ? 'A guardar...' : 'Guardar'}
            </Button>
          </>
        }
      />

      {/* Mobile: alternar entre formulário e conversa com o assistente */}
      <div role="tablist" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 md:hidden">
        {([['form', 'Formulário'], ['chat', 'Conversa']] as const).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={mobileView === v}
            onClick={() => setMobileView(v)}
            className={cn(
              'h-9 rounded-md text-sm font-medium transition-colors',
              mobileView === v ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={cn('gap-6', assistantOpen && 'md:grid md:grid-cols-[minmax(0,1fr)_380px] md:items-start')}>
        <div className={cn(mobileView === 'chat' && 'hidden md:block')}>{formSections}</div>
        <aside
          className={cn(
            'md:sticky md:top-6',
            mobileView === 'chat' ? 'block' : 'hidden',
            assistantOpen ? 'md:block' : 'md:hidden',
          )}
        >
          <PromptAssistant layout={layout} signedIn={!!user} onApply={applyPrompt} onCollapse={() => setAssistantOpen(false)} />
        </aside>
      </div>

      <MobileActionBar
        leading={
          <div>
            <div className="text-xs text-muted-foreground">Total c/ IVA</div>
            <div className="text-base font-semibold text-foreground">{fmt(total)}</div>
          </div>
        }
        primary={{ label: 'Guardar', icon: Save, onClick: () => void handleSave(), loading: saving }}
      />

      <ClientFormSheet
        open={openNewClient}
        onOpenChange={setOpenNewClient}
        userId={user?.id}
        onCreated={(c) => {
          setClients([...clients, { id: c.id, name: c.name, email: c.email, phone: c.phone, address: c.address }]);
          setSelectedClientId(c.id);
        }}
      />
    </div>
  );
}
