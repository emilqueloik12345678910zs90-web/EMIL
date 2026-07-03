import Link from 'next/link';
import { Logo } from './logo';

const COLUMNS = [
  {
    title: 'Producto',
    links: [
      { label: 'Explorar mercados', href: '/markets' },
      { label: 'Cómo funciona', href: '/#como-funciona' },
      { label: 'Preguntas frecuentes', href: '/#faq' },
    ],
  },
  {
    title: 'Cuenta',
    links: [
      { label: 'Crear cuenta', href: '/auth/register' },
      { label: 'Iniciar sesión', href: '/auth/login' },
      { label: 'Portafolio', href: '/portfolio' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/50">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            El mercado de lo que viene. Negocia probabilidades sobre eventos del mundo real con
            un libro de órdenes transparente y liquidación automática.
          </p>
          <p className="mt-6 text-xs text-muted-foreground/70">
            Plataforma de demostración con saldo virtual. No constituye asesoramiento financiero.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h4 className="text-sm font-semibold">{column.title}</h4>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border py-6">
        <div className="container flex flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} Meridian. Todos los derechos reservados.</p>
          <p className="tabular">Datos en tiempo real · Liquidación automática · Ledger auditable</p>
        </div>
      </div>
    </footer>
  );
}
