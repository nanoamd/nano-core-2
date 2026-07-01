import type { WebSocket } from 'ws';
import type { ServerMessage } from '../../../shared/types.js';

/**
 * Fan-out hub for realtime updates. The engine pushes typed messages here and
 * they are serialised once and broadcast to every connected dashboard client.
 */
export class Broadcaster {
  private clients = new Set<WebSocket>();

  add(ws: WebSocket): void {
    this.clients.add(ws);
  }

  remove(ws: WebSocket): void {
    this.clients.delete(ws);
  }

  get size(): number {
    return this.clients.size;
  }

  /** Send a message to a single client. */
  send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  /** Broadcast a message to every connected client. */
  broadcast(msg: ServerMessage): void {
    if (this.clients.size === 0) return;
    const data = JSON.stringify(msg);
    for (const ws of this.clients) {
      if (ws.readyState === ws.OPEN) {
        ws.send(data);
      }
    }
  }
}
