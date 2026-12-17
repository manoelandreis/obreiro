import { useState } from 'react';
import { postAuthPath } from '@/lib/guestDraft';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppAuth } from '@/hooks/useAppAuth';
import { toast } from 'sonner';
import { GoogleAuthButton } from '@/components/app/GoogleAuthButton';
import { AuthLayout } from '@/components/app/AuthLayout';

export default function AppLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn, user } = useAppAuth();
  const navigate = useNavigate();

  if (user) return <Navigate to={postAuthPath()} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      toast.error(error.message.includes('Invalid') ? 'Credenciais inválidas.' : error.message);
      return;
    }
    navigate(postAuthPath(), { replace: true });
  };

  return (
    <AuthLayout
      title="Entrar"
      subtitle="Bem-vindo de volta."
      formId="login-form"
      mobileAction={{ label: loading ? 'A entrar...' : 'Entrar', loading }}
      footer={
        <p>
          Ainda não tem conta?{' '}
          <Link to="/app/signup" className="font-medium text-primary hover:underline">
            Criar conta
          </Link>
        </p>
      }
    >
      <GoogleAuthButton />
      <form id="login-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Palavra-passe</Label>
            <Link to="/app/forgot-password" className="text-sm font-medium text-primary hover:underline">
              Esqueceu-se?
            </Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full max-md:sr-only" disabled={loading}>
          {loading ? 'A entrar...' : 'Entrar'}
        </Button>
      </form>
    </AuthLayout>
  );
}
