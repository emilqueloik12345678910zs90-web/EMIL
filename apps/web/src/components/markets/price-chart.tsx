'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDateTime } from '@/lib/format';
import type { Candle } from '@/lib/types';

interface PriceChartProps {
  candles: Candle[];
  color?: 'success' | 'primary' | 'danger';
  height?: number;
}

const COLOR_VARS = {
  success: 'hsl(var(--success))',
  primary: 'hsl(var(--primary))',
  danger: 'hsl(var(--danger))',
};

/**
 * Gráfico de área SVG propio (ADR-0008): probabilidad implícita 0–100 con
 * crosshair interactivo, gradiente y ejes discretos. Sin dependencias.
 */
export function PriceChart({ candles, color = 'primary', height = 280 }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const points = useMemo(() => candles.map((c) => ({ t: new Date(c.t).getTime(), v: c.c })), [candles]);

  const { path, area, xFor, yFor } = useMemo(() => {
    const pad = { top: 12, bottom: 22, left: 8, right: 44 };
    const innerW = Math.max(10, width - pad.left - pad.right);
    const innerH = height - pad.top - pad.bottom;
    if (points.length === 0) {
      return { path: '', area: '', xFor: () => 0, yFor: () => 0 };
    }
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t || t0 + 1;
    const span = Math.max(1, t1 - t0);
    const xFor = (t: number) => pad.left + ((t - t0) / span) * innerW;
    const yFor = (v: number) => pad.top + (1 - v / 100) * innerH;

    let d = `M ${xFor(points[0].t)} ${yFor(points[0].v)}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${xFor(points[i].t)} ${yFor(points[i].v)}`;
    }
    const areaPath = `${d} L ${xFor(t1)} ${pad.top + innerH} L ${xFor(t0)} ${pad.top + innerH} Z`;
    return { path: d, area: areaPath, xFor, yFor };
  }, [points, width, height]);

  const onMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (points.length === 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        const dist = Math.abs(xFor(points[i].t) - x);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      setHover(best);
    },
    [points, xFor],
  );

  if (candles.length === 0) {
    return (
      <div
        ref={containerRef}
        style={{ height }}
        className="flex items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground"
      >
        Aún no hay operaciones en este periodo
      </div>
    );
  }

  const stroke = COLOR_VARS[color];
  const hovered = hover !== null ? points[hover] : null;
  const hoveredCandle = hover !== null ? candles[hover] : null;
  const gradientId = `chart-gradient-${color}`;

  return (
    <div ref={containerRef} className="relative w-full select-none">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="Evolución de la probabilidad implícita"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[25, 50, 75].map((level) => (
          <g key={level}>
            <line
              x1={0}
              x2={width - 40}
              y1={yFor(level)}
              y2={yFor(level)}
              stroke="hsl(var(--border))"
              strokeDasharray="3 5"
              strokeWidth={1}
            />
            <text
              x={width - 36}
              y={yFor(level) + 4}
              fontSize={10}
              fill="hsl(var(--muted-foreground))"
              className="tabular"
            >
              {level}%
            </text>
          </g>
        ))}

        <path d={area} fill={`url(#${gradientId})`} />
        <path d={path} fill="none" stroke={stroke} strokeWidth={2} strokeLinejoin="round" />

        {hovered && (
          <g>
            <line
              x1={xFor(hovered.t)}
              x2={xFor(hovered.t)}
              y1={8}
              y2={height - 22}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={1}
              strokeDasharray="2 3"
            />
            <circle cx={xFor(hovered.t)} cy={yFor(hovered.v)} r={4.5} fill={stroke} stroke="hsl(var(--card))" strokeWidth={2} />
          </g>
        )}
      </svg>

      {hovered && hoveredCandle && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-xl"
          style={{
            left: Math.min(Math.max(xFor(hovered.t) - 60, 0), width - 150),
          }}
        >
          <p className="tabular font-semibold">{hovered.v}% de probabilidad</p>
          <p className="tabular mt-0.5 text-muted-foreground">
            {formatDateTime(hoveredCandle.t)} · vol {hoveredCandle.v}
          </p>
        </div>
      )}
    </div>
  );
}
