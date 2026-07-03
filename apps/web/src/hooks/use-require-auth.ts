'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '@/stores/auth-store';

/** Redirige a /auth/login si no hay sesión una vez hidratado el store. */
export function useRequireAuth(requiredRole?: 'ADMIN') {
  const router = useRouter();
  const { user, hydrated } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      router.replace('/auth/login');
    } else if (requiredRole && user.role !== requiredRole) {
      router.replace('/markets');
    }
  }, [hydrated, user, requiredRole, router]);

  return { user, ready: hydrated && Boolean(user) && (!requiredRole || user?.role === requiredRole) };
}
