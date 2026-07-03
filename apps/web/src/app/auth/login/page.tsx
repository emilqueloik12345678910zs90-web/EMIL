'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, post } from '@/lib/api';
import type { AuthResponse, MfaChallenge } from '@/lib/types';
import { useAuthStore } from '@/stores/auth-store';
import { AuthShell, GoogleButton, OrDivider } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Introduce tu contraseña'),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);

  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const finish = (session: AuthResponse) => {
    setSession(session);
    toast.success(`Hola de nuevo, ${session.user.profile?.displayName ?? ''}`.trim());
    router.push('/markets');
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setLoading(true);
    try {
      const result = await post<AuthResponse | MfaChallenge>('/auth/login', values);
      if ('mfaRequired' in result) {
        setMfaToken(result.mfaToken);
      } else {
        finish(result);
      }
    } catch (error) {
      toast.error(
        'No se pudo iniciar sesión',
        error instanceof ApiError ? error.message : 'Inténtalo de nuevo',
      );
    } finally {
      setLoading(false);
    }
  });

  const onVerifyMfa = async () => {
    if (!mfaToken) return;
    setLoading(true);
    try {
      const result = await post<AuthResponse>('/auth/mfa/verify', { mfaToken, code: mfaCode });
      finish(result);
    } catch (error) {
      toast.error(
        'Código incorrecto',
        error instanceof ApiError ? error.message : 'Inténtalo de nuevo',
      );
    } finally {
      setLoading(false);
    }
  };

  if (mfaToken) {
    return (
      <AuthShell
        title="Verificación en dos pasos"
        subtitle="Introduce el código de 6 dígitos de tu aplicación de autenticación."
      >
        <Label htmlFor="mfa-code">Código</Label>
        <Input
          id="mfa-code"
          value={mfaCode}
          onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          className="tabular mt-1.5 text-center text-lg tracking-[0.5em]"
          autoFocus
        />
        <Button
          className="mt-5 w-full"
          loading={loading}
          disabled={mfaCode.length !== 6}
          onClick={onVerifyMfa}
        >
          Verificar
        </Button>
        <button
          className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground"
          onClick={() => setMfaToken(null)}
        >
          ← Volver
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Inicia sesión"
      subtitle="Bienvenido de nuevo a Meridian."
      footer={
        <>
          ¿No tienes cuenta?{' '}
          <Link href="/auth/register" className="font-medium text-primary hover:underline">
            Crear cuenta
          </Link>
        </>
      }
    >
      <GoogleButton label="Continuar con Google" />
      <OrDivider />
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="mt-1.5"
            {...form.register('email')}
          />
          <FieldError message={form.formState.errors.email?.message} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Contraseña</Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs text-muted-foreground hover:text-primary"
            >
              ¿La olvidaste?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="mt-1.5"
            {...form.register('password')}
          />
          <FieldError message={form.formState.errors.password?.message} />
        </div>
        <Button type="submit" className="w-full" loading={loading}>
          Iniciar sesión
        </Button>
      </form>
    </AuthShell>
  );
}
