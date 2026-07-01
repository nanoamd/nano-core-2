import path from 'node:path';
import type { EngineConfig } from '../../shared/types.js';

/**
 * Absolute path to the repository root. Both `npm run dev` and `npm start`
 * launch node from the repo root, so cwd is the reliable anchor regardless of
 * whether we run from source (tsx) or the compiled `dist` tree.
 */
export const ROOT_DIR = process.env.NANO_ROOT_DIR
  ? path.resolve(process.env.NANO_ROOT_DIR)
  : process.cwd();

const dataDirEnv = process.env.NANO_DATA_DIR;
export const DATA_DIR = dataDirEnv
  ? path.resolve(dataDirEnv)
  : path.join(ROOT_DIR, 'data');
export const DB_PATH = path.join(DATA_DIR, 'nano-core.db');

/** Directory containing the built frontend (served in production). */
export const WEB_DIST_DIR = path.join(ROOT_DIR, 'web', 'dist');

export const PORT = Number(process.env.PORT ?? 4000);
export const HOST = process.env.HOST ?? '0.0.0.0';

function numEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  startingCapitalGbp: numEnv('NANO_STARTING_CAPITAL', 100),
  maxConcurrentTrades: numEnv('NANO_MAX_CONCURRENT', 5),
  perTradeAllocationPct: numEnv('NANO_ALLOCATION_PCT', 0.2),
  compounding: process.env.NANO_COMPOUNDING !== 'false',
  tickMs: numEnv('NANO_TICK_MS', 1000),
};

/** Whether the engine should auto-start when the server boots. */
export const AUTO_START = process.env.NANO_AUTO_START === 'true';

/** Maximum number of activity events retained in memory / returned to clients. */
export const MAX_EVENTS = 500;
/** Maximum number of equity-curve points retained for the live chart. */
export const MAX_EQUITY_POINTS = 5000;
