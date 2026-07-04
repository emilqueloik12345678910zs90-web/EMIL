'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef } from 'react';
import { post } from '@/lib/api';
import type { AuthResponse } from '@/lib/types';
import { useAuthStore } from '@/stores/auth-store';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const exchanged = useRef(false);

  useEffect(() => {
    const code = searchParams.get('code');
    if (!code || exchanged.current) return;
    exchanged.current = true;
    post<AuthResponse>('/auth/oauth/exchange', { code })
      .then((session) => {
        setSession(session);
        toast.success(`Hola, ${session.user.profile?.displayName ?? ''}`.trim());
        router.replace('/markets');
      })
      .catch(() => {
        toast.error('No se pudo completar el inicio de sesión');
        router.replace('/auth/login');
      });
  }, [searchParams, setSession, router]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <Spinner className="h-8 w-8 text-primary" />
      <p className="text-sm text-muted-foreground">Completando inicio de sesión…</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackHandler />
    </Suspense>
  );
}
