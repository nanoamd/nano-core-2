import type {
  Account,
  ActivityEvent,
  EngineConfig,
  EngineStatus,
  EquityPoint,
  EventLevel,
  Snapshot,
  Trade,
} from '../../../shared/types.js';
import type { Database } from '../db/database.js';
import {
  EquityRepo,
  EventRepo,
  TradeRepo,
  WalletRepo,
  type TradeRecord,
  type WalletRecord,
} from '../db/repositories.js';
import { MAX_EQUITY_POINTS, MAX_EVENTS } from '../config.js';
import type { Broadcaster } from '../realtime/Broadcaster.js';
import { StatsService } from '../services/StatsService.js';
import {
  SimulatedDataSource,
  seedWallets,
} from './datasource/SimulatedDataSource.js';
import type {
  BuySignal,
  DataSourceHandlers,
  MonitoredWallet,
  SellSignal,
  WalletDataSource,
} from './datasource/WalletDataSource.js';
import { fakeTxHash, randNormal, uuid } from './rng.js';

const EQUITY_SAMPLE_MS = 5_000;
const WALLET_SEED_COUNT = 8;
const MIN_TRADE_GBP = 0.5;

/** Wall-clock provider — override in tests. */
const now = () => Date.now();

/**
 * The autonomous shadow copy-trading engine.
 *
 * It consumes buy signals from a {@link WalletDataSource}, opens virtual
 * positions, evolves their prices on a fixed tick, closes them when the copied
 * wallet's planned hold elapses, and keeps the account, wallet stats, equity
 * curve and activity feed continuously up to date — persisting everything so it
 * can resume unattended after a restart.
 */
export class TradingEngine {
  private status: EngineStatus = 'stopped';
  private startedAt: number | null = null;

  private readonly wallets: WalletRepo;
  private readonly trades: TradeRepo;
  private readonly events: EventRepo;
  private readonly equity: EquityRepo;
  private readonly stats: StatsService;

  private walletMap = new Map<string, WalletRecord>();
  private openMap = new Map<string, TradeRecord>();

  private account: Account;

  private source: WalletDataSource;
  private tickTimer: NodeJS.Timeout | null = null;
  private transitionTimers: NodeJS.Timeout[] = [];
  private lastEquitySampleAt = 0;
  private eventPruneCounter = 0;

  constructor(
    private readonly db: Database,
    private readonly bus: Broadcaster,
    public readonly config: EngineConfig,
  ) {
    this.wallets = new WalletRepo(db);
    this.trades = new TradeRepo(db);
    this.events = new EventRepo(db);
    this.equity = new EquityRepo(db);
    this.stats = new StatsService(this.trades, this.equity);
    this.account = this.loadAccount();
    this.loadWallets();
    this.loadOpenTrades();
    this.source = new SimulatedDataSource(this.config);
  }

  // ---------------------------------------------------------------------------
  // Persistence / bootstrap
  // ---------------------------------------------------------------------------

  private loadAccount(): Account {
    const raw = this.db.getMeta('account');
    if (raw) {
      const parsed = JSON.parse(raw) as { startingCapitalGbp: number; balanceGbp: number };
      return {
        startingCapitalGbp: parsed.startingCapitalGbp,
        balanceGbp: parsed.balanceGbp,
        equityGbp: parsed.balanceGbp,
        updatedAt: now(),
      };
    }
    const fresh: Account = {
      startingCapitalGbp: this.config.startingCapitalGbp,
      balanceGbp: this.config.startingCapitalGbp,
      equityGbp: this.config.startingCapitalGbp,
      updatedAt: now(),
    };
    this.persistAccount(fresh);
    return fresh;
  }

  private persistAccount(a: Account = this.account): void {
    this.db.setMeta(
      'account',
      JSON.stringify({ startingCapitalGbp: a.startingCapitalGbp, balanceGbp: a.balanceGbp }),
    );
  }

  private loadWallets(): void {
    let existing = this.wallets.all();
    if (existing.length === 0) {
      const seeds = seedWallets(WALLET_SEED_COUNT);
      for (const s of seeds) {
        this.wallets.insert({
          ...s,
          status: 'idle',
          holding: false,
          roiPct: 0,
          winRate: 0,
          avgHoldTimeSec: 0,
          avgTradeSizeGbp: 0,
          tradesCompleted: 0,
          realisedPnlGbp: 0,
          lastTradeAt: null,
        });
      }
      existing = this.wallets.all();
    }
    this.walletMap = new Map(existing.map((w) => [w.id, w]));
  }

  private loadOpenTrades(): void {
    for (const t of this.trades.openTrades()) this.openMap.set(t.id, t);
  }

