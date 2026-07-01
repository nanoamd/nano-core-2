import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage } from '../../../shared/types.js';
import { WEB_DIST_DIR } from '../config.js';
import type { TradingEngine } from '../engine/TradingEngine.js';
import type { Broadcaster } from '../realtime/Broadcaster.js';

export function createServer(engine: TradingEngine, bus: Broadcaster): http.Server {
  const app = express();
  app.use(express.json());

  // ---- REST API -------------------------------------------------------------
  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({ ok: true, status: engine.getStatus(), time: Date.now() });
  });

  api.get('/snapshot', (_req, res) => {
    res.json(engine.snapshot());
  });

  api.post('/start', (_req, res) => {
    engine.start();
    res.json({ ok: true, status: engine.getStatus() });
  });

  api.post('/stop', (_req, res) => {
    engine.stop();
    res.json({ ok: true, status: engine.getStatus() });
  });

  api.get('/wallets', (_req, res) => {
    res.json(engine.getWallets());
  });

  api.get('/trades', (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 100) || 100, 500);
    const offset = Math.max(Number(req.query.offset ?? 0) || 0, 0);
    res.json(engine.tradeHistory(limit, offset));
  });

  app.use('/api', api);

  // ---- Static frontend (production) ----------------------------------------
  if (fs.existsSync(WEB_DIST_DIR)) {
    app.use(express.static(WEB_DIST_DIR));
    // SPA fallback for any non-API route.
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(WEB_DIST_DIR, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res
        .status(200)
        .send(
          '<h1>Nano Core API</h1><p>Frontend build not found. Run <code>npm run build:web</code>, or use <code>npm run dev</code> for the Vite dev server.</p>',
        );
    });
  }

  const server = http.createServer(app);

  // ---- WebSocket ------------------------------------------------------------
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    bus.add(ws);
    bus.send(ws, { type: 'snapshot', payload: engine.snapshot() });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      switch (msg.type) {
        case 'start':
          engine.start();
          break;
        case 'stop':
          engine.stop();
          break;
        case 'snapshot':
          bus.send(ws, { type: 'snapshot', payload: engine.snapshot() });
          break;
      }
    });

    ws.on('close', () => bus.remove(ws));
    ws.on('error', () => bus.remove(ws));
  });

  // Heartbeat to drop dead sockets.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.readyState === ws.OPEN) ws.ping();
    }
  }, 30_000);
  server.on('close', () => clearInterval(heartbeat));

  return server;
}
