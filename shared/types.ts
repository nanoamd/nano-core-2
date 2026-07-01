/**
 * Nano Core — shared domain types.
 *
 * This file is the single source of truth for the data contract exchanged
 * between the backend engine and the frontend dashboard. It is imported by
 * both `server/` and `web/` via relative paths.
 */

/** High level lifecycle state of the trading engine. */
export type EngineStatus =
  | 'stopped'
  | 'connecting'
  | 'scanning'
  | 'running'
  | 'error';

export interface Token {
  address: string;
  symbol: string;
  name: string;
}

export type TradeStatus = 'open' | 'closed';

export interface Trade {
  id: string;
  walletId: string;
  walletAddress: string;
  walletLabel: string;
  token: Token;
  status: TradeStatus;

  /** Capital allocated to the shadow position, in GBP. */
  sizeGbp: number;
  /** Units of the token the allocated capital bought at entry. */
  quantity: number;

  entryTime: number;
  exitTime: number | null;
  holdTimeSec: number | null;

  entryPrice: number;
  /** Live price while open; final exit price once closed. */
  currentPrice: number;
  exitPrice: number | null;

  /** Unrealised while open, realised once closed. */
  pnlGbp: number;
  returnPct: number;

  marketCap: number;
  liquidity: number;

  txHashOpen: string;
  txHashClose: string | null;

  reasonOpen: string;
  reasonClose: string | null;
}

export interface Wallet {
  id: string;
  address: string;
  label: string;
  status: 'active' | 'idle' | 'disconnected';
  holding: boolean;
  roiPct: number;
  winRate: number;
  avgHoldTimeSec: number;
  avgTradeSizeGbp: number;
  tradesCompleted: number;
  realisedPnlGbp: number;
  lastTradeAt: number | null;
}

export interface Account {
  startingCapitalGbp: number;
  /** Available (uninvested) cash. */
  balanceGbp: number;
  /** Cash + live value of open positions. */
  equityGbp: number;
  updatedAt: number;
}

export interface EquityPoint {
  t: number;
  equity: number;
  balance: number;
}

export type EventLevel = 'info' | 'success' | 'warn' | 'error';

export interface ActivityEvent {
  id: string;
  t: number;
  level: EventLevel;
  type: string;
  message: string;
  meta?: Record<string, unknown>;
}

export interface Stats {
  balanceGbp: number;
  equityGbp: number;
  startingCapitalGbp: number;

  todayReturnPct: number;
  weekReturnPct: number;
  monthReturnPct: number;
  totalReturnPct: number;

  todayPnlGbp: number;

  openTrades: number;
  closedTrades: number;

  winRate: number;
  avgWinPct: number;
  avgLossPct: number;
  largestWinGbp: number;
  largestLoserGbp: number;

  trackedWallets: number;
  activeWallets: number;
}

export interface EngineConfig {
  startingCapitalGbp: number;
  maxConcurrentTrades: number;
  /** Fraction of available balance allocated per new trade (0-1). */
  perTradeAllocationPct: number;
  compounding: boolean;
  /** Engine price-update cadence in ms. */
  tickMs: number;
}

/** Full snapshot pushed on connect and on demand. */
export interface Snapshot {
  status: EngineStatus;
  startedAt: number | null;
  config: EngineConfig;
  account: Account;
  stats: Stats;
  wallets: Wallet[];
  openTrades: Trade[];
  recentClosedTrades: Trade[];
  equityCurve: EquityPoint[];
  events: ActivityEvent[];
  serverTime: number;
}

/** Messages streamed from server → client over the WebSocket. */
export type ServerMessage =
  | { type: 'snapshot'; payload: Snapshot }
  | { type: 'status'; payload: { status: EngineStatus; startedAt: number | null } }
  | { type: 'account'; payload: Account }
  | { type: 'stats'; payload: Stats }
  | { type: 'wallet'; payload: Wallet }
  | { type: 'trade:open'; payload: Trade }
  | { type: 'trade:update'; payload: Trade }
  | { type: 'trade:close'; payload: Trade }
  | { type: 'equity'; payload: EquityPoint }
  | { type: 'event'; payload: ActivityEvent };

/** Messages sent from client → server over the WebSocket. */
export type ClientMessage =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'snapshot' };
