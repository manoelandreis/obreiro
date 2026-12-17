import { useState, useMemo } from 'react';
import { postAuthPath } from '@/lib/guestDraft';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppAuth } from '@/hooks/useAppAuth';
import { toast } from 'sonner';
import { evaluatePassword } from '@/lib/passwordPolicy';
import { PasswordStrengthMeter } from '@/components/app/PasswordStrengthMeter';
import { GoogleAuthButton } from '@/components/app/GoogleAuthButton';
import { AuthLayout } from '@/components/app/AuthLayout';

const emailSchema = z.string().trim().toLowerCase().email().max(255);

export default function AppSignup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);
  const { signUp, user } = useAppAuth();
  const navigate = useNavigate();

  if (user) return <Navigate to={postAuthPath()} replace />;

  const pwEval = useMemo(
    () => evaluatePassword(password, { email, name: fullName }),
    [password, email, fullName],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};

    if (fullName.trim().length < 2) next.name = 'Indique o seu nome.';
    const emailParsed = emailSchema.safeParse(email);
    if (!emailParsed.success) next.email = 'Email inválido.';
    if (!pwEval.valid) next.password = 'A palavra-passe não cumpre os requisitos.';

    if (Object.keys(next).length) {
      setErrors(next);
      toast.error(next.name ?? next.email ?? next.password ?? 'Verifique os campos.');
      return;
    }

    setErrors({});
    setLoading(true);
    const { error, hasSession } = await signUp(emailParsed.data!, password, fullName.trim());
    setLoading(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('registered') || msg.includes('already')) {
        setErrors({ email: 'Já existe uma conta com este email.' });
        toast.error('Já existe uma conta com este email. Tente entrar.');
      } else if (msg.includes('pwned') || msg.includes('compromised') || msg.includes('weak')) {
        setErrors({ password: 'Esta palavra-passe foi encontrada em fugas de dados. Escolha outra.' });
        toast.error('Palavra-passe vulnerável. Escolha outra.');
      } else {
        toast.error(error.message);
      }
      return;
    }
    if (hasSession === false) {
      toast.success('Conta criada! Verifique o seu email para confirmar e continuar o orçamento.');
      navigate('/app/login', { replace: true });
      return;
    }
    toast.success('Conta criada! Bem-vindo ao Obreiro.');
    navigate('/app/quotes/new', { replace: true });
  };

  const err = 'border-destructive focus-visible:ring-destructive';

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Grátis. Sem cartão."
      formId="signup-form"
      mobileAction={{ label: loading ? 'A criar...' : 'Criar conta grátis', loading }}
      footer={
        <>
          <p>
            Já tem conta?{' '}
            <Link to="/app/login" className="font-medium text-primary hover:underline">
              Entrar
            </Link>
          </p>
          <p className="text-xs">
            Ao criar conta aceita a{' '}
            <Link to="/privacidade" className="underline hover:text-foreground">
              Política de privacidade
            </Link>
            .
          </p>
        </>
      }
    >
      <GoogleAuthButton />
      <form id="signup-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Nome</Label>
          <Input
            id="name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => { setFullName(e.target.value); if (errors.name) setErrors({ ...errors, name: undefined }); }}
            aria-invalid={!!errors.name}
            className={errors.name ? err : ''}
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors({ ...errors, email: undefined }); }}
            aria-invalid={!!errors.email}
            className={errors.email ? err : ''}
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Palavra-passe</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors({ ...errors, password: undefined }); }}
            aria-invalid={!!errors.password}
            className={errors.password ? err : ''}
          />
          <PasswordStrengthMeter evaluation={pwEval} show={password.length > 0} />
          {errors.password ? (
            <p className="text-xs text-destructive">{errors.password}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
          )}
        </div>
        <Button type="submit" className="w-full max-md:sr-only" disabled={loading}>
          {loading ? 'A criar...' : 'Criar conta grátis'}
        </Button>
      </form>
    </AuthLayout>
  );
}
