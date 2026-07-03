'use client';

import { motion } from 'framer-motion';
import { Clock, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { formatCompactCents, formatPct, timeUntil } from '@/lib/format';
import type { MarketCard as MarketCardType } from '@/lib/types';
import { MarketStatusBadge } from '@/components/ui/badge';

export function MarketCard({ market, index = 0 }: { market: MarketCardType; index?: number }) {
  const yes = market.outcomes.find((o) => o.index === 0);
  const no = market.outcomes.find((o) => o.index === 1);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.3) }}
      whileHover={{ y: -3 }}
      className="group relative flex flex-col rounded-xl border border-border bg-card p-5 shadow-card transition-colors hover:border-primary/40"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {market.category.name}
        </span>
        <MarketStatusBadge status={market.status} />
      </div>

      <Link href={`/markets/${market.slug}`} className="mt-3 flex-1">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug transition-colors group-hover:text-primary">
          {market.title}
        </h3>
      </Link>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          href={`/markets/${market.slug}?outcome=${yes?.id ?? ''}`}
          className="flex items-center justify-between rounded-lg bg-success/10 px-3.5 py-2.5 transition-colors hover:bg-success/20"
        >
          <span className="text-sm font-medium text-success">{yes?.label ?? 'Sí'}</span>
          <span className="tabular text-sm font-bold text-success">
            {formatPct(yes?.lastPriceCents)}
          </span>
        </Link>
        <Link
          href={`/markets/${market.slug}?outcome=${no?.id ?? ''}`}
          className="flex items-center justify-between rounded-lg bg-danger/10 px-3.5 py-2.5 transition-colors hover:bg-danger/20"
        >
          <span className="text-sm font-medium text-danger">{no?.label ?? 'No'}</span>
          <span className="tabular text-sm font-bold text-danger">
            {formatPct(no?.lastPriceCents)}
          </span>
        </Link>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
        <span className="tabular inline-flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5" />
          {formatCompactCents(market.totalVolumeCents)} vol.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          {timeUntil(market.closesAt)}
        </span>
      </div>
    </motion.article>
  );
}
