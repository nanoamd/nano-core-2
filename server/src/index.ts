import { createServer } from './api/server.js';
import { AUTO_START, DEFAULT_ENGINE_CONFIG, HOST, PORT } from './config.js';
import { Database } from './db/database.js';
import { TradingEngine } from './engine/TradingEngine.js';
import { Broadcaster } from './realtime/Broadcaster.js';

/**
 * Nano Core bootstrap.
 *
 * Wires the persistence layer, realtime bus, autonomous engine and HTTP/WS
 * server together, then keeps the process alive and self-healing so it can run
 * unattended overnight.
 */
function main(): void {
  const db = new Database();
  const bus = new Broadcaster();
  const engine = new TradingEngine(db, bus, DEFAULT_ENGINE_CONFIG);

  const server = createServer(engine, bus);

  server.listen(PORT, HOST, () => {
    console.log(`\n  ▲ Nano Core running`);
    console.log(`  ─ dashboard : http://localhost:${PORT}`);
    console.log(`  ─ api       : http://localhost:${PORT}/api`);
    console.log(`  ─ websocket : ws://localhost:${PORT}/ws`);
    console.log(`  ─ data      : SQLite (node:sqlite)\n`);

    // Autonomous resume: if the engine was running before the last shutdown,
    // or auto-start is requested, begin monitoring immediately.
    if (engine.wasRunning() || AUTO_START) {
      console.log('  Resuming autonomous monitoring…\n');
      engine.start();
    }
  });

  // ---- Resilience: never let a stray error take the platform down ----------
  process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]', err);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[unhandledRejection]', reason);
  });

  // ---- Graceful shutdown (preserve resume state) ---------------------------
  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    console.log(`\n  ${signal} received — shutting down gracefully…`);
    engine.shutdown();
    server.close(() => {
      db.close();
      process.exit(0);
    });
    // Force-exit safety net.
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
