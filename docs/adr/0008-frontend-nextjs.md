# ADR-0008 — Next.js App Router con sistema de diseño propio

**Estado:** Aceptada · 2026-07

## Decisión
- App Router con RSC: landing y catálogo se sirven con SSR/ISR; las vistas de trading son
  client components hidratados con React Query + Socket.IO.
- Sistema de diseño propio estilo shadcn/ui (componentes copiados al repo, no dependencia):
  tokens CSS (HSL) para theming claro/oscuro, Tailwind para composición, Framer Motion para
  microinteracciones, `next-themes` para el modo de color.
- Gráficos: componente SVG propio (área + crosshair) — sin dependencia pesada de charting,
  control total del estilo premium y del rendimiento.

## Consecuencias
- (+) TTFB mínimo en páginas públicas (SEO), interactividad total en trading.
- (+) Identidad visual 100% original y ajustable.
- (−) Mantener componentes UI propios (aceptado: es el estándar shadcn).
