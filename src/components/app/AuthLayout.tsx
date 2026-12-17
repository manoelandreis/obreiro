import type { ReactNode } from 'react';
import { Check, Sparkles } from 'lucide-react';
import obreiroLogo from '@/assets/obreiro-logo.png.asset.json';
import { MobileActionBar } from '@/components/app/MobileActionBar';

const POINTS = [
  'Fale ou escreva — o assistente preenche as linhas.',
  'Envie por WhatsApp, email ou link.',
  'Saiba quando o cliente viu o orçamento.',
];

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Rodapé do formulário (ex.: «Ainda não tem conta? Criar conta»). */
  footer?: ReactNode;
  /**
   * Id do <form>. O botão principal do mobile (MobileActionBar) submete este formulário;
   * no web o botão fica dentro do próprio formulário.
   */
  formId: string;
  mobileAction: { label: string; loading?: boolean };
}

/**
 * Entrar, criar conta e recuperar palavra-passe.
 * Web: painel bg-accent-soft/40 à esquerda e formulário de 400px, centrado, à direita.
 * Mobile: só o formulário, com o botão principal no MobileActionBar.
 */
export function AuthLayout({ title, subtitle, children, footer, formId, mobileAction }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-card md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden flex-col justify-between bg-accent-soft/40 p-14 md:flex">
        <img src={obreiroLogo.url} alt="Obreiro" className="h-8 w-8 rounded-sm object-contain" />

        <div className="max-w-md">
          <p className="text-h2">Orçamentos prontos a enviar, sem fazer contas.</p>
          <ul className="mt-6 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-base">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3.5 w-3.5" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="inline-flex w-fit items-center gap-2 rounded-full bg-card px-4 py-2 text-sm">
          <Sparkles className="h-4 w-4 text-primary" />
          Pro grátis durante o beta — até 31 de março de 2027
        </p>
      </aside>

      <main className="flex min-h-screen items-start justify-center px-4 pb-28 pt-10 md:items-center md:p-10">
        <div className="w-full max-w-[400px]">
          <img src={obreiroLogo.url} alt="Obreiro" className="mb-6 h-8 w-8 rounded-sm object-contain md:hidden" />
          <h1 className="text-h2">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 space-y-4 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>

      <MobileActionBar
        primary={{
          label: mobileAction.label,
          loading: mobileAction.loading,
          onClick: () => (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit(),
        }}
      />
    </div>
  );
}
