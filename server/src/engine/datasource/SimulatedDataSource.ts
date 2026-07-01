import type { EngineConfig } from '../../../../shared/types.js';
import { makeTokenName, makeWalletLabel } from '../names.js';
import {
  fakeSolAddress,
  fakeTxHash,
  randInt,
  randNormal,
  randRange,
  uuid,
} from '../rng.js';
import type {
  DataSourceHandlers,
  MonitoredWallet,
  WalletDataSource,
} from './WalletDataSource.js';

/**
 * Deterministic-enough, self-contained simulation of profitable on-chain
 * wallets. It fabricates believable buy signals at Poisson-distributed
 * intervals scaled by each wallet's `activity`. Trade outcomes are biased by
 * each wallet's `skill` but carry genuine variance, so win/loss mixes and
 * equity curves look realistic.
 *
 * This exists so the platform is fully autonomous with zero external
 * dependencies — it will run overnight with no RPC endpoint, API key or
 * network access. Replace it with a real {@link WalletDataSource} to go live.
 */
export class SimulatedDataSource implements WalletDataSource {
  readonly name = 'simulated';

  private handlers: DataSourceHandlers | null = null;
  private timers = new Set<NodeJS.Timeout>();
  private running = false;

  constructor(private readonly config: EngineConfig) {}

  start(wallets: MonitoredWallet[], handlers: DataSourceHandlers): void {
    this.handlers = handlers;
    this.running = true;
    handlers.log('success', 'datasource', `Simulated wallet feed online — ${wallets.length} wallets`);
    for (const w of wallets) {
      handlers.onWalletStatus(w.id, 'active');
      this.scheduleNextBuy(w);
      this.scheduleFlicker(w);
    }
  }

  stop(): void {
    this.running = false;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.handlers = null;
  }

  private after(ms: number, fn: () => void): void {
    if (!this.running) return;
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (this.running) fn();
    }, ms);
    this.timers.add(t);
  }

  /** Occasionally toggle a wallet between active/idle for lifelike status. */
  private scheduleFlicker(w: MonitoredWallet): void {
    this.after(randRange(45_000, 180_000), () => {
      if (!this.handlers) return;
      const idle = Math.random() < 0.25;
      this.handlers.onWalletStatus(w.id, idle ? 'idle' : 'active');
      this.scheduleFlicker(w);
    });
  }

  private scheduleNextBuy(w: MonitoredWallet): void {
    // Higher activity → shorter mean gap between buys. Base mean ~90s.
    const meanGapMs = 90_000 / Math.max(0.15, w.activity);
    // Exponential inter-arrival for Poisson-like behaviour.
    const gap = -Math.log(1 - Math.random()) * meanGapMs;
    const clamped = Math.min(Math.max(gap, 8_000), 12 * 60_000);
    this.after(clamped, () => {
      this.emitBuy(w);
      this.scheduleNextBuy(w);
    });
  }

  private emitBuy(w: MonitoredWallet): void {
    if (!this.handlers) return;

    const meta = makeTokenName();
    const token = {
      address: fakeSolAddress(),
      symbol: meta.symbol,
      name: meta.name,
    };

    // Entry price — small memecoin unit prices.
    const price = randRange(0.0000004, 0.02);
    const marketCap = randRange(15_000, 3_000_000);
    const liquidity = marketCap * randRange(0.05, 0.35);

    // Holding period: seconds to a few minutes.
    const plannedHoldMs = randInt(20_000, 8 * 60_000);
    const ticks = Math.max(1, Math.round(plannedHoldMs / this.config.tickMs));

    // Target terminal return biased by skill, with real variance so plenty of
    // trades lose money.
    const targetReturn = randNormal(w.skill, 0.32);
    const clampedTarget = Math.max(-0.9, targetReturn);
    const drift = Math.log(1 + clampedTarget) / ticks;

    // Convert a wallet's total-path volatility into a per-tick shock sigma.
    const pathVolatility = w.volatility;

    this.handlers.onBuy({
      walletId: w.id,
      token,
      price,
      marketCap,
      liquidity,
      txHash: fakeTxHash(),
      plannedHoldMs,
      drift,
      pathVolatility,
    });
  }
}

/** Factory: fabricate a fresh watchlist of believable profitable wallets. */
export function seedWallets(count: number): MonitoredWallet[] {
  const wallets: MonitoredWallet[] = [];
  for (let i = 0; i < count; i++) {
    // Skill centred on modestly profitable, a couple of stars, a couple of duds.
    const skill = randNormal(0.12, 0.1);
    wallets.push({
      id: uuid(),
      address: fakeSolAddress(),
      label: makeWalletLabel(i),
      skill: Math.max(-0.05, skill),
      activity: randRange(0.5, 2.2),
      volatility: randRange(0.18, 0.5),
    });
  }
  return wallets;
}
