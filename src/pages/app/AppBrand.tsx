import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { FeatureGate } from '@/components/app/FeatureGate';
import { PageHeader } from '@/components/app/PageHeader';
import { MobileActionBar } from '@/components/app/MobileActionBar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { MobileSheetSelect, type SheetSelectOption } from '@/components/app/MobileSheetSelect';
import {
  Upload,
  Image as ImageIcon,
  Trash2,
  Loader2,
  Wallet,
  Plus,
  Pencil,
  Building2,
  FileText,
  Type,
  Crop,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DEFAULT_PAYMENT_TERMS,
  PAYMENT_PRESETS,
  PaymentPreset,
  PaymentTerms,
  CustomPaymentTemplate,
  createEmptyTemplate,
  expandInstallments,
  presetById,
  totalPercent,
} from '@/lib/paymentTerms';
import {
  TermsTemplate,
  createEmptyTermsTemplate,
  DEFAULT_TERMS_CONTENT,
} from '@/lib/termsTemplates';
import { SectionHeader } from '@/components/app/SectionHeader';
import { BusinessProfileCard } from '@/components/app/settings/BusinessProfileCard';
import { ExtraFieldsCard } from '@/components/app/settings/ExtraFieldsCard';
import { PaymentDisplayCard, NumberingCard } from '@/components/app/settings/PdfOptionsCard';
import { DefaultLayoutCard } from '@/components/app/settings/DefaultLayoutCard';
import { LogoEditor, type LogoKind, type LogoBg, type LogoEditorResult } from '@/components/app/LogoEditor';

