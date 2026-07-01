# ▲ Nano Core

**Autonomous memecoin shadow copy-trading platform.**

Nano Core monitors profitable on-chain wallets and **simulates** copy trades
automatically. It is a _shadow_ trading platform: no blockchain transactions,
no wallet connections, no signatures, no real money. Every detected wallet buy
opens a virtual position; when the wallet exits, the position exits and Nano
Core calculates exactly how much a virtual **£100** account would have made or
lost.

Open it. Press **START**. Everything else happens automatically — and keeps
running overnight.

---

## Quick start

```bash
npm install
npm run serve      # builds the frontend + backend, then starts the server
```

Then open **http://localhost:4000** and press **START**.

That's it. Nano Core will connect, begin monitoring wallets, open and close
shadow trades, update the equity curve, and log everything — with no further
interaction.

### Leave it running overnight

The engine persists all state to SQLite and **auto-resumes** after any restart.
To have it begin monitoring the instant the process boots (e.g. under a process
manager), set:

```bash
NANO_AUTO_START=true npm run serve
```

If you press START once, the running state is remembered — restart the process
and it picks up right where it left off, open positions included.

### Development

```bash
npm run dev        # Vite dev server (:5173) + hot-reloading backend (:4000)
```

Open **http://localhost:5173** — API and WebSocket traffic is proxied to the
backend automatically.

---

## What it does

- **One-button start.** A single START button connects, scans and begins
  copying wallets in shadow mode.
- **Live dashboard.** Balance, equity, today/week/month returns, win rate,
  average win/loss, largest winner/loser, open/closed trades, tracked wallets,
  a live equity curve and a real-time activity feed — all updating over a
  WebSocket with no page refreshes.
- **Shadow trades.** `Wallet buys → Nano Core buys. Wallet sells → Nano Core
  sells.` Nothing more. No AI, no prediction, no optimisation. Simple and
  reliable, exactly as specified for V1.
- **Compounding £100 account.** Positions are sized as a configurable fraction
  of available capital, up to a configurable maximum number of concurrent
  trades.
- **Full history.** Every trade records wallet, token, entry/exit time, hold
  time, entry/exit price, return %, P&L, market cap, liquidity, transaction
  hashes and open/close reasons. History is never deleted.
- **Wallet analytics.** Every tracked wallet shows ROI, win rate, average hold
  time, average trade size, trades completed, live status and last trade —
  sortable, searchable and filterable.
- **Autonomous & self-healing.** Auto-reconnecting WebSocket, engine ticks
  wrapped against failure, graceful shutdown that preserves resume state, and
  automatic resume on boot.

---

## Architecture

```
shared/
  types.ts                 # single source of truth for the data contract
server/
  src/
    index.ts               # bootstrap + supervisor + graceful shutdown
    config.ts              # env-driven configuration
    db/
      database.ts          # node:sqlite connection + schema (no native deps)
      repositories.ts      # typed CRUD for wallets / trades / events / equity
    engine/
      TradingEngine.ts     # the autonomous shadow-trading core
      rng.ts, names.ts     # simulation helpers
      datasource/
        WalletDataSource.ts    # ← extension point for a real on-chain feed
        SimulatedDataSource.ts # self-contained, zero-dependency simulation
    services/
      StatsService.ts      # derived performance metrics
    realtime/
      Broadcaster.ts       # WebSocket fan-out hub
    api/
      server.ts            # Express REST + WebSocket + static hosting
web/
  src/
    store/store.ts         # realtime store (auto-reconnecting WS client)
    components/, pages/     # dashboard, trades, wallets, activity
    styles.css             # bespoke dark/glass design system
```

### Why a simulated data source?

The tonight's-milestone goal is a **stable, autonomous** app that runs
overnight with zero external dependencies. `SimulatedDataSource` fabricates
believable profitable-wallet activity with no RPC endpoint, API key or network
access required. It is intentionally isolated behind the
[`WalletDataSource`](server/src/engine/datasource/WalletDataSource.ts)
interface: a future live provider (Solana RPC / Geyser / a wallet-tracking API)
can implement the same interface and drop in without touching the engine.

### Persistence

State lives in SQLite via Node's **built-in** `node:sqlite` — no native
compilation, so there's nothing to break on install. The database is written to
`./data/nano-core.db` (override with `NANO_DATA_DIR`).

---

## Configuration

All configuration is optional; see [`.env.example`](.env.example). Key knobs:

| Variable                | Default | Meaning                                        |
| ----------------------- | ------- | ---------------------------------------------- |
| `PORT`                  | `4000`  | HTTP/WebSocket port                            |
| `NANO_STARTING_CAPITAL` | `100`   | Virtual starting capital (GBP)                 |
| `NANO_MAX_CONCURRENT`   | `5`     | Maximum concurrent open shadow trades          |
| `NANO_ALLOCATION_PCT`   | `0.2`   | Fraction of available balance per new trade    |
| `NANO_COMPOUNDING`      | `true`  | Reuse grown balance for position sizing        |
| `NANO_AUTO_START`       | `false` | Begin monitoring automatically on boot         |

---

## Future-ready (deliberately not built in V1)

Clean extension points are left for: live trading, wallet discovery, strategy
testing, AI, risk management, portfolio optimisation and deeper analytics — but
none of these are implemented today, by design. V1 is about reliability, speed
and clean architecture.

---

## HTTP API

| Method | Path             | Description                          |
| ------ | ---------------- | ------------------------------------ |
| `GET`  | `/api/health`    | Liveness + engine status             |
| `GET`  | `/api/snapshot`  | Full state snapshot                  |
| `POST` | `/api/start`     | Start monitoring                     |
| `POST` | `/api/stop`      | Stop monitoring                      |
| `GET`  | `/api/wallets`   | Tracked wallets                      |
| `GET`  | `/api/trades`    | Closed-trade history (`limit`/`offset`) |

Realtime updates stream over `ws://<host>/ws`.
