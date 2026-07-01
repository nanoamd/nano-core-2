import type { Token } from '../../../../shared/types.js';

/**
 * A wallet the platform monitors. Identity (id/address/label) is owned by the
 * engine and persisted; the `skill`/`activity`/`volatility` fields are only
 * meaningful to the simulated data source and are ignored by a real source.
 */
export interface MonitoredWallet {
  id: string;
  address: string;
  label: string;
  skill: number;
  activity: number;
  volatility: number;
}

/** Emitted when a monitored wallet opens a position we may shadow-copy. */
export interface BuySignal {
  walletId: string;
  token: Token;
  price: number;
  marketCap: number;
  liquidity: number;
  txHash: string;
  /** Intended holding period before the wallet exits (ms). */
  plannedHoldMs: number;
  /** Per-tick log drift the engine applies to the shadow position's price. */
  drift: number;
  /** Total price-path volatility (std-dev of terminal log return). */
  pathVolatility: number;
}

/** Emitted when a monitored wallet exits a position (used by real sources). */
export interface SellSignal {
  walletId: string;
  txHash: string;
  reason: string;
}

export interface DataSourceHandlers {
  onBuy(signal: BuySignal): void;
  onSell(signal: SellSignal): void;
  onWalletStatus(walletId: string, status: 'active' | 'idle' | 'disconnected'): void;
  log(level: 'info' | 'success' | 'warn' | 'error', type: string, message: string): void;
}

/**
 * The contract every trade-signal provider must implement. Shipping V1 uses
 * {@link SimulatedDataSource}; a future live provider (Solana RPC / Geyser /
 * a third-party wallet-tracking API) can implement this same interface without
 * any change to the trading engine.
 */
export interface WalletDataSource {
  readonly name: string;
  start(wallets: MonitoredWallet[], handlers: DataSourceHandlers): void;
  stop(): void;
}
