'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ApiError, post } from '@/lib/api';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await post('/auth/reset-password', { token, password });
      toast.success('Contraseña actualizada', 'Ya puedes iniciar sesión con la nueva contraseña.');
      router.push('/auth/login');
    } catch (error) {
      toast.error(
        'No se pudo restablecer',
        error instanceof ApiError ? error.message : 'El enlace puede haber expirado',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Nueva contraseña" subtitle="Elige una contraseña segura para tu cuenta.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="password">Nueva contraseña</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5"
            autoComplete="new-password"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Mínimo 10 caracteres, con letras y números. Se cerrarán todas tus sesiones activas.
          </p>
        </div>
        <Button type="submit" className="w-full" loading={loading} disabled={!token}>
          Guardar contraseña
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
