'use client';

import { LayoutDashboard, LogOut, Menu, Settings, Shield, Wallet, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { post } from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { Logo } from './logo';
import { NotificationsMenu } from './notifications-menu';
import { ThemeToggle } from './theme-toggle';

const NAV_LINKS = [
  { href: '/markets', label: 'Mercados' },
  { href: '/portfolio', label: 'Portafolio' },
  { href: '/wallet', label: 'Billetera' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hydrated, clear } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const logout = async () => {
    try {
      await post('/auth/logout');
    } catch {
      // La sesión local se limpia igualmente.
    }
    clear();
    disconnectSocket();
    router.push('/');
  };

  const initials = (user?.profile?.displayName ?? user?.email ?? '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="glass sticky top-0 z-40 border-b border-border">
      <div className="container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link href="/" aria-label="Meridian — inicio">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  pathname.startsWith(link.href)
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {hydrated && user ? (
            <>
              <NotificationsMenu />
              <Dropdown
                trigger={
                  <button
                    aria-label="Menú de usuario"
                    className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary transition-transform hover:scale-105"
                  >
                    {initials}
                  </button>
                }
              >
                <div className="border-b border-border px-3 py-2.5">
                  <p className="truncate text-sm font-semibold">{user.profile?.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <div className="py-1">
                  <DropdownItem onClick={() => router.push('/portfolio')}>
                    <LayoutDashboard className="h-4 w-4" /> Portafolio
                  </DropdownItem>
                  <DropdownItem onClick={() => router.push('/wallet')}>
                    <Wallet className="h-4 w-4" /> Billetera
                  </DropdownItem>
                  <DropdownItem onClick={() => router.push('/settings')}>
                    <Settings className="h-4 w-4" /> Ajustes
                  </DropdownItem>
                  {user.role === 'ADMIN' && (
                    <DropdownItem onClick={() => router.push('/admin')}>
                      <Shield className="h-4 w-4" /> Administración
                    </DropdownItem>
                  )}
                  <DropdownItem onClick={logout} className="text-danger hover:bg-danger/10">
                    <LogOut className="h-4 w-4" /> Cerrar sesión
                  </DropdownItem>
                </div>
              </Dropdown>
            </>
          ) : hydrated ? (
            <div className="hidden items-center gap-2 md:flex">
              <Button variant="ghost" size="sm" onClick={() => router.push('/auth/login')}>
                Iniciar sesión
              </Button>
              <Button size="sm" onClick={() => router.push('/auth/register')}>
                Crear cuenta
              </Button>
            </div>
          ) : (
            <div className="h-9 w-24" aria-hidden />
          )}
          <button
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Abrir menú"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-border md:hidden" aria-label="Móvil">
          <div className="container flex flex-col gap-1 py-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            {hydrated && !user && (
              <div className="mt-2 flex gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    router.push('/auth/login');
                  }}
                >
                  Iniciar sesión
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    router.push('/auth/register');
                  }}
                >
                  Crear cuenta
                </Button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
