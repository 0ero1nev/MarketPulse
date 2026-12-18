import {
  heartbeatIntervalMs,
  maxSubscriptionSymbols,
  protocolVersion,
  serverMessageSchema,
  staleConnectionMs,
  type ClientMessage,
  type ServerMessage,
} from "@marketpulse/shared";
import { useMarketStore } from "../../stores/market-store";

import { simulateLoading } from "../loading-simulation";
import { resolveApiOrigin, resolveSocketUrl } from "../market-endpoints";

type Socket = Pick<
  WebSocket,
  "addEventListener" | "removeEventListener" | "send" | "close"
>;
type Store = Pick<typeof useMarketStore, "getState">;
type Timer = ReturnType<typeof setTimeout>;

interface Connection {
  socket: Socket;
  streamId?: string;
  open: boolean;
  healthy: boolean;
  rejected: boolean;
  sent: Set<string>;
  confirmed: Set<string>;
  pendingPings: Set<string>;
  deadline?: Timer;
  heartbeat?: ReturnType<typeof setInterval>;
  detach(): void;
}

function socketUrl() {
  const apiOrigin = resolveApiOrigin(
    import.meta.env.VITE_API_URL,
    window.location.protocol === "https:",
  );
  return resolveSocketUrl(
    import.meta.env.VITE_WS_URL,
    apiOrigin,
    window.location.href,
  );
}

function decode(data: unknown): ServerMessage | undefined {
  if (typeof data !== "string") return;
  try {
    const result = serverMessageSchema.safeParse(JSON.parse(data));
    if (result.success) return result.data;
  } catch {
    // Leave connection state unchanged for malformed JSON.
  }
}

export function reconnectDelay(attempt: number, random: number) {
  const ceiling = Math.min(30_000, 500 * 2 ** Math.min(attempt, 6));
  return Math.floor(ceiling * (0.5 + random * 0.5));
}

export class MarketSocket {
  private readonly interest = new Map<string, number>();
  private connection: Connection | undefined;
  private pendingDial: AbortController | undefined;
  private retry: Timer | undefined;
  private running = false;
  private attempts = 0;
  private nonce = 0;
  private syncQueued = false;

  constructor(
    private readonly store: Store = useMarketStore,
    private readonly createSocket: () => Socket = () =>
      new WebSocket(socketUrl()),
    private readonly random: () => number = Math.random,
  ) {}

  start() {
    if (this.running) return;
    this.running = true;
    this.store.getState().setStatus("connecting");
    // StrictMode can dispose and restart the same instance before the first dial.
    queueMicrotask(() => this.connect());
  }

  stop(status: "idle" | "paused" = "idle") {
    this.running = false;
    this.attempts = 0;
    this.pendingDial?.abort();
    this.pendingDial = undefined;
    this.cancelRetry();
    if (this.connection) this.disconnect(this.connection);
    this.store.getState().setStatus(status);
  }

  retryNow() {
    if (this.retry === undefined) return;
    this.cancelRetry();
    this.connect();
  }

  retain(symbols: readonly string[]) {
    const unique = new Set(symbols);
    for (const symbol of unique)
      this.interest.set(symbol, (this.interest.get(symbol) ?? 0) + 1);
    this.queueSync();
    return () => {
      for (const symbol of unique) {
        const count = this.interest.get(symbol) ?? 0;
        if (count <= 1) this.interest.delete(symbol);
        else this.interest.set(symbol, count - 1);
      }
      unique.clear();
      this.queueSync();
    };
  }

  private connect() {
    if (
      !this.running ||
      this.connection ||
      this.pendingDial ||
      this.retry !== undefined
    )
      return;
    const controller = new AbortController();
    const latency = simulateLoading("socket", controller.signal);
    if (!latency) {
      this.dial();
      return;
    }
    this.pendingDial = controller;
    void latency.then(
      () => {
        if (this.pendingDial !== controller) return;
        this.pendingDial = undefined;
        this.dial();
      },
      () => {
        // Stopping the socket cancels the pending simulated dial.
      },
    );
  }

  private dial() {
    let socket: Socket;
    try {
      socket = this.createSocket();
    } catch {
      this.scheduleRetry();
      return;
    }
    const connection: Connection = {
      socket,
      open: false,
      healthy: false,
      rejected: false,
      sent: new Set(),
      confirmed: new Set(),
      pendingPings: new Set(),
      detach: () => {
        socket.removeEventListener("open", open);
        socket.removeEventListener("message", message);
        socket.removeEventListener("close", ended);
        socket.removeEventListener("error", ended);
      },
    };
    const open = () => {
      if (this.connection !== connection) return;
      connection.open = true;
      this.resetDeadline(connection);
      this.sync(connection);
      if (this.connection !== connection) return;
      connection.heartbeat = setInterval(
        () => this.ping(connection),
        heartbeatIntervalMs,
      );
      this.ping(connection);
    };
    const message = (event: Event) => {
      if (
        this.connection !== connection ||
        !connection.open ||
        !(event instanceof MessageEvent)
      )
        return;
      const frame = decode(event.data);
      if (frame) this.onFrame(connection, frame);
    };
    const ended = () => this.reconnect(connection);

    this.connection = connection;
    socket.addEventListener("open", open);
    socket.addEventListener("message", message);
    socket.addEventListener("close", ended);
    socket.addEventListener("error", ended);
    this.resetDeadline(connection);
  }