  /** Should the engine resume automatically on boot (it was running before)? */
  wasRunning(): boolean {
    return this.db.getMeta('engine_running') === 'true';
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  start(): void {
    if (this.status === 'running' || this.status === 'connecting' || this.status === 'scanning') {
      return;
    }
    this.db.setMeta('engine_running', 'true');
    this.startedAt = now();
    this.setStatus('connecting');
    this.log('info', 'engine', 'Connecting to wallet feed…');

    this.transitionTimers.push(
      setTimeout(() => {
        this.setStatus('scanning');
        this.log('info', 'engine', 'Scanning tracked wallets for activity…');
      }, 700),
    );
    this.transitionTimers.push(
      setTimeout(() => {
        this.beginRunning();
      }, 1500),
    );
  }

  private beginRunning(): void {
    this.setStatus('running');
    this.log('success', 'engine', 'Monitoring started — copying wallets in shadow mode');

    const monitored: MonitoredWallet[] = [...this.walletMap.values()].map((w) => ({
      id: w.id,
      address: w.address,
      label: w.label,
      skill: w.skill,
      activity: w.activity,
      volatility: w.volatility,
    }));

    this.source.start(monitored, this.handlers());
    this.startTick();
    this.recordEquityPoint(true);
  }

  stop(): void {
    this.db.setMeta('engine_running', 'false');
    this.clearTransitions();
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.source.stop();
    for (const w of this.walletMap.values()) {
      if (w.status !== 'disconnected') {
        w.status = 'idle';
        this.wallets.update(w);
      }
    }
    this.setStatus('stopped');
    this.persistAccount();
    this.log('warn', 'engine', 'Monitoring stopped by operator');
    this.broadcastStats();
  }

  /**
   * Stop timers/feed for a clean process exit WITHOUT clearing the
   * `engine_running` flag, so the next boot auto-resumes. Open positions are
   * persisted and their exits are recomputed from `entryTime + plannedHold` on
   * the next tick after restart.
   */
  shutdown(): void {
    this.clearTransitions();
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.source.stop();
    this.persistAccount();
  }

  private clearTransitions(): void {
    for (const t of this.transitionTimers) clearTimeout(t);
    this.transitionTimers = [];
  }

  private startTick(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      try {
        this.tick();
      } catch (err) {
        // Never let a single tick kill the engine — log and keep going.
        this.log('error', 'engine', `Tick error: ${(err as Error).message}`);
      }
    }, this.config.tickMs);
  }

  // ---------------------------------------------------------------------------
  // Data-source handlers
  // ---------------------------------------------------------------------------

  private handlers(): DataSourceHandlers {
    return {
      onBuy: (s) => this.onBuy(s),
      onSell: (s) => this.onSell(s),
      onWalletStatus: (id, status) => this.onWalletStatus(id, status),
      log: (level, type, message) => this.log(level, type, message),
    };
  }

  private onWalletStatus(id: string, status: 'active' | 'idle' | 'disconnected'): void {
    const w = this.walletMap.get(id);
    if (!w || w.status === status) return;
    // Don't flip a wallet to idle while it holds an open copied position.
    if (status === 'idle' && w.holding) return;
    w.status = status;
    this.wallets.update(w);
    this.bus.broadcast({ type: 'wallet', payload: this.publicWallet(w) });
  }

  private onBuy(sig: BuySignal): void {
    if (this.status !== 'running') return;
    const wallet = this.walletMap.get(sig.walletId);
    if (!wallet) return;

    // One shadow position per wallet at a time.
    if (wallet.holding) return;

    // Respect maximum concurrency.
    if (this.openMap.size >= this.config.maxConcurrentTrades) {
      this.log(
        'info',
        'skip',
        `${wallet.label} bought ${sig.token.symbol} — skipped (max ${this.config.maxConcurrentTrades} concurrent trades)`,
      );
      return;
    }

    // Position sizing: allocate a fraction of available capital (compounding).
    const size = this.config.compounding
      ? this.account.balanceGbp * this.config.perTradeAllocationPct
      : this.account.startingCapitalGbp * this.config.perTradeAllocationPct;
    const sizeGbp = Math.min(size, this.account.balanceGbp);

    if (sizeGbp < MIN_TRADE_GBP || this.account.balanceGbp < MIN_TRADE_GBP) {
      this.log('warn', 'skip', `${wallet.label} bought ${sig.token.symbol} — insufficient free capital to copy`);
      return;
    }

    const t = now();
    const quantity = sizeGbp / sig.price;
    const trade: TradeRecord = {
      id: uuid(),
      walletId: wallet.id,
      walletAddress: wallet.address,
      walletLabel: wallet.label,
      token: sig.token,
      status: 'open',
      sizeGbp,
      quantity,
      entryTime: t,
      exitTime: null,
      holdTimeSec: null,
      entryPrice: sig.price,
      currentPrice: sig.price,
      exitPrice: null,
      pnlGbp: 0,
      returnPct: 0,
      marketCap: sig.marketCap,
      liquidity: sig.liquidity,
      txHashOpen: sig.txHash,
      txHashClose: null,
      reasonOpen: `Copied ${wallet.label} buy`,
      reasonClose: null,
      drift: sig.drift,
      plannedHoldMs: sig.plannedHoldMs,
    };

    this.account.balanceGbp -= sizeGbp;
    this.account.updatedAt = t;
    this.persistAccount();

    wallet.holding = true;
    wallet.status = 'active';
    wallet.lastTradeAt = t;
    this.wallets.update(wallet);

    this.trades.insert(trade);
    this.openMap.set(trade.id, trade);

    this.log(
      'success',
      'trade:open',
      `Opened ${sig.token.symbol} @ ${this.fmtPrice(sig.price)} — £${sizeGbp.toFixed(2)} copying ${wallet.label}`,
      { tradeId: trade.id, walletId: wallet.id },
    );
    this.bus.broadcast({ type: 'trade:open', payload: this.publicTrade(trade) });
    this.bus.broadcast({ type: 'wallet', payload: this.publicWallet(wallet) });
    this.broadcastAccount();
    this.broadcastStats();
  }

  /** Explicit sell from a (future) real data source. */
  private onSell(sig: SellSignal): void {
    const wallet = this.walletMap.get(sig.walletId);
    if (!wallet) return;
    for (const trade of this.openMap.values()) {
      if (trade.walletId === sig.walletId) {
        this.closeTrade(trade, sig.reason || `Copied ${wallet.label} sell`, sig.txHash);
        return;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Tick — price evolution + scheduled exits
  // ---------------------------------------------------------------------------

  private tick(): void {
    const t = now();
    let dirty = false;

    for (const trade of [...this.openMap.values()]) {
      const wallet = this.walletMap.get(trade.walletId);
      const totalTicks = Math.max(1, Math.round(trade.plannedHoldMs / this.config.tickMs));
      const sigma = (wallet ? wallet.volatility : 0.3) / Math.sqrt(totalTicks);
      const shock = randNormal(0, sigma);
      const scale = Math.exp(trade.drift + shock);
      trade.currentPrice = Math.max(trade.entryPrice * 1e-6, trade.currentPrice * scale);
      trade.marketCap = Math.max(0, trade.marketCap * scale);
      trade.returnPct = (trade.currentPrice / trade.entryPrice - 1) * 100;
      trade.pnlGbp = trade.quantity * trade.currentPrice - trade.sizeGbp;

      if (t >= trade.entryTime + trade.plannedHoldMs) {
        this.closeTrade(trade, `Copied ${trade.walletLabel} sell`, fakeTxHash());
        dirty = true;
      } else {
        this.trades.update(trade);
        this.bus.broadcast({ type: 'trade:update', payload: this.publicTrade(trade) });
        dirty = true;
      }
    }

    // Recompute live equity and publish.
    const equity = this.computeEquity();
    if (Math.abs(equity - this.account.equityGbp) > 1e-9 || dirty) {
      this.account.equityGbp = equity;
      this.account.updatedAt = t;
      this.broadcastAccount();
    }

    if (t - this.lastEquitySampleAt >= EQUITY_SAMPLE_MS) {
      this.recordEquityPoint();
    }
  }

  private computeEquity(): number {
    let held = 0;
    for (const trade of this.openMap.values()) held += trade.quantity * trade.currentPrice;
    return this.account.balanceGbp + held;
  }

  private closeTrade(trade: TradeRecord, reason: string, txHash: string): void {
    const t = now();
    trade.status = 'closed';
    trade.exitTime = t;
    trade.exitPrice = trade.currentPrice;
    trade.holdTimeSec = Math.round((t - trade.entryTime) / 1000);
    trade.returnPct = (trade.currentPrice / trade.entryPrice - 1) * 100;
    trade.pnlGbp = trade.quantity * trade.currentPrice - trade.sizeGbp;
    trade.txHashClose = txHash;
    trade.reasonClose = reason;

    const proceeds = trade.quantity * trade.currentPrice;
    this.account.balanceGbp += proceeds;
    this.account.updatedAt = t;
    this.persistAccount();

    this.trades.update(trade);
    this.openMap.delete(trade.id);

    const wallet = this.walletMap.get(trade.walletId);
    if (wallet) {
      const n = wallet.tradesCompleted + 1;
      const win = trade.pnlGbp > 0 ? 1 : 0;
      wallet.roiPct = (wallet.roiPct * (n - 1) + trade.returnPct) / n;
      wallet.winRate = ((wallet.winRate / 100) * (n - 1) + win) / n * 100;
      wallet.avgHoldTimeSec = (wallet.avgHoldTimeSec * (n - 1) + trade.holdTimeSec!) / n;
      wallet.avgTradeSizeGbp = (wallet.avgTradeSizeGbp * (n - 1) + trade.sizeGbp) / n;
      wallet.tradesCompleted = n;
      wallet.realisedPnlGbp += trade.pnlGbp;
      wallet.holding = false;
      wallet.lastTradeAt = t;
      this.wallets.update(wallet);
      this.bus.broadcast({ type: 'wallet', payload: this.publicWallet(wallet) });
    }

    const profit = trade.pnlGbp >= 0;
    this.log(
      profit ? 'success' : 'error',
      'trade:close',
      `Closed ${trade.token.symbol} @ ${this.fmtPrice(trade.currentPrice)} — ${profit ? '+' : ''}£${trade.pnlGbp.toFixed(2)} (${trade.returnPct >= 0 ? '+' : ''}${trade.returnPct.toFixed(1)}%) after ${this.fmtDuration(trade.holdTimeSec!)}`,
      { tradeId: trade.id, walletId: trade.walletId },
    );

    this.bus.broadcast({ type: 'trade:close', payload: this.publicTrade(trade) });
    this.account.equityGbp = this.computeEquity();
    this.broadcastAccount();
    this.recordEquityPoint(true);
    this.broadcastStats();
  }

  private recordEquityPoint(force = false): void {
    const t = now();
    if (!force && t - this.lastEquitySampleAt < EQUITY_SAMPLE_MS) return;
    this.lastEquitySampleAt = t;
    this.account.equityGbp = this.computeEquity();
    const point: EquityPoint = {
      t,
      equity: this.account.equityGbp,
      balance: this.account.balanceGbp,
    };
    this.equity.insert(point);
    this.bus.broadcast({ type: 'equity', payload: point });
  }

  // ---------------------------------------------------------------------------
  // Events + broadcasting
  // ---------------------------------------------------------------------------

  private log(level: EventLevel, type: string, message: string, meta?: Record<string, unknown>): void {
    const ev: ActivityEvent = { id: uuid(), t: now(), level, type, message, meta };
    this.events.insert(ev);
    this.bus.broadcast({ type: 'event', payload: ev });
    if (++this.eventPruneCounter % 200 === 0) this.events.prune(MAX_EVENTS * 4);
  }

  private setStatus(status: EngineStatus): void {
    this.status = status;
    this.bus.broadcast({ type: 'status', payload: { status, startedAt: this.startedAt } });
  }

  private broadcastAccount(): void {
    this.bus.broadcast({ type: 'account', payload: { ...this.account } });
  }

  private broadcastStats(): void {
    this.bus.broadcast({ type: 'stats', payload: this.computeStats() });
  }

  private computeStats() {
    return this.stats.compute(this.account, [...this.walletMap.values()], now());
  }

  // ---------------------------------------------------------------------------
  // Public projections (strip private simulation fields)
  // ---------------------------------------------------------------------------

  private publicTrade(t: TradeRecord): Trade {
    const { drift, plannedHoldMs, ...pub } = t;
    void drift;
    void plannedHoldMs;
    return pub;
  }

  private publicWallet(w: WalletRecord) {
    const { skill, activity, volatility, ...pub } = w;
    void skill;
    void activity;
    void volatility;
    return pub;
  }

  snapshot(): Snapshot {
    return {
      status: this.status,
      startedAt: this.startedAt,
      config: this.config,
      account: { ...this.account, equityGbp: this.computeEquity() },
      stats: this.computeStats(),
      wallets: [...this.walletMap.values()].map((w) => this.publicWallet(w)),
      openTrades: [...this.openMap.values()].map((t) => this.publicTrade(t)),
      recentClosedTrades: this.trades.recentClosed(50).map((t) => this.publicTrade(t)),
      equityCurve: this.equity.recent(MAX_EQUITY_POINTS),
      events: this.events.recent(MAX_EVENTS),
      serverTime: now(),
    };
  }

  getStatus(): EngineStatus {
    return this.status;
  }

  tradeHistory(limit: number, offset: number): Trade[] {
    return this.trades.history(limit, offset).map((t) => this.publicTrade(t));
  }

  getWallets() {
    return [...this.walletMap.values()].map((w) => this.publicWallet(w));
  }

  // ---------------------------------------------------------------------------
  // Formatting helpers
  // ---------------------------------------------------------------------------

  private fmtPrice(p: number): string {
    if (p < 0.001) return `£${p.toExponential(2)}`;
    return `£${p.toFixed(6)}`;
  }

  private fmtDuration(sec: number): string {
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  }
}
