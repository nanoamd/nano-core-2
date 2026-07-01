import { useSyncExternalStore } from 'react';
import type {
  Account,
  ActivityEvent,
  EngineConfig,
  EngineStatus,
  EquityPoint,
  ServerMessage,
  Snapshot,
  Stats,
  Trade,
  Wallet,
} from '../../../shared/types';

const MAX_EVENTS = 300;
const MAX_CLOSED = 200;
const MAX_EQUITY = 5000;

export interface NanoState {
  connected: boolean;
  status: EngineStatus;
  startedAt: number | null;
  config: EngineConfig | null;
  account: Account | null;
  stats: Stats | null;
  wallets: Wallet[];
  openTrades: Trade[];
  closedTrades: Trade[];
  equityCurve: EquityPoint[];
  events: ActivityEvent[];
  /** Monotonic counter bumped whenever a new equity point arrives. */
  equityRev: number;
}

const initialState: NanoState = {
  connected: false,
  status: 'stopped',
  startedAt: null,
  config: null,
  account: null,
  stats: null,
  wallets: [],
  openTrades: [],
  closedTrades: [],
  equityCurve: [],
  events: [],
  equityRev: 0,
};

/**
 * Central realtime store. Maintains a single WebSocket to the backend with
 * automatic reconnection, applies incremental server messages immutably, and
 * exposes the state to React via `useSyncExternalStore`.
 */
class NanoStore {
  private state: NanoState = initialState;
  private listeners = new Set<() => void>();
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnectDelay = 500;

  constructor() {
    if (typeof window !== 'undefined') this.connect();
  }

  // -- external store contract ----------------------------------------------
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = (): NanoState => this.state;

  private set(patch: Partial<NanoState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  // -- connection -----------------------------------------------------------
  private connect(): void {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${window.location.host}/ws`;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.reconnectDelay = 500;
      this.set({ connected: true });
    };
    this.ws.onclose = () => {
      this.set({ connected: false });
      this.scheduleReconnect();
    };
    this.ws.onerror = () => {
      this.ws?.close();
    };
    this.ws.onmessage = (ev) => {
      try {
        this.apply(JSON.parse(ev.data) as ServerMessage);
      } catch {
        /* ignore malformed frame */
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.7, 8000);
      this.connect();
    }, this.reconnectDelay);
  }

  private send(data: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  // -- actions --------------------------------------------------------------
  start(): void {
    this.send({ type: 'start' });
    // Optimistic + REST fallback in case the socket is momentarily down.
    fetch('/api/start', { method: 'POST' }).catch(() => undefined);
  }
  stop(): void {
    this.send({ type: 'stop' });
    fetch('/api/stop', { method: 'POST' }).catch(() => undefined);
  }

  // -- message application --------------------------------------------------
  private apply(msg: ServerMessage): void {
    switch (msg.type) {
      case 'snapshot':
        this.applySnapshot(msg.payload);
        break;
      case 'status':
        this.set({ status: msg.payload.status, startedAt: msg.payload.startedAt });
        break;
      case 'account':
        this.set({ account: msg.payload });
        break;
      case 'stats':
        this.set({ stats: msg.payload });
        break;
      case 'wallet':
        this.upsertWallet(msg.payload);
        break;
      case 'trade:open':
        this.set({ openTrades: [msg.payload, ...this.state.openTrades] });
        break;
      case 'trade:update':
        this.set({
          openTrades: this.state.openTrades.map((t) =>
            t.id === msg.payload.id ? msg.payload : t,
          ),
        });
        break;
      case 'trade:close':
        this.set({
          openTrades: this.state.openTrades.filter((t) => t.id !== msg.payload.id),
          closedTrades: [msg.payload, ...this.state.closedTrades].slice(0, MAX_CLOSED),
        });
        break;
      case 'equity':
        this.set({
          equityCurve: [...this.state.equityCurve, msg.payload].slice(-MAX_EQUITY),
          equityRev: this.state.equityRev + 1,
        });
        break;
      case 'event':
        this.set({ events: [msg.payload, ...this.state.events].slice(0, MAX_EVENTS) });
        break;
    }
  }

  private applySnapshot(s: Snapshot): void {
    this.set({
      status: s.status,
      startedAt: s.startedAt,
      config: s.config,
      account: s.account,
      stats: s.stats,
      wallets: s.wallets,
      openTrades: s.openTrades,
      closedTrades: s.recentClosedTrades,
      equityCurve: s.equityCurve,
      events: [...s.events].reverse(),
      equityRev: this.state.equityRev + 1,
    });
  }

  private upsertWallet(w: Wallet): void {
    const idx = this.state.wallets.findIndex((x) => x.id === w.id);
    const wallets =
      idx === -1
        ? [...this.state.wallets, w]
        : this.state.wallets.map((x) => (x.id === w.id ? w : x));
    this.set({ wallets });
  }
}

export const store = new NanoStore();

/** Subscribe to a slice of store state with a custom equality check. */
export function useStore<T>(selector: (s: NanoState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  );
}
