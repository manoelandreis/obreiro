import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AuthLayout } from '@/components/app/AuthLayout';

export default function AppForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/app/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  };

  const label = sent ? 'Reenviar link' : 'Enviar link';

  return (
    <AuthLayout
      title="Recuperar palavra-passe"
      subtitle="Enviamos um link para criar uma nova."
      formId="forgot-form"
      mobileAction={{ label: loading ? 'A enviar...' : label, loading }}
      footer={
        <p>
          <Link to="/app/login" className="hover:text-foreground hover:underline">
            Voltar a entrar
          </Link>
        </p>
      }
    >
      <form id="forgot-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full max-md:sr-only" disabled={loading}>
          {loading ? 'A enviar...' : label}
        </Button>
      </form>

      {sent && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-md bg-muted/60 p-3 text-sm"
        >
          <Mail className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Se existir uma conta com este email, recebe o link em poucos minutos. Veja também o spam.</p>
        </div>
      )}
    </AuthLayout>
  );
}
