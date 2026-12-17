import { Link, Navigate, useParams } from 'react-router-dom';
import { Building2, ChevronRight, CircleUser, FileText, Wallet, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/app/PageHeader';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import AppBrand from '@/pages/app/AppBrand';
import AppSettings from '@/pages/app/AppSettings';

type SectionId = 'empresa' | 'pagamentos' | 'orcamentos' | 'conta';

const SECTIONS: { id: SectionId; label: string; description: string; icon: LucideIcon }[] = [
  { id: 'empresa', label: 'Empresa', description: 'Nome, NIF, contactos, logótipo e o seu trabalho', icon: Building2 },
  { id: 'pagamentos', label: 'Pagamentos', description: 'IBAN, MB WAY e condições habituais', icon: Wallet },
  { id: 'orcamentos', label: 'Orçamentos e PDF', description: 'Validade, termos, modelo e apresentação', icon: FileText },
  { id: 'conta', label: 'Conta e plano', description: 'Perfil, email, palavra-passe e plano', icon: CircleUser },
];

const isSection = (v?: string): v is SectionId => SECTIONS.some((s) => s.id === v);

/**
 * Definições numa só página, com sub-navegação.
 * Web: coluna de 220px à esquerda + secção ativa. Mobile: lista das quatro secções; cada uma abre numa sub-página.
 */
export default function AppSettingsHub() {
  const { section } = useParams<{ section?: string }>();
  const isMobile = useIsMobile();

  if (section && !isSection(section)) return <Navigate to="/app/settings" replace />;

  // Mobile sem secção: lista
  if (!section && isMobile) {
    return (
      <div className="space-y-6">
        <PageHeader title="Definições" />
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <Link to={`/app/settings/${s.id}`} className="flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-soft-foreground">
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold">{s.label}</span>
                  <span className="block truncate text-sm text-muted-foreground">{s.description}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // Web sem secção: vai para Empresa
  if (!section) return <Navigate to="/app/settings/empresa" replace />;

  const body =
    section === 'conta' ? <AppSettings /> : <AppBrand section={section as 'empresa' | 'pagamentos' | 'orcamentos'} />;

  return (
    <div className="mx-auto max-w-7xl md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
      <nav aria-label="Definições" className="hidden md:block">
        <ul className="sticky top-6 space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <Link
                to={`/app/settings/${s.id}`}
                aria-current={section === s.id ? 'page' : undefined}
                className={cn(
                  'flex h-10 items-center gap-2 rounded-md px-3 text-sm transition-colors',
                  section === s.id ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                )}
              >
                <s.icon className="h-4 w-4" />
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">{body}</div>
    </div>
  );
}
