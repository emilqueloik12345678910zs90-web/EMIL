'use client';

import Link from 'next/link';
import { useState } from 'react';
import { post } from '@/lib/api';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await post('/auth/forgot-password', { email });
    } finally {
      // Respuesta idéntica exista o no la cuenta (anti-enumeración).
      setSent(true);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te enviaremos un enlace para elegir una nueva."
      footer={
        <Link href="/auth/login" className="font-medium text-primary hover:underline">
          ← Volver a iniciar sesión
        </Link>
      }
    >
      {sent ? (
        <p className="rounded-lg bg-success/10 p-4 text-sm leading-relaxed text-success">
          Si existe una cuenta con ese email, recibirás un enlace de recuperación en unos minutos.
          Revisa también la carpeta de spam.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5"
              autoComplete="email"
            />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Enviar enlace
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
