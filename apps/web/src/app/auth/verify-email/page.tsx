'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

function VerifyEmailHandler() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const requested = useRef(false);

  useEffect(() => {
    if (!token) {
      setState('error');
      return;
    }
    if (requested.current) return;
    requested.current = true;
    post('/auth/verify-email', { token })
      .then(() => setState('ok'))
      .catch(() => setState('error'));
  }, [token]);

  return (
    <AuthShell title="Verificación de email">
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        {state === 'loading' && <Spinner className="h-8 w-8 text-primary" />}
        {state === 'ok' && (
          <>
            <CheckCircle2 className="h-12 w-12 text-success" />
            <p className="text-sm text-muted-foreground">
              Tu correo quedó verificado. Tu cuenta está completamente activa.
            </p>
            <Link href="/markets">
              <Button>Ir a los mercados</Button>
            </Link>
          </>
        )}
        {state === 'error' && (
          <>
            <XCircle className="h-12 w-12 text-danger" />
            <p className="text-sm text-muted-foreground">
              El enlace no es válido o ya expiró. Puedes solicitar uno nuevo desde Ajustes.
            </p>
            <Link href="/settings">
              <Button variant="secondary">Ir a Ajustes</Button>
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailHandler />
    </Suspense>
  );
}
