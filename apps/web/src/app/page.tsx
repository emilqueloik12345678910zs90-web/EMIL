import { ArrowRight, BarChart3, LineChart, Lock, Radio, ShieldCheck, Zap } from 'lucide-react';
import Link from 'next/link';
import { MarketCard } from '@/components/markets/market-card';
import { Button } from '@/components/ui/button';
import { formatCompactCents } from '@/lib/format';
import { serverGet } from '@/lib/server-api';
import type { MarketCard as MarketCardType, Paginated } from '@/lib/types';

const FAQS = [
  {
    q: '¿Qué es un mercado predictivo?',
    a: 'Es un mercado donde se negocian contratos ligados a eventos futuros. Cada contrato del resultado ganador paga 100¢ al resolverse; el precio al que cotiza (entre 1¢ y 99¢) refleja la probabilidad que el mercado asigna a ese resultado.',
  },
  {
    q: '¿Cómo se forma el precio?',
    a: 'Mediante un libro de órdenes con prioridad precio-tiempo, igual que en un mercado financiero profesional. Compradores y vendedores publican órdenes límite y el motor las cruza al mejor precio disponible.',
  },
  {
    q: '¿Qué pasa cuando el evento se resuelve?',
    a: 'El mercado se cierra, un administrador lo resuelve según las reglas públicas de resolución y cada share del resultado ganador se liquida automáticamente a 100¢. El resto expira sin valor.',
  },
  {
    q: '¿Puedo vender antes de la resolución?',
    a: 'Sí. Puedes cerrar tu posición en cualquier momento vendiendo tus shares al precio de mercado, asegurando ganancias o limitando pérdidas sin esperar al desenlace.',
  },
  {
    q: '¿Es dinero real?',
    a: 'Esta instancia funciona con saldo virtual de demostración: toda la mecánica de mercado es real (libro de órdenes, liquidación, ledger auditable), sin riesgo económico.',
  },
];

const STEPS = [
  {
    icon: LineChart,
    title: 'Elige un mercado',
    text: 'Explora eventos de política, economía, cripto, deportes y más. Cada precio es una probabilidad en tiempo real.',
  },
  {
    icon: Zap,
    title: 'Toma posición',
    text: 'Compra "Sí" si crees que ocurrirá o "No" si crees que no. Órdenes límite o a mercado, con ejecución instantánea.',
  },
  {
    icon: BarChart3,
    title: 'Cobra si aciertas',
    text: 'Cada share ganadora paga 100¢ al resolverse. O vende antes y asegura tu beneficio cuando el mercado se mueva a tu favor.',
  },
];

export default async function LandingPage() {
  const featured = await serverGet<Paginated<MarketCardType>>(
    '/markets?status=OPEN&sort=volume&pageSize=6',
    120,
  );
  const markets = featured?.data ?? [];
  const totalVolume = markets.reduce((sum, m) => sum + Number(m.totalVolumeCents), 0);

  return (
    <div>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,hsl(var(--primary)/0.18),transparent)]"
        />
        <div className="container relative flex flex-col items-center py-24 text-center md:py-32">
          <span className="animate-fade-in inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-muted-foreground">
            <Radio className="h-3.5 w-3.5 text-primary" />
            Precios y libros de órdenes en tiempo real
          </span>
          <h1 className="animate-fade-in mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight md:text-6xl">
            El mercado de <span className="text-gradient">lo que viene</span>
          </h1>
          <p className="animate-fade-in mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Negocia probabilidades sobre eventos del mundo real con un libro de órdenes
            transparente, liquidación automática y datos al instante.
          </p>
          <div className="animate-fade-in mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/markets">
              <Button size="lg" className="w-full shadow-glow sm:w-auto">
                Explorar mercados <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/auth/register">
              <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                Crear cuenta gratis
              </Button>
            </Link>
          </div>

          <dl className="mt-16 grid w-full max-w-2xl grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card/60 py-5">
            {[
              { label: 'Mercados activos', value: String(featured?.meta.total ?? '—') },
              { label: 'Volumen negociado', value: totalVolume ? formatCompactCents(totalVolume) : '—' },
              { label: 'Liquidación', value: '100¢' },
            ].map((stat) => (
              <div key={stat.label} className="px-4">
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </dt>
                <dd className="tabular mt-1 text-2xl font-bold">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Mercados destacados ── */}
      {markets.length > 0 && (
        <section className="container pb-20">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Mercados destacados</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Los eventos con más volumen ahora mismo
              </p>
            </div>
            <Link
              href="/markets"
              className="hidden items-center gap-1 text-sm font-medium text-primary hover:underline sm:inline-flex"
            >
              Ver todos <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {markets.map((market, i) => (
              <MarketCard key={market.id} market={market} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* ── Cómo funciona ── */}
      <section id="como-funciona" className="border-y border-border bg-card/40 py-20">
        <div className="container">
          <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
            Cómo funciona
          </h2>
          <p className="mx-auto mt-2 max-w-md text-center text-sm text-muted-foreground">
            Tres pasos entre tu análisis y el mercado
          </p>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <div
                key={step.title}
                className="relative rounded-xl border border-border bg-card p-6 shadow-card"
              >
                <span className="tabular absolute right-5 top-5 text-4xl font-bold text-muted-foreground/15">
                  0{i + 1}
                </span>
                <div className="inline-flex rounded-xl bg-primary/12 p-3 text-primary">
                  <step.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, text: 'Ledger contable auditable en cada movimiento' },
              { icon: Lock, text: 'MFA, sesiones revocables y cifrado de secretos' },
              { icon: Zap, text: 'Motor de matching con prioridad precio-tiempo' },
            ].map((item) => (
              <div
                key={item.text}
                className="flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3"
              >
                <item.icon className="h-5 w-5 shrink-0 text-primary" />
                <p className="text-xs leading-snug text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="container py-20">
        <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
          Preguntas frecuentes
        </h2>
        <div className="mx-auto mt-10 max-w-2xl space-y-3">
          {FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-xl border border-border bg-card px-5 py-4 transition-colors open:border-primary/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                {faq.q}
                <span className="text-muted-foreground transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── CTA final ── */}
      <section className="container pb-24">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-10 text-center md:p-16">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_50%_120%,hsl(var(--primary)/0.15),transparent)]"
          />
          <h2 className="relative text-2xl font-bold tracking-tight md:text-3xl">
            ¿Qué crees que va a pasar?
          </h2>
          <p className="relative mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Convierte tu criterio en una posición. Crea tu cuenta y recibe saldo de demostración
            para empezar a operar en segundos.
          </p>
          <Link href="/auth/register" className="relative mt-8 inline-block">
            <Button size="lg" className="shadow-glow">
              Empezar ahora <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
