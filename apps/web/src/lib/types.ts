/** Contratos de la API Meridian (ver docs/api.md y Swagger en /docs). */

export type MarketStatus = 'DRAFT' | 'OPEN' | 'SUSPENDED' | 'CLOSED' | 'RESOLVED' | 'CANCELLED';
export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'LIMIT' | 'MARKET';
export type OrderStatus = 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED' | 'EXPIRED';
export type UserRole = 'USER' | 'MODERATOR' | 'ADMIN';

export interface Paginated<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Profile {
  displayName: string;
  handle: string;
  avatarUrl?: string | null;
  bio?: string | null;
  country?: string | null;
  timezone?: string;
  locale?: string;
}

export interface User {
  id: string;
  email: string;
  role: UserRole;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  profile: Profile | null;
  googleLinked?: boolean;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export interface MfaChallenge {
  mfaRequired: true;
  mfaToken: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  openMarketsCount?: number;
}

export interface Outcome {
  id: string;
  label: string;
  index: number;
  lastPriceCents: number;
}

export interface MarketCard {
  id: string;
  slug: string;
  title: string;
  question: string;
  imageUrl?: string | null;
  status: MarketStatus;
  featured: boolean;
  closesAt: string;
  resolvedOutcomeId?: string | null;
  totalVolumeCents: number;
  tradesCount: number;
  openInterest: number;
  createdAt: string;
  category: { slug: string; name: string; icon?: string | null };
  outcomes: Outcome[];
}

export interface MarketDetail extends MarketCard {
  description: string;
  resolutionRules: string;
  resolvedAt?: string | null;
  tags: { slug: string; name: string }[];
  createdBy?: { profile: { displayName: string; handle: string } | null };
  commentsCount: number;
  favoritesCount: number;
}

export interface BookSnapshot {
  outcomeId: string;
  label: string;
  lastPriceCents: number;
  bestBidCents: number | null;
  bestAskCents: number | null;
  bids: [number, number][];
  asks: [number, number][];
}

export interface TradeRow {
  id: string;
  outcomeId: string;
  kind: 'DIRECT' | 'MINT';
  priceCents: number;
  quantity: number;
  takerSide: OrderSide;
  createdAt: string;
}

export interface Candle {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface Order {
  id: string;
  marketId: string;
  outcomeId: string;
  side: OrderSide;
  type: OrderType;
  status: OrderStatus;
  limitPriceCents: number | null;
  quantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  avgFillPriceCents: number | null;
  createdAt: string;
  market?: { slug: string; title: string; status: MarketStatus };
  outcome?: { label: string; lastPriceCents: number };
}

export interface Wallet {
  id: string;
  availableCents: number;
  lockedCents: number;
  currency: string;
}

export interface LedgerEntry {
  id: string;
  type: string;
  availableDelta: number;
  lockedDelta: number;
  availableAfter: number;
  lockedAfter: number;
  description?: string | null;
  createdAt: string;
}

export interface Position {
  id: string;
  marketId: string;
  marketSlug: string;
  marketTitle: string;
  marketStatus: MarketStatus;
  closesAt: string;
  outcomeId: string;
  outcomeLabel: string;
  quantity: number;
  lockedQuantity: number;
  lastPriceCents: number;
  avgPriceCents: number | null;
  costBasisCents: number;
  valueCents: number;
  unrealizedPnlCents: number;
  maxPayoutCents: number;
}

export interface PortfolioSummary {
  availableCents: number;
  lockedCents: number;
  positionsValueCents: number;
  equityCents: number;
  realizedPnlCents: number;
  unrealizedPnlCents: number;
  totalPnlCents: number;
  netDepositsCents: number;
  roiBps: number | null;
  openOrdersCount: number;
  openPositionsCount: number;
}

export interface Portfolio {
  summary: PortfolioSummary;
  positions: Position[];
}

export interface HistoryRow {
  id: string;
  marketSlug: string;
  marketTitle: string;
  outcomeLabel?: string;
  side: OrderSide;
  kind: 'DIRECT' | 'MINT';
  priceCents: number;
  quantity: number;
  notionalCents: number;
  feeCents: number;
  role: 'maker' | 'taker';
  executedAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: { marketSlug?: string } | null;
  readAt: string | null;
  createdAt: string;
}

export interface CommentRow {
  id: string;
  body: string;
  createdAt: string;
  parentId?: string | null;
  user: { profile: Profile | null };
  replies?: CommentRow[];
}

export interface SessionRow {
  id: string;
  deviceLabel: string | null;
  ip: string | null;
  lastUsedAt: string;
  createdAt: string;
  current: boolean;
}

export interface AdminMetrics {
  users: { total: number; last24h: number };
  markets: Record<string, number>;
  volume: { totalCents: number; last24hCents: number };
  trades: { total: number; last24h: number };
  openInterest: number;
  topMarkets: { id: string; slug: string; title: string; totalVolumeCents: number; tradesCount: number }[];
}
