'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, post } from '@/lib/api';
import type { AuthResponse } from '@/lib/types';
import { useAuthStore } from '@/stores/auth-store';
import { AuthShell, GoogleButton, OrDivider } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

const registerSchema = z.object({
  displayName: z.string().min(2, 'Mínimo 2 caracteres').max(50),
  email: z.string().email('Email inválido'),
  password: z
    .string()
    .min(10, 'Mínimo 10 caracteres')
    .regex(/^(?=.*[a-zA-Z])(?=.*\d).+$/, 'Debe incluir al menos una letra y un número'),
});
type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [loading, setLoading] = useState(false);
  const form = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = form.handleSubmit(async (values) => {
    setLoading(true);
    try {
      const session = await post<AuthResponse>('/auth/register', values);
      setSession(session);
      toast.success(
        'Cuenta creada',
        'Te enviamos un correo para verificar tu email. Ya puedes explorar los mercados.',
      );
      router.push('/markets');
    } catch (error) {
      toast.error(
        'No se pudo crear la cuenta',
        error instanceof ApiError ? error.message : 'Inténtalo de nuevo',
      );
    } finally {
      setLoading(false);
    }
  });

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Saldo de demostración incluido para empezar a operar."
      footer={
        <>
          ¿Ya tienes cuenta?{' '}
          <Link href="/auth/login" className="font-medium text-primary hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <GoogleButton label="Registrarse con Google" />
      <OrDivider />
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="displayName">Nombre</Label>
          <Input
            id="displayName"
            autoComplete="name"
            placeholder="Cómo quieres que te vean"
            className="mt-1.5"
            {...form.register('displayName')}
          />
          <FieldError message={form.formState.errors.displayName?.message} />
        </div>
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
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="mt-1.5"
            {...form.register('password')}
          />
          <FieldError message={form.formState.errors.password?.message} />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Mínimo 10 caracteres, con letras y números.
          </p>
        </div>
        <Button type="submit" className="w-full" loading={loading}>
          Crear cuenta
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Al registrarte aceptas operar en una plataforma de demostración con saldo virtual.
        </p>
      </form>
    </AuthShell>
  );
}
