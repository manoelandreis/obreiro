import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, Lock, MessageCircle, Plus, Wallet, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAppAuth } from '@/hooks/useAppAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ChoiceChip } from '@/components/app/ChoiceChip';
import { MobileActionBar } from '@/components/app/MobileActionBar';
import obreiroLogo from '@/assets/obreiro-logo.png.asset.json';
import { QUOTE_LAYOUTS, LAYOUT_EXAMPLE_LINKS, type QuoteLayout, parseLayout } from '@/lib/quoteLayout';
import { TOOLS, TRADES_MAIN, TRADES_MORE, VOLUMES, toggleIn } from '@/lib/onboardingOptions';
import { validatePhonePT } from '@/lib/companyValidation';
import { supportWhatsappUrl } from '@/lib/support';
import { cn } from '@/lib/utils';

const STEP_NAMES = ['Sobre si', 'O seu trabalho', 'Como trabalha hoje', 'Modelo de orçamento'] as const;
const FINAL = 5;

// Texto de privacidade: versão contida (não afirma que a equipa não tem acesso técnico aos dados).
const PRIVACY_TEXT =
  'Os seus dados e os dos seus clientes são privados. Não os partilhamos nem vendemos, e a equipa só os vê se nos pedir ajuda.';

export default function AppOnboarding() {
  const { user, loading } = useAppAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [trades, setTrades] = useState<string[]>([]);
  const [tradesOther, setTradesOther] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [tools, setTools] = useState<string[]>([]);
  const [volume, setVolume] = useState('');
  const [layout, setLayout] = useState<QuoteLayout>('classic');
  const [paymentsFilled, setPaymentsFilled] = useState(false);
  const [companyFilled, setCompanyFilled] = useState(false);
  const [whatsappOptin, setWhatsappOptin] = useState(false);

  const firstName = useMemo(() => (fullName.trim().split(/\s+/)[0] || ''), [fullName]);

  const track = (event_type: string, extra: Record<string, unknown> = {}) => {
    void supabase.from('quote_events').insert({
      event_type, session_id: crypto.randomUUID(), metadata: { user_id: user?.id, ...extra },
    } as never);
  };

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const { data } = await supabase
        .from('app_user_settings')
        .select('full_name, company_name, company_phone, company_nif, payment_iban, payment_mbway' as any)
        .eq('user_id', user.id).maybeSingle();
      const d = (data as any) ?? {};
      setFullName(d.full_name || (user.user_metadata as any)?.full_name || (user.user_metadata as any)?.name || '');
      setPhone(d.company_phone ?? '');
      setCompany(d.company_name ?? '');
      setPaymentsFilled(!!(d.payment_iban || d.payment_mbway));
      setCompanyFilled(!!d.company_nif);

      // Colunas do passo 10: consulta à parte, tolerante a erro.
      const { data: ex, error } = await supabase
        .from('app_user_settings')
        .select('trades, trades_other, current_tools, monthly_volume, default_layout, whatsapp_contact_optin' as any)
        .eq('user_id', user.id).maybeSingle();
      if (!error && ex) {
        const e = ex as any;
        setTrades(Array.isArray(e.trades) ? e.trades : []);
        setTradesOther(e.trades_other ?? '');
        setTools(Array.isArray(e.current_tools) ? e.current_tools : []);
        setVolume(e.monthly_volume ?? '');
        setLayout(parseLayout(e.default_layout));
        setWhatsappOptin(!!e.whatsapp_contact_optin);
      }
      setReady(true);
    })();
  }, [user]);

  if (loading) return null;
  if (!user) return <Navigate to="/app/login" replace />;

  const upsert = async (patch: Record<string, unknown>) => {
    const { error } = await supabase
      .from('app_user_settings')
      .upsert({ user_id: user.id, ...patch } as any, { onConflict: 'user_id' });
    return !error;
  };

  const markCompleted = () => upsert({ onboarding_completed_at: new Date().toISOString() });

  const canContinue = () => {
    if (step === 1) return phone.trim().length > 0;
    if (step === 2) return trades.length > 0 || tradesOther.trim().length > 0;
    return true;
  };

  const advance = async () => {
    if (step === 1) {
      const err = validatePhonePT(phone);
      setPhoneError(err ?? null);
      if (err) return;
    }
    setSaving(true);
    let ok = true;
    if (step === 1) {
      ok = await upsert({ full_name: fullName.trim() || null, company_phone: phone.trim(), company_name: company.trim() || null });
    } else if (step === 2) {
      ok = await upsert({ trades, trades_other: tradesOther.trim() || null });
    } else if (step === 3) {
      ok = await upsert({ current_tools: tools, monthly_volume: volume || null });
    } else if (step === 4) {
      ok = await upsert({ default_layout: layout, onboarding_completed_at: new Date().toISOString() });
    }
    setSaving(false);
    if (!ok) {
      // Passos 2–4 usam colunas novas: se ainda não existirem, não bloqueamos a pessoa.
      if (step === 1) return toast.error('Não foi possível guardar. Tente novamente.');
      console.warn('onboarding: não foi possível guardar o passo', step);
    }
    track('onboarding_step_completed', { step, name: STEP_NAMES[step - 1] });
    if (step === 4) track('onboarding_completed');
    setStep(step + 1);
  };

  const skip = async () => {
    setSaving(true);
    await markCompleted();
    setSaving(false);
    track('onboarding_skipped', { step });
    navigate('/app/quotes', { replace: true });
  };

  const finish = async (to: string) => {
    if (step !== FINAL) await markCompleted();
    navigate(to, { replace: true });
  };

  const requestWhatsapp = async () => {
    const ok = await upsert({ whatsapp_contact_optin: true, whatsapp_contact_optin_at: new Date().toISOString() });
    if (ok) setWhatsappOptin(true);
    const url = supportWhatsappUrl('Olá! Acabei de criar conta no Obreiro e preciso de ajuda.');
    if (url) window.open(url, '_blank', 'noopener');
    else if (ok) toast.success('Registámos o seu pedido de contacto por WhatsApp.');
    else toast.error('Não foi possível registar o pedido.');
  };

  const isFinal = step === FINAL;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Topo */}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border bg-card px-4 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <img src={obreiroLogo.url} alt="Obreiro" className="h-8 w-8 rounded-sm object-contain" />
          <span className="text-card-title">Configurar a conta</span>
        </div>

        {!isFinal && (
          <div className="order-last flex w-full items-center gap-3 md:order-none md:w-auto">
            <div className="flex items-center gap-1.5" aria-hidden>
              {STEP_NAMES.map((_, i) => {
                const n = i + 1;
                return (
                  <span
                    key={n}
                    className={cn(
                      'h-2 rounded-full',
                      n < step ? 'w-2 bg-success' : n === step ? 'w-8 bg-primary' : 'w-2 bg-muted',
                    )}
                  />
                );
              })}
            </div>
            <span className="text-sm text-muted-foreground">Passo {step} de 4: {STEP_NAMES[step - 1]}</span>
          </div>
        )}

        <div className="flex items-center gap-1">
          {!isFinal && <Button variant="ghost" size="sm" onClick={skip} disabled={saving}>Pular</Button>}
          <Button asChild variant="outline" size="sm"><Link to="/app/ajuda">Ajuda</Link></Button>
        </div>
      </header>

      <div className="flex flex-1">
        {step === 1 && (
          <aside className="hidden w-[560px] shrink-0 items-center bg-accent-soft/40 p-14 lg:flex">
            <p className="text-h2 max-w-md">Orçamentos prontos a enviar, sem fazer contas.</p>
          </aside>
        )}

        <main className="flex flex-1 justify-center px-4 pb-28 pt-8 md:px-8 md:pb-10 md:pt-14">
          <div className="w-full max-w-xl">
            {!ready ? null : (
              <>
                {step === 1 && (
                  <section className="space-y-6">
                    <Heading title={`Bem-vindo${firstName ? `, ${firstName}` : ''}`} subtitle="Dois dados para começar. O resto fica para depois." />
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="ob-phone">Telemóvel</Label>
                        <Input id="ob-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone}
                          onChange={(e) => { setPhone(e.target.value); setPhoneError(null); }}
                          aria-invalid={!!phoneError} placeholder="912 345 678" className={phoneError ? 'border-destructive' : ''} />
                        {phoneError ? <p className="text-xs text-destructive">{phoneError}</p>
                          : <p className="text-xs text-muted-foreground">Aparece nos orçamentos para o cliente lhe ligar.</p>}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ob-company">Nome da empresa <span className="font-normal text-muted-foreground">(opcional)</span></Label>
                        <Input id="ob-company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Ex: Silva Construções" />
                      </div>
                    </div>
                  </section>
                )}

                {step === 2 && (
                  <section className="space-y-6">
                    <Heading title="Que trabalhos faz?" subtitle="Escolha todos os que se aplicam. Usamos isto para sugerir serviços." />
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      {[...TRADES_MAIN, ...(showMore ? TRADES_MORE : [])].map((t) => (
                        <Tile key={t.value} label={t.label} selected={trades.includes(t.value)} onClick={() => setTrades(toggleIn(trades, t.value))} />
                      ))}
                    </div>
                    {!showMore && (
                      <Button type="button" variant="ghost" size="sm" className="gap-2 px-2" onClick={() => setShowMore(true)}>
                        <Plus className="h-4 w-4" /> Ver mais profissões ({TRADES_MORE.length})
                      </Button>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="ob-other">Outra profissão</Label>
                      <Input id="ob-other" value={tradesOther} onChange={(e) => setTradesOther(e.target.value)} placeholder="Ex: Estucador" />
                    </div>
                  </section>
                )}

                {step === 3 && (
                  <section className="space-y-6">
                    <Heading title="Como faz orçamentos hoje?" subtitle="Pode escolher mais do que uma." />
                    <div className="space-y-2">
                      {TOOLS.map((t) => {
                        const on = tools.includes(t.value);
                        return (
                          <label key={t.value} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm font-medium transition-colors', on ? 'border-primary bg-accent-soft' : 'border-border bg-card hover:bg-muted/40')}>
                            <Checkbox checked={on} onCheckedChange={() => setTools(toggleIn(tools, t.value))} />
                            {t.label}
                          </label>
                        );
                      })}
                    </div>
                    <div className="space-y-2">
                      <Label>Quantos por mês?</Label>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Quantos orçamentos por mês">
                        {VOLUMES.map((v) => (
                          <ChoiceChip key={v.value} role="radio" label={v.label} selected={volume === v.value} onClick={() => setVolume(v.value)} />
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {step === 4 && (
                  <section className="space-y-6">
                    <Heading title="Que tipo de orçamento envia?" subtitle="Cada orçamento novo abre com este modelo. Pode mudar quando quiser." />
                    <div className="space-y-2" role="radiogroup" aria-label="Modelo de orçamento">
                      {QUOTE_LAYOUTS.map((o) => {
                        const on = layout === o.value;
                        return (
                          <button
                            key={o.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => setLayout(o.value)}
                            className={cn('flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors', on ? 'border-primary bg-accent-soft ring-1 ring-primary' : 'border-border bg-card hover:bg-muted/40')}
                          >
                            <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                              {on && <Check className="h-3 w-3" />}
                            </span>
                            <span className="min-w-0">
                              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                {o.label}
                                {o.value === 'classic' && <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success-soft-foreground">Recomendado</span>}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">{o.description}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Ver um exemplo de cada modelo:{' '}
                      {QUOTE_LAYOUTS.map((o, i) => (
                        <span key={o.value}>
                          {i > 0 && ' · '}
                          <a href={LAYOUT_EXAMPLE_LINKS[o.value]} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                            {o.label.split(' ')[0]}
                          </a>
                        </span>
                      ))}
                    </p>
                  </section>
                )}

                {isFinal && (
                  <section className="space-y-8">
                    <div>
                      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground"><Check className="h-6 w-6" /></span>
                      <Heading title={`A sua conta está pronta${firstName ? `, ${firstName}` : ''}`} subtitle="Faltam dois passos opcionais. Preenche uma vez e fica guardado para todos os orçamentos." />
                    </div>

                    {(!paymentsFilled || !companyFilled) && (
                      <div className="space-y-3">
                        {!paymentsFilled && (
                          <Suggestion icon={Wallet} title="Como recebe os pagamentos" time="1 min" action="Adicionar" to="/app/settings/pagamentos" onGo={() => void finish('/app/settings/pagamentos')} />
                        )}
                        {!companyFilled && (
                          <Suggestion icon={Building2} title="Dados da empresa" time="2 min" action="Completar" to="/app/settings/empresa" onGo={() => void finish('/app/settings/empresa')} />
                        )}
                      </div>
                    )}

                    <ul className="grid gap-3 sm:grid-cols-3">
                      {[['Escreve uma vez', 'IBAN, NIF e contactos ficam guardados.'], ['Em todos os orçamentos', 'Aparecem sozinhos no PDF.'], ['Muda quando quiser', 'Tudo se altera nas Definições.']].map(([t, d]) => (
                        <li key={t} className="rounded-lg border border-border bg-card p-4">
                          <Check className="mb-2 h-4 w-4 text-success" />
                          <div className="text-sm font-semibold">{t}</div>
                          <p className="mt-1 text-xs text-muted-foreground">{d}</p>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-start gap-3 rounded-lg border border-info/30 bg-info-soft p-4 text-info-soft-foreground">
                      <Lock className="mt-0.5 h-5 w-5 shrink-0" />
                      <div className="text-sm">
                        <p className="font-semibold">Os seus dados são só seus</p>
                        <p className="mt-1">{PRIVACY_TEXT} <Link to="/privacidade" className="font-medium underline">Saber mais</Link></p>
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground">
                      Prefere ajuda?{' '}
                      <button type="button" onClick={requestWhatsapp} disabled={whatsappOptin} className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-60 disabled:no-underline">
                        <MessageCircle className="h-4 w-4" /> {whatsappOptin ? 'Pedido registado' : 'Falar connosco por WhatsApp'}
                      </button>
                    </p>
                  </section>
                )}

                {/* Rodapé web */}
                <div className="mt-10 hidden items-center justify-between md:flex">
                  {isFinal ? (
                    <>
                      <Button variant="ghost" onClick={() => void finish('/app/quotes')}>Fazer depois</Button>
                      <Button onClick={() => void finish('/app/quotes/new')}>Criar o primeiro orçamento</Button>
                    </>
                  ) : (
                    <>
                      {step > 1 ? <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={saving}>Voltar</Button> : <span />}
                      <Button onClick={advance} disabled={saving || !canContinue()}>{saving ? 'A guardar...' : 'Continuar'}</Button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {ready && (
        isFinal ? (
          <MobileActionBar
            primary={{ label: 'Criar o primeiro orçamento', onClick: () => void finish('/app/quotes/new') }}
            secondary={{ label: 'Fazer depois', onClick: () => void finish('/app/quotes') }}
          />
        ) : (
          <MobileActionBar
            primary={{ label: 'Continuar', onClick: () => void advance(), loading: saving, disabled: !canContinue() }}
            secondary={step > 1 ? { label: 'Voltar', onClick: () => setStep(step - 1), disabled: saving } : undefined}
          />
        )
      )}
    </div>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-display">{title}</h1>
      <p className="text-base text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function Tile({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex h-20 items-center justify-center rounded-lg border p-3 text-center text-sm font-medium transition-colors',
        selected ? 'border-primary bg-accent-soft text-accent-soft-foreground ring-1 ring-primary' : 'border-border bg-card hover:bg-muted/40',
      )}
    >
      {label}
    </button>
  );
}

function Suggestion({ icon: Icon, title, time, action, onGo }: { icon: typeof Wallet; title: string; time: string; action: string; to: string; onGo: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-soft-foreground"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{time}</div>
      </div>
      <Button variant="outline" size="sm" onClick={onGo}>{action}</Button>
    </div>
  );
}