import {
  validateEmail,
  validatePhonePT,
  validateMbway,
  validateNifPT,
  validateIbanPT,
  validateCompanyFields,
  type CompanyErrors,
} from '@/lib/companyValidation';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const fmt = (n: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(n);




export type BrandSection = 'empresa' | 'pagamentos' | 'orcamentos';

export default function AppBrand({ section = 'empresa' }: { section?: BrandSection }) {
  const { user } = useAppAuth();
  const { isPro } = useSubscription();

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoKind, setLogoKind] = useState<LogoKind>('icon');
  const [logoHeight, setLogoHeight] = useState<number>(44);
  const [logoBg, setLogoBg] = useState<LogoBg>('transparent');
  const [logoEditorOpen, setLogoEditorOpen] = useState(false);
  const [logoEditorFile, setLogoEditorFile] = useState<File | null>(null);
  const [colorPrimary, setColorPrimary] = useState('#1B3A5C');
  const [colorAccent, setColorAccent] = useState('#E8730A');
  const [description, setDescription] = useState('');
  const [validityDays, setValidityDays] = useState(30);
  // Company data
  const [companyName, setCompanyName] = useState('');
  const [companyNif, setCompanyNif] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [paymentMbway, setPaymentMbway] = useState('');
  const [paymentIban, setPaymentIban] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [companyErrors, setCompanyErrors] = useState<CompanyErrors>({});

  // Payment templates
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(DEFAULT_PAYMENT_TERMS);
  const [templates, setTemplates] = useState<CustomPaymentTemplate[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('100_end');
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [isNewTemplate, setIsNewTemplate] = useState(false);
  const [draft, setDraft] = useState<CustomPaymentTemplate | null>(null);
  const [deleteTplId, setDeleteTplId] = useState<string | null>(null);
  // Terms templates
  const [termsTemplates, setTermsTemplates] = useState<TermsTemplate[]>([]);
  const [selectedTermsKey, setSelectedTermsKey] = useState<string>('');
  const [termsDraft, setTermsDraft] = useState<TermsTemplate | null>(null);
  const [isNewTermsTpl, setIsNewTermsTpl] = useState(false);
  const [deleteTermsTplId, setDeleteTermsTplId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);


  const loadSignedUrl = async (path: string) => {
    const { data } = await supabase.storage
      .from('company-assets')
      .createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  };

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('app_user_settings')
        .select(
          'logo_url, logo_kind, logo_height, logo_bg, brand_color_primary, brand_color_accent, company_description, company_terms, quote_validity_days, company_name, company_nif, company_email, company_phone, company_address, payment_mbway, payment_iban, default_payment_terms, payment_term_templates, terms_templates' as any
        )
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) {
        const d: any = data;
        setLogoUrl(d.logo_url ?? null);
        if (d.logo_url) setLogoPreview(await loadSignedUrl(d.logo_url));
        setLogoKind((d.logo_kind as LogoKind) ?? 'icon');
        setLogoHeight(d.logo_height ?? 44);
        setLogoBg((d.logo_bg as LogoBg) ?? 'transparent');
        setColorPrimary(d.brand_color_primary ?? '#1B3A5C');
        setColorAccent(d.brand_color_accent ?? '#E8730A');
        setDescription(d.company_description ?? '');
        setValidityDays(d.quote_validity_days ?? 30);
        setCompanyName(d.company_name ?? '');
        setCompanyNif(d.company_nif ?? '');
        setCompanyEmail(d.company_email ?? '');
        setCompanyPhone(d.company_phone ?? '');
        setCompanyAddress(d.company_address ?? '');
        setPaymentMbway(d.payment_mbway ?? '');
        setPaymentIban(d.payment_iban ?? '');
        const tpls: CustomPaymentTemplate[] = Array.isArray(d.payment_term_templates) ? d.payment_term_templates : [];
        setTemplates(tpls);
        if (d.default_payment_terms) {
          const dpt = d.default_payment_terms as PaymentTerms;
          setPaymentTerms(dpt);
          if (dpt.preset === 'custom') {
            const match = tpls.find(t => JSON.stringify(t.installments) === JSON.stringify(dpt.installments));
            setSelectedKey(match ? `tpl:${match.id}` : (tpls[0] ? `tpl:${tpls[0].id}` : '100_end'));
          } else {
            setSelectedKey(dpt.preset);
          }
        }
        const ttpls: TermsTemplate[] = Array.isArray(d.terms_templates) ? d.terms_templates : [];
        const legacy: string | null = d.company_terms ?? null;
        let initialTerms = ttpls;
        let initialKey = '';
        if (ttpls.length === 0 && legacy && legacy.trim().length > 0) {
          // Migrate legacy single-string terms into a template
          const t: TermsTemplate = { ...createEmptyTermsTemplate('Termos padrão'), content: legacy };
          initialTerms = [t];
          initialKey = `ttpl:${t.id}`;
        } else if (ttpls.length > 0) {
          initialKey = `ttpl:${ttpls[0].id}`;
        }
        setTermsTemplates(initialTerms);
        setSelectedTermsKey(initialKey);
      }
      setLoading(false);
    })();
  }, [user]);

  const onPickLogo = () => fileRef.current?.click();

  const onLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    const okTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!okTypes.includes(file.type)) return toast.error('Formato não suportado. Use PNG, JPG, WEBP ou SVG.');
    if (file.size > MAX_LOGO_BYTES) {
      return toast.error(`Logo até 5MB. Este ficheiro tem ${(file.size / 1024 / 1024).toFixed(1)}MB.`);
    }
    setLogoEditorFile(file);
    setLogoEditorOpen(true);
  };

  const onLogoEditorApply = async (result: LogoEditorResult) => {
    if (!user) return;
    setLogoEditorOpen(false);
    setLogoKind(result.kind);
    setLogoBg(result.bg);
    setLogoHeight(result.height);

    // "Recortar novamente" on an existing SVG sends an empty keep file — only settings change
    const isKeepFile = result.file.size === 0 && result.file.name === 'keep.svg';
    if (isKeepFile) {
      toast.success('Definições do logo atualizadas. Guarde a marca para confirmar.');
      return;
    }

    setUploading(true);
    const ext = result.file.type === 'image/svg+xml' ? 'svg' : 'png';
    const path = `${user.id}/logo-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from('company-assets')
      .upload(path, result.file, { upsert: true, contentType: result.file.type });
    if (error) {
      setUploading(false);
      setLogoEditorFile(null);
      return toast.error('Falhou o upload do logo.');
    }
    if (logoUrl && logoUrl !== path) {
      await supabase.storage.from('company-assets').remove([logoUrl]);
    }
    setLogoUrl(path);
    setLogoPreview(await loadSignedUrl(path));
    setUploading(false);
    setLogoEditorFile(null);
    toast.success('Logo carregado. Guarde a marca para confirmar.');
  };

  const removeLogo = async () => {
    if (!logoUrl) return;
    await supabase.storage.from('company-assets').remove([logoUrl]);
    setLogoUrl(null);
    setLogoPreview(null);
    toast.success('Logo removido.');
  };

  const saveCompany = async () => {
    if (!user) return;
    const errs = validateCompanyFields({
      nif: companyNif,
      email: companyEmail,
      phone: companyPhone,
      mbway: paymentMbway,
      iban: paymentIban,
    });

    setCompanyErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Corrija os campos assinalados antes de guardar.');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('app_user_settings')
      .upsert(
        {
          user_id: user.id,
          company_name: companyName.trim() || null,
          company_nif: companyNif.trim() || null,
          company_email: companyEmail.trim() || null,
          company_phone: companyPhone.trim() || null,
          company_address: companyAddress.trim() || null,
          company_description: description.trim() || null,
          payment_mbway: paymentMbway.trim() || null,
          payment_iban: paymentIban.trim().replace(/\s+/g, '') || null,
        } as any,
        { onConflict: 'user_id' },
      );
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Dados atualizados.');
  };


  const saveBrand = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('app_user_settings')
      .upsert(
        {
          user_id: user.id,
          logo_url: logoUrl,
          logo_kind: logoKind,
          logo_height: logoHeight,
          logo_bg: logoBg,
          brand_color_primary: colorPrimary,
          brand_color_accent: colorAccent,
        } as any,
        { onConflict: 'user_id' },
      );
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Marca atualizada.');
  };

  const persistPaymentSettings = async (
    nextTemplates: CustomPaymentTemplate[],
    nextTerms: PaymentTerms,
    nextValidity?: number,
  ) => {
    if (!user) return false;
    const payload: any = {
      user_id: user.id,
      payment_term_templates: nextTemplates,
      default_payment_terms: nextTerms,
    };
    if (typeof nextValidity === 'number') payload.quote_validity_days = nextValidity;
    const { error } = await supabase
      .from('app_user_settings')
      .upsert(payload, { onConflict: 'user_id' });
    if (error) {
      toast.error('Erro a guardar.');
      return false;
    }
    return true;
  };

  const persistTermsTemplates = async (next: TermsTemplate[]) => {
    if (!user) return false;
    const { error } = await supabase
      .from('app_user_settings')
      .upsert(
        { user_id: user.id, terms_templates: next } as any,
        { onConflict: 'user_id' },
      );
    if (error) {
      toast.error('Erro a guardar.');
      return false;
    }
    return true;
  };


  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> A carregar...
      </div>
    );
  }

  // ============ Company card ============
  const Subsection = ({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) => (
    <div className="space-y-3 pt-2">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      {children}
    </div>
  );

  const companyCard = (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <SectionHeader
          icon={Building2}
          title="Dados da Empresa"
          description="Estes dados aparecem automaticamente em todos os orçamentos que criar."
        />

        <Subsection title="Identificação" description="Nome legal e número de contribuinte da empresa.">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label>Nome da empresa</Label>
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex: Silva Construções" />
            </div>
            <div>
              <Label htmlFor="company-nif">NIF</Label>
              <Input
                id="company-nif"
                value={companyNif}
                inputMode="numeric"
                maxLength={9}
                aria-invalid={!!companyErrors.nif}
                className={companyErrors.nif ? 'border-destructive focus-visible:ring-destructive' : ''}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 9);
                  setCompanyNif(v);
                  if (companyErrors.nif) setCompanyErrors({ ...companyErrors, nif: undefined });
                }}
                onBlur={() => {
                  const err = validateNifPT(companyNif.trim());
                  setCompanyErrors((p) => ({ ...p, nif: err ?? undefined }));
                }}
                placeholder="Ex: 123456789"
              />
              {companyErrors.nif && <p className="text-xs text-destructive mt-1">{companyErrors.nif}</p>}
            </div>
          </div>
        </Subsection>

        <Subsection title="Contactos" description="Como os clientes podem entrar em contacto consigo.">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="company-email">Email</Label>
              <Input
                id="company-email"
                type="email"
                value={companyEmail}
                aria-invalid={!!companyErrors.email}
                className={companyErrors.email ? 'border-destructive focus-visible:ring-destructive' : ''}
                onChange={(e) => {
                  setCompanyEmail(e.target.value);
                  if (companyErrors.email) setCompanyErrors({ ...companyErrors, email: undefined });
                }}
                onBlur={() => {
                  const err = validateEmail(companyEmail.trim());
                  setCompanyErrors((p) => ({ ...p, email: err ?? undefined }));
                }}
                placeholder="geral@empresa.pt"
              />
              {companyErrors.email && <p className="text-xs text-destructive mt-1">{companyErrors.email}</p>}
            </div>
            <div>
              <Label htmlFor="company-phone">Telefone</Label>
              <Input
                id="company-phone"
                inputMode="tel"
                value={companyPhone}
                aria-invalid={!!companyErrors.phone}
                className={companyErrors.phone ? 'border-destructive focus-visible:ring-destructive' : ''}
                onChange={(e) => {
                  setCompanyPhone(e.target.value);
                  if (companyErrors.phone) setCompanyErrors({ ...companyErrors, phone: undefined });
                }}
                onBlur={() => {
                  const err = validatePhonePT(companyPhone.trim());
                  setCompanyErrors((p) => ({ ...p, phone: err ?? undefined }));
                }}
                placeholder="+351 912 345 678"
              />
              {companyErrors.phone && <p className="text-xs text-destructive mt-1">{companyErrors.phone}</p>}
            </div>
            <div className="md:col-span-2">
              <Label>Morada</Label>
              <Input value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} placeholder="Rua, número, código postal, localidade" />
            </div>
          </div>
        </Subsection>

        <div className="pt-2">
          <Button onClick={saveCompany} disabled={saving} size="sm">
            {saving ? 'A guardar...' : 'Guardar dados'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );


  // ============ Payment card ============
  const previewTotal = 1000;
  const todayStr = new Date().toLocaleDateString('pt-PT');
  const builtInPresets = PAYMENT_PRESETS.filter((p) => p.id !== 'custom');
  const selectedTpl = selectedKey.startsWith('tpl:')
    ? templates.find((t) => t.id === selectedKey.slice(4)) ?? null
    : null;
  const editing = draft !== null;
  const draftValid =
    !!draft && draft.name.trim().length > 0 && totalPercent({ preset: 'custom', installments: draft.installments }) === 100;

  const onSelectChange = (v: string) => {
    if (editing) return;
    if (v === '__new') {
      const tpl = createEmptyTemplate('Novo modelo');
      setDraft(tpl);
      setIsNewTemplate(true);
      setEditingTplId(tpl.id);
      setSelectedKey(`tpl:${tpl.id}`);
      setPaymentTerms({ preset: 'custom', installments: tpl.installments.map((i) => ({ ...i })) });
      return;
    }
    if (v.startsWith('tpl:')) {
      const tpl = templates.find((t) => t.id === v.slice(4));
      if (tpl) {
        setSelectedKey(v);
        setPaymentTerms({ preset: 'custom', installments: tpl.installments.map((i) => ({ ...i })) });
      }
      return;
    }
    const p = presetById(v as PaymentPreset);
    setSelectedKey(p.id);
    setPaymentTerms({ preset: p.id, installments: p.installments.map((i) => ({ ...i })) });
  };

  const startEdit = (tpl: CustomPaymentTemplate) => {
    setDraft({ ...tpl, installments: tpl.installments.map((i) => ({ ...i })) });
    setIsNewTemplate(false);
    setEditingTplId(tpl.id);
  };

  const cancelEdit = () => {
    if (isNewTemplate) {
      const fallback = templates[0] ? `tpl:${templates[0].id}` : '100_end';
      if (fallback === '100_end') {
        const p = presetById('100_end');
        setPaymentTerms({ preset: p.id, installments: p.installments });
      } else {
        const t = templates[0]!;
        setPaymentTerms({ preset: 'custom', installments: t.installments.map((i) => ({ ...i })) });
      }
      setSelectedKey(fallback);
    }
    setDraft(null);
    setEditingTplId(null);
    setIsNewTemplate(false);
  };

  const saveDraft = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return toast.error('Indique um nome para o modelo.');
    const nameTaken = templates.some(
      (t) => t.id !== draft.id && t.name.trim().toLowerCase() === draft.name.trim().toLowerCase(),
    );
    if (nameTaken) return toast.error('Já existe um modelo com esse nome.');
    if (totalPercent({ preset: 'custom', installments: draft.installments }) !== 100) {
      return toast.error('Soma das percentagens deve ser 100%.');
    }
    const cleaned: CustomPaymentTemplate = { ...draft, name: draft.name.trim() };
    const next = isNewTemplate
      ? [...templates, cleaned]
      : templates.map((t) => (t.id === cleaned.id ? cleaned : t));
    const nextTerms: PaymentTerms = { preset: 'custom', installments: cleaned.installments.map((i) => ({ ...i })) };
    setSaving(true);
    const ok = await persistPaymentSettings(next, nextTerms, validityDays);
    setSaving(false);
    if (!ok) return;
    setTemplates(next);
    setPaymentTerms(nextTerms);
    setSelectedKey(`tpl:${cleaned.id}`);
    setDraft(null);
    setEditingTplId(null);
    setIsNewTemplate(false);
    toast.success(isNewTemplate ? 'Modelo adicionado.' : 'Modelo atualizado.');
  };

  const confirmDelete = async () => {
    if (!deleteTplId) return;
    const next = templates.filter((t) => t.id !== deleteTplId);
    const fallback = presetById('100_end');
    const nextTerms: PaymentTerms = { preset: fallback.id, installments: fallback.installments.map((i) => ({ ...i })) };
    const ok = await persistPaymentSettings(next, nextTerms, validityDays);
    if (!ok) return;
    setTemplates(next);
    setPaymentTerms(nextTerms);
    setSelectedKey('100_end');
    setDeleteTplId(null);
    if (editingTplId === deleteTplId) {
      setDraft(null);
      setEditingTplId(null);
      setIsNewTemplate(false);
    }
    toast.success('Modelo eliminado.');
  };

  const saveValidity = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('app_user_settings')
      .upsert({ user_id: user.id, quote_validity_days: validityDays } as any, { onConflict: 'user_id' });
    setSaving(false);
    if (error) return toast.error('Erro a guardar.');
    toast.success('Validade atualizada.');
  };

  const previewSource: PaymentTerms = draft
    ? { preset: 'custom', installments: draft.installments }
    : paymentTerms;

  const paymentCard = (
    <Card>
      <CardContent className="pt-6 space-y-4">
        <SectionHeader
          icon={Wallet}
          title="Formatos de pagamento"
          description="Aplicado automaticamente aos novos orçamentos. Pode ser alterado em cada orçamento."
        />

        <div>
          <Label>Modelo</Label>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex-1 min-w-[220px]">
              <MobileSheetSelect
                value={selectedKey}
                onChange={onSelectChange}
                disabled={editing}
                title="Formato de pagamento"
                options={[
                  ...templates.map<SheetSelectOption>((t) => ({
                    value: `tpl:${t.id}`,
                    label: t.name,
                  })),
                  ...builtInPresets.map<SheetSelectOption>((p, i) => ({
                    value: p.id,
                    label: p.label,
                    dividerBefore: i === 0 && templates.length > 0,
                  })),
                  {
                    value: '__new',
                    label: '+ Novo modelo personalizado',
                    primary: true,
                    dividerBefore: true,
                  },
                ]}
              />
            </div>
            {selectedTpl && !editing && (
              <div className="flex gap-2 w-full sm:w-auto">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-initial" onClick={() => startEdit(selectedTpl)}>
                  <Pencil className="h-4 w-4" /> Editar formato
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 text-destructive hover:text-destructive shrink-0"
                  onClick={() => setDeleteTplId(selectedTpl.id)}
                  aria-label="Eliminar formato"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden min-[420px]:inline">Eliminar formato</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {editing && draft && (
          <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
            <div>
              <Label className="text-xs">Nome do modelo</Label>
              <Input
                value={draft.name}
                placeholder="Ex.: 30% adiantamento + 70% à entrega"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              {draft.installments.map((i, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_5rem_7rem_2rem] gap-2 items-end">
                  <div>
                    {idx === 0 && <Label className="text-xs">Descrição</Label>}
                    <Input value={i.label} onChange={(e) => {
                      const next = [...draft.installments];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setDraft({ ...draft, installments: next });
                    }} />
                  </div>
                  <div>
                    {idx === 0 && <Label className="text-xs">%</Label>}
                    <Input type="number" min={0} max={100} value={i.percent} onChange={(e) => {
                      const next = [...draft.installments];
                      next[idx] = { ...next[idx], percent: Number(e.target.value) };
                      setDraft({ ...draft, installments: next });
                    }} />
                  </div>
                  <div>
                    {idx === 0 && <Label className="text-xs">Dias após aceitação</Label>}
                    <Input type="number" min={0} value={i.due_offset_days} onChange={(e) => {
                      const next = [...draft.installments];
                      next[idx] = { ...next[idx], due_offset_days: Number(e.target.value) };
                      setDraft({ ...draft, installments: next });
                    }} />
                  </div>
                  <div className="flex justify-end">
                    {draft.installments.length > 1 && (
                      <Button variant="ghost" size="icon" onClick={() => {
                        const next = draft.installments.filter((_, n) => n !== idx);
                        setDraft({ ...draft, installments: next });
                      }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <Button variant="outline" size="sm" className="gap-2" onClick={() => {
                setDraft({
                  ...draft,
                  installments: [...draft.installments, { label: `Parcela ${draft.installments.length + 1}`, percent: 0, due_offset_days: 30 }],
                });
              }}>
                <Plus className="h-4 w-4" /> Adicionar parcela
              </Button>
              {totalPercent({ preset: 'custom', installments: draft.installments }) !== 100 && (
                <p className="text-xs text-destructive">
                  Soma das percentagens: {totalPercent({ preset: 'custom', installments: draft.installments })}% (deve ser 100%).
                </p>
              )}
            </div>
          </div>
        )}

        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            Pré-visualização (exemplo {fmt(previewTotal)} — {todayStr})
          </div>
          <div className="space-y-1">
            {expandInstallments(previewSource, previewTotal, new Date()).map((p, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_6rem] items-center gap-3 text-sm">
                <span className="truncate">
                  {p.label} <span className="text-muted-foreground">({p.percent}%)</span>
                </span>
                <span className="font-semibold text-accent text-right">{fmt(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>

        {editing && (
          <div className="pt-2 flex flex-wrap gap-2">
            <Button onClick={saveDraft} disabled={saving || !draftValid} size="sm">
              {saving ? 'A guardar...' : isNewTemplate ? 'Adicionar formato' : 'Guardar alterações'}
            </Button>
            <Button variant="ghost" size="sm" onClick={cancelEdit} disabled={saving}>
              Cancelar
            </Button>
          </div>
        )}

      </CardContent>

      <AlertDialog open={!!deleteTplId} onOpenChange={(o) => !o && setDeleteTplId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar formato?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O modelo será removido da lista de formatos personalizados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );

  // ============ Terms card ============
  const selectedTermsTpl = selectedTermsKey.startsWith('ttpl:')
    ? termsTemplates.find((t) => t.id === selectedTermsKey.slice(5)) ?? null
    : null;
  const editingTerms = termsDraft !== null;
  const termsDraftValid = !!termsDraft && termsDraft.name.trim().length > 0;

  const onTermsSelectChange = (v: string) => {
    if (editingTerms) return;
    if (v === '__new') {
      const tpl: TermsTemplate = { ...createEmptyTermsTemplate('Novo modelo'), content: DEFAULT_TERMS_CONTENT };
      setTermsDraft(tpl);
      setIsNewTermsTpl(true);
      setSelectedTermsKey(`ttpl:${tpl.id}`);
      return;
    }
    if (v.startsWith('ttpl:')) {
      setSelectedTermsKey(v);
    }
  };

  const startEditTerms = (tpl: TermsTemplate) => {
    setTermsDraft({ ...tpl });
    setIsNewTermsTpl(false);
  };

  const cancelEditTerms = () => {
    if (isNewTermsTpl) {
      setSelectedTermsKey(termsTemplates[0] ? `ttpl:${termsTemplates[0].id}` : '');
    }
    setTermsDraft(null);
    setIsNewTermsTpl(false);
  };

  const saveTermsDraft = async () => {
    if (!termsDraft) return;
    if (!termsDraft.name.trim()) return toast.error('Indique um nome para o modelo.');
    const nameTaken = termsTemplates.some(
      (t) => t.id !== termsDraft.id && t.name.trim().toLowerCase() === termsDraft.name.trim().toLowerCase(),
    );
    if (nameTaken) return toast.error('Já existe um modelo com esse nome.');
    const cleaned: TermsTemplate = { ...termsDraft, name: termsDraft.name.trim() };
    const next = isNewTermsTpl
      ? [...termsTemplates, cleaned]
      : termsTemplates.map((t) => (t.id === cleaned.id ? cleaned : t));
    setSaving(true);
    const ok = await persistTermsTemplates(next);
    setSaving(false);
    if (!ok) return;
    setTermsTemplates(next);
    setSelectedTermsKey(`ttpl:${cleaned.id}`);
    setTermsDraft(null);
    setIsNewTermsTpl(false);
    toast.success(isNewTermsTpl ? 'Modelo adicionado.' : 'Modelo atualizado.');
  };

  const confirmDeleteTerms = async () => {
    if (!deleteTermsTplId) return;
    const next = termsTemplates.filter((t) => t.id !== deleteTermsTplId);
    const ok = await persistTermsTemplates(next);
    if (!ok) return;
    setTermsTemplates(next);
    setSelectedTermsKey(next[0] ? `ttpl:${next[0].id}` : '');
    setDeleteTermsTplId(null);
    if (termsDraft?.id === deleteTermsTplId) {
      setTermsDraft(null);
      setIsNewTermsTpl(false);
    }
    toast.success('Modelo eliminado.');
  };

  const previewTermsContent = termsDraft ? termsDraft.content : (selectedTermsTpl?.content ?? '');

  const termsCard = (
    <Card>
      <CardContent className="pt-6 space-y-4">
        <SectionHeader
          icon={FileText}
          title="Termos e Condições"
          description="Aplicado automaticamente aos novos orçamentos. Pode ser alterado em cada orçamento."
        />

        <div>
          <Label>Modelo</Label>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex-1 min-w-[220px]">
              <MobileSheetSelect
                value={selectedTermsKey}
                onChange={onTermsSelectChange}
                disabled={editingTerms}
                placeholder="Selecione ou crie um modelo"
                title="Termos e condições"
                options={[
                  ...termsTemplates.map<SheetSelectOption>((t) => ({
                    value: `ttpl:${t.id}`,
                    label: t.name,
                  })),
                  {
                    value: '__new',
                    label: '+ Novo modelo',
                    primary: true,
                    dividerBefore: termsTemplates.length > 0,
                  },
                ]}
              />
            </div>
            {selectedTermsTpl && !editingTerms && (
              <div className="flex gap-2 w-full sm:w-auto">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-initial" onClick={() => startEditTerms(selectedTermsTpl)}>
                  <Pencil className="h-4 w-4" /> Editar formato
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 text-destructive hover:text-destructive shrink-0"
                  onClick={() => setDeleteTermsTplId(selectedTermsTpl.id)}
                  aria-label="Eliminar formato"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden min-[420px]:inline">Eliminar formato</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {editingTerms && termsDraft && (
          <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
            <div>
              <Label className="text-xs">Nome do modelo</Label>
              <Input
                value={termsDraft.name}
                placeholder="Ex.: Termos padrão"
                onChange={(e) => setTermsDraft({ ...termsDraft, name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Conteúdo</Label>
              <Textarea
                value={termsDraft.content}
                onChange={(e) => setTermsDraft({ ...termsDraft, content: e.target.value.slice(0, 5000) })}
                rows={6}
                placeholder="Ex: Os preços são válidos por 30 dias..."
              />
              <p className="text-xs text-muted-foreground text-right">{termsDraft.content.length}/5000</p>
            </div>
          </div>
        )}

        {!editingTerms && previewTermsContent && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <pre className="whitespace-pre-wrap font-sans text-sm text-foreground">{previewTermsContent}</pre>
          </div>
        )}

        {editingTerms && (
          <div className="pt-2 flex flex-wrap gap-2">
            <Button onClick={saveTermsDraft} disabled={saving || !termsDraftValid} size="sm">
              {saving ? 'A guardar...' : isNewTermsTpl ? 'Adicionar formato' : 'Guardar alterações'}
            </Button>
            <Button variant="ghost" size="sm" onClick={cancelEditTerms} disabled={saving}>
              Cancelar
            </Button>
          </div>
        )}
      </CardContent>

      <AlertDialog open={!!deleteTermsTplId} onOpenChange={(o) => !o && setDeleteTermsTplId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar formato?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O modelo será removido da lista de termos guardados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteTerms}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );

  // ============ Brand (logo + colors) card ============
  const brandCard = (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <SectionHeader icon={Type} title="Logotipo da empresa" />

        <div className="flex items-center gap-5">
          <div
            className={`rounded-xl border border-dashed border-border bg-muted/40 flex items-center justify-center overflow-hidden p-1 ${
              logoKind === 'horizontal' ? 'h-24 w-56' : logoKind === 'vertical' ? 'h-32 w-20' : 'h-24 w-24'
            }`}
          >
            {logoPreview ? (
              <img src={logoPreview} alt="Logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={onLogoChange} />
            <Button variant="outline" size="sm" onClick={onPickLogo} disabled={uploading} className="gap-2">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {logoUrl ? 'Substituir' : 'Carregar logo'}
            </Button>
            {logoUrl && (
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={uploading}
                onClick={() => {
                  setLogoEditorFile(null);
                  setLogoEditorOpen(true);
                }}
              >
                <Crop className="h-4 w-4" /> Recortar novamente
              </Button>
            )}
            {logoUrl && (
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive gap-2" onClick={removeLogo}>
                <Trash2 className="h-4 w-4" /> Remover
              </Button>
            )}
            <p className="text-xs text-muted-foreground">PNG, JPG, WEBP ou SVG. Até 5MB.</p>
          </div>
        </div>

        {/* Header preview (orçamento) */}
        <div className="rounded-lg border border-border bg-background p-3">
          <p className="text-[10px] uppercase tracking-wide font-semibold text-muted-foreground mb-2">
            Pré-visualização no orçamento
          </p>
          <div className={`flex gap-3 ${logoKind === 'vertical' ? 'flex-col items-start' : 'items-center'}`}>
            {logoPreview && (
              <img
                src={logoPreview}
                alt=""
                style={{ height: logoHeight, width: 'auto', maxWidth: logoKind === 'horizontal' ? 220 : undefined, objectFit: 'contain' }}
                className={logoKind === 'icon' ? 'rounded-md' : ''}
              />
            )}
            {(logoKind !== 'horizontal' || !logoPreview) && (
              <span
                className="font-heading font-bold text-lg"
                style={{ color: colorPrimary, lineHeight: 1, textBoxTrim: 'trim-both', textBoxEdge: 'cap alphabetic' } as React.CSSProperties}
              >
                {companyName || 'A Sua Empresa'}
              </span>
            )}
          </div>
        </div>

        <LogoEditor
          open={logoEditorOpen}
          onOpenChange={setLogoEditorOpen}
          file={logoEditorFile}
          sourceUrl={logoEditorFile ? null : logoPreview}
          initialKind={logoKind}
          initialBg={logoBg}
          initialHeight={logoHeight}
          companyName={companyName}
          primaryColor={colorPrimary}
          onApply={onLogoEditorApply}
        />

        <div className="border-t border-border pt-6 space-y-3">
          <Label className="text-xs uppercase tracking-wide font-semibold text-muted-foreground">
            Cores da empresa
          </Label>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Cor principal</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorPrimary}
                  onChange={(e) => setColorPrimary(e.target.value)}
                  className="h-10 w-14 rounded border border-input cursor-pointer"
                />
                <Input value={colorPrimary} onChange={(e) => setColorPrimary(e.target.value)} className="flex-1" />
              </div>
            </div>
            <div>
              <Label>Cor de destaque</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorAccent}
                  onChange={(e) => setColorAccent(e.target.value)}
                  className="h-10 w-14 rounded border border-input cursor-pointer"
                />
                <Input value={colorAccent} onChange={(e) => setColorAccent(e.target.value)} className="flex-1" />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-6">
          <Button
            onClick={saveBrand}
            disabled={saving}
            className="w-full bg-foreground hover:bg-foreground/90 text-background"
          >
            {saving ? 'A guardar...' : 'Guardar marca'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // ============ Payment methods (IBAN / MB WAY) ============
  const paymentMethodsCard = (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <SectionHeader
          icon={Wallet}
          title="Como recebe os pagamentos"
          description="Aparecem nos orçamentos para o cliente poder pagar diretamente."
        />
        <div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="payment-mbway">MBWay</Label>
              <Input
                id="payment-mbway"
                type="tel"
                inputMode="tel"
                value={paymentMbway}
                aria-invalid={!!companyErrors.mbway}
                className={companyErrors.mbway ? 'border-destructive focus-visible:ring-destructive' : ''}
                onChange={(e) => {
                  setPaymentMbway(e.target.value);
                  if (companyErrors.mbway) setCompanyErrors({ ...companyErrors, mbway: undefined });
                }}
                onBlur={() => {
                  const err = validateMbway(paymentMbway.trim());
                  setCompanyErrors((p) => ({ ...p, mbway: err ?? undefined }));
                }}
                placeholder="+351 912 345 678"
              />
              {companyErrors.mbway
                ? <p className="text-xs text-destructive mt-1">{companyErrors.mbway}</p>
                : <p className="text-xs text-muted-foreground mt-1">Número de telemóvel português associado ao MBWay.</p>}
            </div>
            <div>
              <Label htmlFor="payment-iban">IBAN</Label>
              <Input
                id="payment-iban"
                value={paymentIban}
                aria-invalid={!!companyErrors.iban}
                className={companyErrors.iban ? 'border-destructive focus-visible:ring-destructive' : ''}
                onChange={(e) => {
                  setPaymentIban(e.target.value.toUpperCase());
                  if (companyErrors.iban) setCompanyErrors({ ...companyErrors, iban: undefined });
                }}
                onBlur={() => {
                  const err = validateIbanPT(paymentIban.trim());
                  setCompanyErrors((p) => ({ ...p, iban: err ?? undefined }));
                }}
                placeholder="PT50 0000 0000 0000 0000 0000 0"
              />
              {companyErrors.iban
                ? <p className="text-xs text-destructive mt-1">{companyErrors.iban}</p>
                : <p className="text-xs text-muted-foreground mt-1">IBAN para transferência bancária.</p>}

            </div>
          </div>
        </div>


        <div className="pt-2">
          <Button onClick={saveCompany} disabled={saving} size="sm">
            {saving ? 'A guardar...' : 'Guardar pagamentos'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // ============ Orçamentos e PDF: validade + sobre a empresa ============
  const quoteDefaultsCard = (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <SectionHeader
          icon={FileText}
          title="Validade e apresentação"
          description="Valores por defeito dos novos orçamentos."
        />
        <div className="space-y-2">
          <Label>Validade do orçamento (dias)</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={365}
              value={validityDays}
              onChange={(e) =>
                setValidityDays(Math.min(365, Math.max(1, Number(e.target.value) || 30)))
              }
              className="max-w-[140px]"
            />
            <Button onClick={saveValidity} disabled={saving} size="sm" variant="outline">
              Guardar
            </Button>
          </div>
        </div>

        <Subsection title="Sobre a empresa" description="Breve descrição que aparece nos orçamentos.">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 2000))}
            rows={4}
            placeholder="Ex: A Silva Construções é uma empresa familiar com 20 anos de experiência..."
          />
          <p className="text-xs text-muted-foreground text-right">{description.length}/2000</p>
        </Subsection>


        <div className="pt-2">
          <Button onClick={saveCompany} disabled={saving} size="sm">
            {saving ? 'A guardar...' : 'Guardar'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // ============ «Assim aparece no PDF» ============
  const pdfPreview = (
    <aside className="hidden xl:block">
      <div className="sticky top-6 space-y-3">
        <div className="text-overline text-muted-foreground">Assim aparece no PDF</div>
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-sm">
          <div className="flex items-center gap-3">
            {logoPreview ? (
              <img src={logoPreview} alt="Logótipo" className="h-10 max-w-[120px] object-contain" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <Building2 className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate font-semibold">{companyName || 'Nome da empresa'}</div>
              {companyNif && <div className="text-xs text-muted-foreground">NIF {companyNif}</div>}
            </div>
          </div>
          <div className="space-y-0.5 text-xs text-muted-foreground">
            {companyPhone && <div>{companyPhone}</div>}
            {companyEmail && <div className="truncate">{companyEmail}</div>}
            {companyAddress && <div>{companyAddress}</div>}
          </div>
          {(paymentIban || paymentMbway) && (
            <div className="space-y-0.5 border-t border-border pt-3 text-xs">
              <div className="font-semibold text-foreground">Pagamento</div>
              {paymentIban && <div className="break-all text-muted-foreground">IBAN {paymentIban}</div>}
              {paymentMbway && <div className="text-muted-foreground">MB WAY {paymentMbway}</div>}
            </div>
          )}
        </div>
      </div>
    </aside>
  );

  const SECTION_META: Record<BrandSection, { title: string; description: string }> = {
    empresa: { title: 'Empresa', description: 'Dados e identidade que aparecem nos orçamentos enviados aos clientes.' },
    pagamentos: { title: 'Pagamentos', description: 'Como recebe e quando cobra, por defeito.' },
    orcamentos: { title: 'Orçamentos e PDF', description: 'Validade, termos, modelo e apresentação dos orçamentos.' },
  };
  const brandBlock = isPro ? (
    brandCard
  ) : (
    <FeatureGate feature="pdfBranding" mode="overlay" title="Marca personalizada" description="Disponível no plano Pro.">
      {brandCard}
    </FeatureGate>
  );
  const sectionBody =
    section === 'empresa' ? (
      <>
        {companyCard}
        <ExtraFieldsCard title="Morada e licença" fields={[
          { key: 'company_license', label: 'Alvará (opcional)', placeholder: 'Nº do alvará ou licença' },
          { key: 'company_postal_code', label: 'Código postal', placeholder: '0000-000' },
          { key: 'company_city', label: 'Localidade' },
        ]} />
        <BusinessProfileCard />
        {brandBlock}
      </>
    ) : section === 'pagamentos' ? (
      <>
        {paymentMethodsCard}
        <ExtraFieldsCard title="Mais dados de pagamento" fields={[
          { key: 'payment_holder', label: 'Titular da conta' },
          { key: 'payment_other', label: 'Outro método', placeholder: 'Ex: Numerário, cheque' },
        ]} />
        <PaymentDisplayCard />
        {paymentCard}
      </>
    ) : (
      <>
        <DefaultLayoutCard />
        {termsCard}
        {quoteDefaultsCard}
        <NumberingCard />
        <ExtraFieldsCard title="Assinatura" fields={[
          { key: 'default_signer', label: 'Quem assina', placeholder: 'Nome e cargo', hint: 'Nome por defeito na assinatura dos orçamentos.' },
        ]} />
      </>
    );

  return (
    <div className="space-y-6 pb-28 md:pb-0">
      <PageHeader
        title={SECTION_META[section].title}
        description={SECTION_META[section].description}
        backTo="/app/settings"
        backMobileOnly
        actions={
          <Button onClick={saveCompany} disabled={saving}>
            {saving ? 'A guardar...' : 'Guardar alterações'}
          </Button>
        }
      />

      <div className={section === 'orcamentos' ? '' : 'xl:grid xl:grid-cols-[minmax(0,1fr)_280px] xl:items-start xl:gap-6'}>
        <div className="min-w-0 space-y-6">{sectionBody}</div>
        {section !== 'orcamentos' && pdfPreview}
      </div>

      <MobileActionBar
        primary={{ label: 'Guardar alterações', onClick: () => void saveCompany(), loading: saving }}
      />
    </div>
  );
}
