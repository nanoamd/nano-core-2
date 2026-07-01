import type { Account, Stats } from '../../../shared/types.js';
import type { EquityRepo, TradeRepo, WalletRecord } from '../db/repositories.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfTodayMs(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Computes the derived performance metrics shown across the dashboard. */
export class StatsService {
  constructor(
    private readonly trades: TradeRepo,
    private readonly equity: EquityRepo,
  ) {}

  private baselineEquity(sinceMs: number, fallback: number): number {
    const p = this.equity.earliestAfter(sinceMs);
    return p ? p.equity : fallback;
  }

  compute(account: Account, wallets: WalletRecord[], now: number): Stats {
    const agg = this.trades.closedAggregates();
    const openCount = this.trades.countByStatus('open');

    const start = account.startingCapitalGbp;
    const equity = account.equityGbp;

    const todayBase = this.baselineEquity(startOfTodayMs(now), start);
    const weekBase = this.baselineEquity(now - 7 * DAY_MS, start);
    const monthBase = this.baselineEquity(now - 30 * DAY_MS, start);

    const pct = (from: number, to: number) => (from > 0 ? ((to - from) / from) * 100 : 0);

    const activeWallets = wallets.filter((w) => w.status === 'active').length;

    return {
      balanceGbp: account.balanceGbp,
      equityGbp: account.equityGbp,
      startingCapitalGbp: start,

      todayReturnPct: pct(todayBase, equity),
      weekReturnPct: pct(weekBase, equity),
      monthReturnPct: pct(monthBase, equity),
      totalReturnPct: pct(start, equity),

      todayPnlGbp: equity - todayBase,

      openTrades: openCount,
      closedTrades: agg.count,

      winRate: agg.count > 0 ? (agg.wins / agg.count) * 100 : 0,
      avgWinPct: agg.avgWinPct,
      avgLossPct: agg.avgLossPct,
      largestWinGbp: agg.largestWinGbp,
      largestLoserGbp: agg.largestLoserGbp,

      trackedWallets: wallets.length,
      activeWallets,
    };
  }
}
