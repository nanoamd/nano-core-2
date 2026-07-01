import type {
  ActivityEvent,
  EquityPoint,
  Trade,
  Wallet,
} from '../../../shared/types.js';
import type { Database } from './database.js';

/** Wallet plus private simulation parameters kept server-side only. */
export interface WalletRecord extends Wallet {
  skill: number; // drift bias applied to this wallet's trades (higher = more profitable)
  activity: number; // relative buy frequency (higher = trades more often)
  volatility: number; // per-trade price volatility multiplier
}

/** Trade plus private simulation state kept server-side only. */
export interface TradeRecord extends Trade {
  drift: number; // per-tick log drift for this position's price path
  plannedHoldMs: number; // intended duration before the copied wallet sells
}

/* eslint-disable @typescript-eslint/no-explicit-any */

function rowToWallet(r: any): WalletRecord {
  return {
    id: r.id,
    address: r.address,
    label: r.label,
    status: r.status,
    holding: !!r.holding,
    roiPct: r.roi_pct,
    winRate: r.win_rate,
    avgHoldTimeSec: r.avg_hold_sec,
    avgTradeSizeGbp: r.avg_trade_size,
    tradesCompleted: r.trades_completed,
    realisedPnlGbp: r.realised_pnl,
    lastTradeAt: r.last_trade_at ?? null,
    skill: r.skill,
    activity: r.activity,
    volatility: r.volatility,
  };
}

function rowToTrade(r: any): TradeRecord {
  return {
    id: r.id,
    walletId: r.wallet_id,
    walletAddress: r.wallet_address,
    walletLabel: r.wallet_label,
    token: { address: r.token_address, symbol: r.token_symbol, name: r.token_name },
    status: r.status,
    sizeGbp: r.size_gbp,
    quantity: r.quantity,
    entryTime: r.entry_time,
    exitTime: r.exit_time ?? null,
    holdTimeSec: r.hold_time_sec ?? null,
    entryPrice: r.entry_price,
    currentPrice: r.current_price,
    exitPrice: r.exit_price ?? null,
    pnlGbp: r.pnl_gbp,
    returnPct: r.return_pct,
    marketCap: r.market_cap,
    liquidity: r.liquidity,
    txHashOpen: r.tx_hash_open,
    txHashClose: r.tx_hash_close ?? null,
    reasonOpen: r.reason_open,
    reasonClose: r.reason_close ?? null,
    drift: r.drift,
    plannedHoldMs: r.planned_hold,
  };
}

export class WalletRepo {
  constructor(private readonly d: Database) {}

  count(): number {
    return (this.d.db.prepare('SELECT COUNT(*) AS c FROM wallets').get() as any).c;
  }

  all(): WalletRecord[] {
    return (this.d.db.prepare('SELECT * FROM wallets ORDER BY label').all() as any[]).map(
      rowToWallet,
    );
  }

  get(id: string): WalletRecord | null {
    const r = this.d.db.prepare('SELECT * FROM wallets WHERE id = ?').get(id);
    return r ? rowToWallet(r) : null;
  }

  insert(w: WalletRecord): void {
    this.d.db
      .prepare(
        `INSERT INTO wallets
          (id, address, label, status, holding, roi_pct, win_rate, avg_hold_sec,
           avg_trade_size, trades_completed, realised_pnl, last_trade_at,
           skill, activity, volatility)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        w.id, w.address, w.label, w.status, w.holding ? 1 : 0, w.roiPct, w.winRate,
        w.avgHoldTimeSec, w.avgTradeSizeGbp, w.tradesCompleted, w.realisedPnlGbp,
        w.lastTradeAt, w.skill, w.activity, w.volatility,
      );
  }

  update(w: WalletRecord): void {
    this.d.db
      .prepare(
        `UPDATE wallets SET
          status=?, holding=?, roi_pct=?, win_rate=?, avg_hold_sec=?,
          avg_trade_size=?, trades_completed=?, realised_pnl=?, last_trade_at=?
         WHERE id=?`,
      )
      .run(
        w.status, w.holding ? 1 : 0, w.roiPct, w.winRate, w.avgHoldTimeSec,
        w.avgTradeSizeGbp, w.tradesCompleted, w.realisedPnlGbp, w.lastTradeAt, w.id,
      );
  }
}

export class TradeRepo {
  constructor(private readonly d: Database) {}

  insert(t: TradeRecord): void {
    this.d.db
      .prepare(
        `INSERT INTO trades
          (id, wallet_id, wallet_address, wallet_label, token_address, token_symbol,
           token_name, status, size_gbp, quantity, entry_time, exit_time, hold_time_sec,
           entry_price, current_price, exit_price, pnl_gbp, return_pct, market_cap,
           liquidity, tx_hash_open, tx_hash_close, reason_open, reason_close, drift, planned_hold)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        t.id, t.walletId, t.walletAddress, t.walletLabel, t.token.address, t.token.symbol,
        t.token.name, t.status, t.sizeGbp, t.quantity, t.entryTime, t.exitTime, t.holdTimeSec,
        t.entryPrice, t.currentPrice, t.exitPrice, t.pnlGbp, t.returnPct, t.marketCap,
        t.liquidity, t.txHashOpen, t.txHashClose, t.reasonOpen, t.reasonClose, t.drift,
        t.plannedHoldMs,
      );
  }

