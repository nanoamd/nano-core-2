# CLAUDE.md — Nano Core

Guidance for working in this repository.

## What this is

Nano Core is an **autonomous memecoin shadow copy-trading platform** (V1). It
simulates copy-trading of profitable on-chain wallets against a virtual £100
account. It is **shadow only** — no real blockchain calls, wallets, signatures
or money. Design priorities, in order: **reliability, speed, clean
architecture.** No AI, no market prediction, no trade optimisation in V1.

## Stack

- **Backend:** Node 22 + TypeScript, Express + `ws`, persistence via the
  built-in `node:sqlite` (no native modules by design).
- **Frontend:** React 18 + Vite + `lightweight-charts`, bespoke CSS design
  system (dark/glass). No CSS framework.
- Single root `package.json` (no workspaces). `shared/types.ts` is the data
  contract imported by both sides.

## Commands

```bash
npm install
npm run dev        # Vite (:5173, proxies to backend) + tsx-watch backend (:4000)
npm run serve      # production: build web+server, then start (serves web/dist)
npm run build      # build:web (vite) + build:server (tsc)
npm run typecheck  # tsc --noEmit for both server and web
```

The compiled server entry is `server/dist/server/src/index.js` (the `dist` tree
nests because `shared/` sits outside the server root). Both `npm run dev` and
`npm start` launch node from the repo root, so `process.cwd()` is the path
anchor — don't rely on `__dirname` for repo-root resolution.

## Architecture notes

- **Engine** (`server/src/engine/TradingEngine.ts`) is the core: consumes buy
  signals, opens/prices/closes virtual positions on a fixed tick, updates the
  account, wallet stats, equity curve and event feed, and persists everything.
  Every tick is wrapped so a single failure can't kill the engine.
- **Data source** is pluggable behind `WalletDataSource`. Shipping V1 uses
  `SimulatedDataSource` (self-contained, no network). To go live, implement the
  same interface — **do not** change the engine to add a real feed.
- **Exit timing is engine-owned** (`entryTime + plannedHoldMs`, checked each
  tick) rather than timer-based, so open positions survive a restart and their
  exits are recomputed correctly. Preserve this for recovery safety.
- **Auto-resume:** `engine_running` is persisted in the `meta` table. On boot
  the server resumes if it was running. `shutdown()` (graceful exit) preserves
  this flag; `stop()` (operator action) clears it.
- **Realtime:** the engine pushes typed `ServerMessage`s to `Broadcaster`,
  which fans out over `/ws`. The frontend store applies them incrementally and
  the equity chart updates imperatively to avoid per-tick React re-renders.

## Conventions

- Keep private simulation fields (`skill`/`activity`/`volatility` on wallets,
  `drift`/`plannedHoldMs` on trades) server-side; strip them in the
  `publicWallet`/`publicTrade` projections before sending to clients.
- Never delete trade history.
- Money is GBP; store amounts as numbers, format in `web/src/lib/format.ts`.
- Run `npm run typecheck` before committing.
