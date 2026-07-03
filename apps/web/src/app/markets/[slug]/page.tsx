import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serverGet } from '@/lib/server-api';
import type { MarketDetail } from '@/lib/types';
import { MarketView } from './market-view';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const market = await serverGet<MarketDetail>(`/markets/${slug}`, 60);
  if (!market) return { title: 'Mercado' };
  const yes = market.outcomes.find((o) => o.index === 0);
  return {
    title: market.title,
    description: `${market.question} — probabilidad actual: ${yes?.lastPriceCents ?? '—'}%.`,
  };
}

export default async function MarketPage({ params }: PageProps) {
  const { slug } = await params;
  const market = await serverGet<MarketDetail>(`/markets/${slug}`, 15);
  if (!market) notFound();
  return <MarketView initialMarket={market} />;
}
