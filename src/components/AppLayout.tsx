import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { hasGuestDraft } from '@/lib/guestDraft';
import { useEffect, useState } from 'react';
import { useAppAuth } from '@/hooks/useAppAuth';
import { useSubscription, TIER_LABEL } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { Users, LogOut, Lock, FileText, Building2, CircleUser, Sparkles, Menu, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import obreiroLogo from "@/assets/obreiro-logo.png.asset.json";

const nav = [
  { to: '/app/quotes', label: 'Orçamentos', icon: FileText },
  { to: '/app/clients', label: 'Clientes', icon: Users },
  { to: '/app/settings', label: 'Definições', icon: Building2 },
  { to: '/app/planos', label: 'Planos', icon: Sparkles },
  { to: '/app/ajuda', label: 'Ajuda', icon: HelpCircle },
];

export default function AppLayout() {
  const { user, loading, signOut } = useAppAuth();
  const { tier, limits, loading: subLoading } = useSubscription();
  const navigate = useNavigate();
  const location = useLocation();
  const [pinEnabled, setPinEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [quotesThisMonth, setQuotesThisMonth] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    // Only read the boolean flag — never the hash — from the client.
    supabase.from('app_user_settings').select('pin_enabled').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => {
        if (data?.pin_enabled) {
          setPinEnabled(true);
          if (sessionStorage.getItem('app-unlocked') !== '1') {
            setLocked(true);
          }
        }
      });
  }, [user]);

  // Onboarding: contas novas (ou ainda sem onboarding concluído) começam em /app/onboarding.
  // Tolerante: se a coluna ainda não existir (migração por aplicar), não há redireccionamento.
  useEffect(() => {
    if (!user || hasGuestDraft() || location.pathname.startsWith('/app/onboarding')) return;
    void supabase.from('app_user_settings').select('onboarding_completed_at' as any).eq('user_id', user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        if (!data || !(data as any).onboarding_completed_at) navigate('/app/onboarding', { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Monthly usage for the sidebar plan card — same source as the quota check in AppQuoteNew.
  useEffect(() => {
    if (!user || subLoading || limits.monthlyQuotes == null) { setQuotesThisMonth(null); return; }
    const now = new Date();
    const monthRef = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
    void supabase.from('quote_usage_monthly').select('quotes_created').eq('user_id', user.id).eq('month_ref', monthRef).maybeSingle()
      .then(({ data }) => setQuotesThisMonth(data?.quotes_created ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, subLoading, limits.monthlyQuotes]);

  const tryUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);
    const { data, error } = await supabase.functions.invoke('verify-pin', {
      body: { pin: pinInput },
    });
    setVerifying(false);
    if (error || !data?.ok) {
      toast.error('PIN incorreto.');
      setPinInput('');
      return;
    }
    sessionStorage.setItem('app-unlocked', '1');
    setLocked(false);
    setPinInput('');
  };

  const logo = (size: number) => !logoError && (
    <div
      className="rounded-sm overflow-hidden flex items-center justify-center bg-card shrink-0"
      style={{ width: size, height: size }}
    >
      <img
        src={obreiroLogo.url}
        alt="Obreiro"
        className="w-full h-full object-contain"
        onError={() => setLogoError(true)}
      />
    </div>
  );

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">A carregar...</div>;
  if (!user) {
    // MVP: visitors can build their first quote without an account; sign-up is asked on save.
    if (window.location.pathname === '/app/quotes/new') {
      return (
        <div className="min-h-screen bg-background">
          <header className="flex items-center justify-between gap-3 px-4 md:px-8 h-14 border-b border-border bg-card sticky top-0 z-30">
            <NavLink to="/" className="flex items-center gap-2">
              {logo(32)}
              <span className="font-heading text-base font-semibold tracking-tight">Obreiro</span>
            </NavLink>
            <Button size="sm" variant="ghost" asChild><NavLink to="/app/login">Entrar</NavLink></Button>
          </header>
          <main className="p-4 md:p-8"><Outlet /></main>
        </div>
      );
    }
    return <Navigate to="/app/login" replace />;
  }

  const displayName = (user.user_metadata?.full_name as string | undefined)?.trim()
    || user.email?.split('@')[0]
    || 'Conta';
  const initials = displayName.split(/[\s._-]+/).filter(Boolean).slice(0, 2)
    .map((p) => p[0]?.toUpperCase()).join('') || 'U';
  const quota = limits.monthlyQuotes;
  const used = quotesThisMonth ?? 0;

  const sidebarContent = (
    <>
      <div className="px-5 pt-5 pb-3 flex items-center gap-2.5">
        {logo(32)}
        <span className="font-heading text-lg font-semibold tracking-tight text-sidebar-foreground">Obreiro</span>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                  : 'text-sidebar-foreground/80 font-medium hover:bg-muted hover:text-sidebar-foreground'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 space-y-3">
        {quota != null && (
          <div className="rounded-lg bg-accent-soft p-4">
            <div className="text-sm font-semibold text-foreground">Plano {TIER_LABEL[tier]}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {used} de {quota} orçamentos usados este mês.
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-primary/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${Math.min(100, Math.round((used / quota) * 100))}%` }}
              />
            </div>
            <NavLink
              to="/app/planos"
              onClick={() => setMobileOpen(false)}
              className="inline-block mt-3 text-sm font-semibold text-accent-soft-foreground hover:underline"
            >
              Ver planos
            </NavLink>
          </div>
        )}

        <div className="rounded-lg border border-sidebar-border bg-card p-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold truncate">{displayName}</div>
            <div className="text-xs text-muted-foreground truncate">{user.email}</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/5"
            aria-label="Sair"
            title="Sair"
            onClick={async () => { await signOut(); navigate('/app/login'); }}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-64 shrink-0 bg-sidebar border-r border-sidebar-border flex-col sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-72 flex flex-col bg-sidebar">
          {sidebarContent}
        </SheetContent>
      </Sheet>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center gap-2 px-2 h-14 border-b border-border bg-card sticky top-0 z-30">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </Button>
          <NavLink to="/app/quotes" className="flex items-center gap-2 flex-1 min-w-0">
            {logo(28)}
            <span className="font-heading text-base font-semibold tracking-tight truncate">Obreiro</span>
          </NavLink>
          <NavLink
            to="/app/settings/conta"
            aria-label="Conta"
            className="h-9 w-9 mr-1 rounded-full bg-accent-soft text-accent-soft-foreground flex items-center justify-center text-xs font-semibold shrink-0"
          >
            {initials}
          </NavLink>
        </header>

        <main className="flex-1 p-4 md:p-8 overflow-x-auto">
          <Outlet />
        </main>
      </div>

      {/* PIN lock overlay */}
      <Dialog open={locked} onOpenChange={() => {}}>
        <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" /> App trancada
            </DialogTitle>
            <DialogDescription>Introduza o PIN para continuar.</DialogDescription>
          </DialogHeader>
          <form onSubmit={tryUnlock} className="space-y-4">
            <div>
              <Label>PIN</Label>
              <Input
                type="password"
                inputMode="numeric"
                autoFocus
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={verifying}>
              {verifying ? 'A verificar...' : 'Desbloquear'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
