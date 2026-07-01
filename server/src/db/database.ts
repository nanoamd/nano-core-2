import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR, DB_PATH } from '../config.js';

/**
 * Thin wrapper around Node's built-in SQLite (`node:sqlite`). We use the
 * built-in engine deliberately: it requires no native compilation, so the
 * platform is robust to install/build issues — a core requirement for an app
 * meant to run unattended overnight.
 */
export class Database {
  readonly db: DatabaseSync;

  constructor(dbPath: string = DB_PATH) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this.db = new DatabaseSync(dbPath);
    // Durability + concurrency friendly defaults.
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wallets (
        id               TEXT PRIMARY KEY,
        address          TEXT NOT NULL,
        label            TEXT NOT NULL,
        status           TEXT NOT NULL,
        holding          INTEGER NOT NULL DEFAULT 0,
        roi_pct          REAL NOT NULL DEFAULT 0,
        win_rate         REAL NOT NULL DEFAULT 0,
        avg_hold_sec     REAL NOT NULL DEFAULT 0,
        avg_trade_size   REAL NOT NULL DEFAULT 0,
        trades_completed INTEGER NOT NULL DEFAULT 0,
        realised_pnl     REAL NOT NULL DEFAULT 0,
        last_trade_at    INTEGER,
        -- private simulation parameters (skill/behaviour), not exposed to UI
        skill            REAL NOT NULL DEFAULT 0,
        activity         REAL NOT NULL DEFAULT 0,
        volatility       REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS trades (
        id             TEXT PRIMARY KEY,
        wallet_id      TEXT NOT NULL,
        wallet_address TEXT NOT NULL,
        wallet_label   TEXT NOT NULL,
        token_address  TEXT NOT NULL,
        token_symbol   TEXT NOT NULL,
        token_name     TEXT NOT NULL,
        status         TEXT NOT NULL,
        size_gbp       REAL NOT NULL,
        quantity       REAL NOT NULL,
        entry_time     INTEGER NOT NULL,
        exit_time      INTEGER,
        hold_time_sec  INTEGER,
        entry_price    REAL NOT NULL,
        current_price  REAL NOT NULL,
        exit_price     REAL,
        pnl_gbp        REAL NOT NULL DEFAULT 0,
        return_pct     REAL NOT NULL DEFAULT 0,
        market_cap     REAL NOT NULL DEFAULT 0,
        liquidity      REAL NOT NULL DEFAULT 0,
        tx_hash_open   TEXT NOT NULL,
        tx_hash_close  TEXT,
        reason_open    TEXT NOT NULL,
        reason_close   TEXT,
        -- private simulation state
        drift          REAL NOT NULL DEFAULT 0,
        planned_hold   INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
      CREATE INDEX IF NOT EXISTS idx_trades_exit ON trades(exit_time);
      CREATE INDEX IF NOT EXISTS idx_trades_wallet ON trades(wallet_id);

      CREATE TABLE IF NOT EXISTS events (
        id      TEXT PRIMARY KEY,
        t       INTEGER NOT NULL,
        level   TEXT NOT NULL,
        type    TEXT NOT NULL,
        message TEXT NOT NULL,
        meta    TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_events_t ON events(t);

      CREATE TABLE IF NOT EXISTS equity_points (
        t       INTEGER PRIMARY KEY,
        equity  REAL NOT NULL,
        balance REAL NOT NULL
      );
    `);
  }

  getMeta(key: string): string | null {
    const row = this.db
      .prepare('SELECT value FROM meta WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  setMeta(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO meta (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, value);
  }

  close(): void {
    try {
      this.db.close();
    } catch {
      /* ignore */
    }
  }
}