  private onFrame(connection: Connection, frame: ServerMessage) {
    if (frame.type === "pong") {
      if (!connection.pendingPings.has(frame.nonce)) return;
      for (const nonce of connection.pendingPings) {
        connection.pendingPings.delete(nonce);
        if (nonce === frame.nonce) break;
      }
      this.attempts = 0;
      connection.healthy = true;
      this.resetDeadline(connection);
      this.updateStatus(connection);
      return;
    }

    if (frame.type === "error") {
      if (frame.code === "UNAVAILABLE") this.reconnect(connection);
      else {
        connection.rejected = true;
        this.updateStatus(connection);
      }
      return;
    }

    if (connection.streamId && connection.streamId !== frame.streamId) return;
    const quotes = frame.quotes.filter(
      ({ symbol }) =>
        this.interest.has(symbol) &&
        (frame.type === "snapshot"
          ? connection.sent.has(symbol)
          : connection.confirmed.has(symbol)),
    );
    if (!quotes.length) return;

    if (frame.type === "snapshot") {
      connection.streamId = frame.streamId;
      for (const { symbol } of quotes) connection.confirmed.add(symbol);
    }
    if (connection.streamId)
      this.store.getState().receive(frame.type, frame.streamId, quotes);
    if (frame.type === "snapshot") this.updateStatus(connection);
  }

  private updateStatus(connection: Connection) {
    if (this.connection !== connection) return;
    if (connection.rejected) this.store.getState().setStatus("unavailable");
    else if (
      connection.healthy &&
      [...connection.sent].every((symbol) => connection.confirmed.has(symbol))
    ) {
      this.store.getState().setStatus("live");
    }
  }

  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      if (this.connection?.open) this.sync(this.connection);
    });
  }

  private sync(connection: Connection) {
    const desired = new Set(
      [...this.interest.keys()].slice(0, maxSubscriptionSymbols),
    );
    const removed = [...connection.sent].filter(
      (symbol) => !desired.has(symbol),
    );
    const added = [...desired].filter((symbol) => !connection.sent.has(symbol));
    if (
      removed.length &&
      !this.send(connection, {
        v: protocolVersion,
        type: "unsubscribe",
        symbols: removed,
      })
    )
      return;
    for (const symbol of removed) {
      connection.sent.delete(symbol);
      connection.confirmed.delete(symbol);
    }
    if (
      added.length &&
      !this.send(connection, {
        v: protocolVersion,
        type: "subscribe",
        symbols: added,
      })
    )
      return;
    for (const symbol of added) connection.sent.add(symbol);
    if (added.length || removed.length) connection.rejected = false;
    this.updateStatus(connection);
  }

  private send(connection: Connection, message: ClientMessage): boolean {
    try {
      connection.socket.send(JSON.stringify(message));
      return true;
    } catch {
      this.reconnect(connection);
      return false;
    }
  }

  private ping(connection: Connection) {
    if (this.connection !== connection) return;
    const nonce = String(++this.nonce);
    connection.pendingPings.add(nonce);
    this.send(connection, { v: protocolVersion, type: "ping", nonce });
  }

  private resetDeadline(connection: Connection) {
    clearTimeout(connection.deadline);
    connection.deadline = setTimeout(
      () => this.reconnect(connection),
      staleConnectionMs,
    );
  }

  private reconnect(connection: Connection) {
    if (this.connection !== connection) return;
    this.disconnect(connection);
    this.scheduleRetry();
  }

  private disconnect(connection: Connection) {
    this.connection = undefined;
    clearInterval(connection.heartbeat);
    clearTimeout(connection.deadline);
    connection.detach();
    connection.socket.close();
  }

  private scheduleRetry() {
    if (!this.running) return;
    this.store.getState().setStatus("reconnecting");
    this.retry = setTimeout(
      () => {
        this.retry = undefined;
        this.connect();
      },
      reconnectDelay(this.attempts++, this.random()),
    );
  }

  private cancelRetry() {
    clearTimeout(this.retry);
    this.retry = undefined;
  }
}

export const marketSocket = new MarketSocket();