  update(t: TradeRecord): void {
    this.d.db
      .prepare(
        `UPDATE trades SET
          status=?, exit_time=?, hold_time_sec=?, current_price=?, exit_price=?,
          pnl_gbp=?, return_pct=?, market_cap=?, liquidity=?, tx_hash_close=?, reason_close=?
         WHERE id=?`,
      )
      .run(
        t.status, t.exitTime, t.holdTimeSec, t.currentPrice, t.exitPrice, t.pnlGbp,
        t.returnPct, t.marketCap, t.liquidity, t.txHashClose, t.reasonClose, t.id,
      );
  }

  openTrades(): TradeRecord[] {
    return (
      this.d.db.prepare("SELECT * FROM trades WHERE status='open' ORDER BY entry_time").all() as any[]
    ).map(rowToTrade);
  }

  recentClosed(limit: number): TradeRecord[] {
    return (
      this.d.db
        .prepare("SELECT * FROM trades WHERE status='closed' ORDER BY exit_time DESC LIMIT ?")
        .all(limit) as any[]
    ).map(rowToTrade);
  }

  allClosed(): TradeRecord[] {
    return (
      this.d.db.prepare("SELECT * FROM trades WHERE status='closed' ORDER BY exit_time DESC").all() as any[]
    ).map(rowToTrade);
  }

  countByStatus(status: 'open' | 'closed'): number {
    return (
      this.d.db.prepare('SELECT COUNT(*) AS c FROM trades WHERE status=?').get(status) as any
    ).c;
  }

  /** Aggregate performance over all closed trades (computed in SQL). */
  closedAggregates(): {
    count: number;
    wins: number;
    avgWinPct: number;
    avgLossPct: number;
    largestWinGbp: number;
    largestLoserGbp: number;
  } {
    const base = this.d.db
      .prepare(
        `SELECT
           COUNT(*) AS count,
           SUM(CASE WHEN pnl_gbp > 0 THEN 1 ELSE 0 END) AS wins,
           COALESCE(MAX(pnl_gbp), 0) AS largest_win,
           COALESCE(MIN(pnl_gbp), 0) AS largest_loss
         FROM trades WHERE status='closed'`,
      )
      .get() as any;
    const avgWin = this.d.db
      .prepare("SELECT COALESCE(AVG(return_pct),0) AS a FROM trades WHERE status='closed' AND pnl_gbp > 0")
      .get() as any;
    const avgLoss = this.d.db
      .prepare("SELECT COALESCE(AVG(return_pct),0) AS a FROM trades WHERE status='closed' AND pnl_gbp <= 0")
      .get() as any;
    return {
      count: base.count ?? 0,
      wins: base.wins ?? 0,
      avgWinPct: avgWin.a ?? 0,
      avgLossPct: avgLoss.a ?? 0,
      largestWinGbp: Math.max(0, base.largest_win ?? 0),
      largestLoserGbp: Math.min(0, base.largest_loss ?? 0),
    };
  }

  /** Paged closed-trade history for the trade-history page. */
  history(limit: number, offset: number): TradeRecord[] {
    return (
      this.d.db
        .prepare("SELECT * FROM trades WHERE status='closed' ORDER BY exit_time DESC LIMIT ? OFFSET ?")
        .all(limit, offset) as any[]
    ).map(rowToTrade);
  }
}

export class EventRepo {
  constructor(private readonly d: Database) {}

  insert(e: ActivityEvent): void {
    this.d.db
      .prepare('INSERT INTO events (id, t, level, type, message, meta) VALUES (?,?,?,?,?,?)')
      .run(e.id, e.t, e.level, e.type, e.message, e.meta ? JSON.stringify(e.meta) : null);
  }

  recent(limit: number): ActivityEvent[] {
    return (
      this.d.db.prepare('SELECT * FROM events ORDER BY t DESC LIMIT ?').all(limit) as any[]
    )
      .map((r) => ({
        id: r.id,
        t: r.t,
        level: r.level,
        type: r.type,
        message: r.message,
        meta: r.meta ? JSON.parse(r.meta) : undefined,
      }))
      .reverse();
  }

  prune(keep: number): void {
    this.d.db
      .prepare(
        `DELETE FROM events WHERE id NOT IN (
           SELECT id FROM events ORDER BY t DESC LIMIT ?
         )`,
      )
      .run(keep);
  }
}

export class EquityRepo {
  constructor(private readonly d: Database) {}

  insert(p: EquityPoint): void {
    this.d.db
      .prepare(
        `INSERT INTO equity_points (t, equity, balance) VALUES (?,?,?)
         ON CONFLICT(t) DO UPDATE SET equity=excluded.equity, balance=excluded.balance`,
      )
      .run(p.t, p.equity, p.balance);
  }

  recent(limit: number): EquityPoint[] {
    return (
      this.d.db.prepare('SELECT * FROM equity_points ORDER BY t DESC LIMIT ?').all(limit) as any[]
    )
      .map((r) => ({ t: r.t, equity: r.equity, balance: r.balance }))
      .reverse();
  }

  earliestAfter(t: number): EquityPoint | null {
    const r = this.d.db
      .prepare('SELECT * FROM equity_points WHERE t >= ? ORDER BY t ASC LIMIT 1')
      .get(t) as any;
    return r ? { t: r.t, equity: r.equity, balance: r.balance } : null;
  }
}
