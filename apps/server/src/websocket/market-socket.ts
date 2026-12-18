import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import {
  clientMessageSchema,
  heartbeatIntervalMs,
  marketSocketPath,
  maxClientMessageBytes,
  maxSubscriptionSymbols,
  protocolVersion,
  serverMessageSchema,
  staleConnectionMs,
  type Quote,
  type ServerMessage,
  type SocketError,
} from "@marketpulse/shared";
import type { FastifyInstance } from "fastify";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import type { MarketDataProvider } from "../providers/market-data.js";

const maxBufferedBytes = 64 * 1024;
const closeGraceMs = 1_000;

interface Client {
  symbols: Set<string>;
  lastPong: number;
}

function decode(data: RawData) {
  try {
    const bytes = Array.isArray(data)
      ? Buffer.concat(data)
      : Buffer.isBuffer(data)
        ? data
        : Buffer.from(data);
    return clientMessageSchema.safeParse(JSON.parse(bytes.toString("utf8")));
  } catch {
    return undefined;
  }
}

function validOrigin(
  request: IncomingMessage,
  allowedOrigins: string[] | undefined,
) {
  const { host, origin } = request.headers;
  if (origin === undefined) return true;
  if (allowedOrigins !== undefined) return allowedOrigins.includes(origin);
  try {
    const url = new URL(origin);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin === origin &&
      url.host === host?.toLowerCase()
    );
  } catch {
    return false;
  }
}

function send(socket: WebSocket, frame: ServerMessage) {
  if (socket.readyState !== WebSocket.OPEN) return;
  const payload = JSON.stringify(serverMessageSchema.parse(frame));
  if (socket.bufferedAmount + Buffer.byteLength(payload) > maxBufferedBytes) {
    socket.terminate();
    return;
  }
  socket.send(payload);
}

function sendError(
  socket: WebSocket,
  code: SocketError["code"],
  message: string,
) {
  send(socket, { v: protocolVersion, type: "error", code, message });
}

export function registerMarketSocket(
  app: FastifyInstance,
  provider: MarketDataProvider,
  allowedOrigins?: string[],
) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: maxClientMessageBytes,
  });
  const clients = new Map<WebSocket, Client>();
  const envelope = {
    v: protocolVersion,
    simulated: true,
    streamId: provider.streamId,
  } as const;

  function handleMessage(
    socket: WebSocket,
    client: Client,
    data: RawData,
    binary: boolean,
  ) {
    const decoded = binary ? undefined : decode(data);
    if (!decoded?.success) {
      return sendError(
        socket,
        "INVALID_MESSAGE",
        "Expected a valid version 1 JSON text message",
      );
    }
    const { data: message } = decoded;
    if (message.type === "ping") {
      return send(socket, {
        v: protocolVersion,
        type: "pong",
        nonce: message.nonce,
      });
    }
    if (!provider.ready)
      return sendError(socket, "UNAVAILABLE", "Market is not ready");

    const symbols = new Set(message.symbols);
    const quotes: Quote[] = [];
    for (const symbol of symbols) {
      const quote = provider.getStock(symbol)?.quote;
      if (!quote) {
        return sendError(
          socket,
          "UNKNOWN_SYMBOL",
          "Subscription contains an unknown symbol",
        );
      }
      quotes.push(quote);
    }
    if (message.type === "unsubscribe") {
      for (const symbol of symbols) client.symbols.delete(symbol);
      return;
    }
    const next = new Set([...client.symbols, ...symbols]);
    if (next.size > maxSubscriptionSymbols) {
      return sendError(
        socket,
        "SUBSCRIPTION_LIMIT",
        "Too many subscribed symbols",
      );
    }

    // The read, subscription change, and send are synchronous relative to ticks.
    send(socket, {
      ...envelope,
      type: "snapshot",
      quotes,
    });
    client.symbols = next;
  }

  function rejectUpgrade(
    socket: Duplex,
    status: "404 Not Found" | "403 Forbidden",
  ) {
    socket.once("error", (error) =>
      app.log.debug(error, "Rejected market upgrade closed"),
    );
    socket.end(
      `HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
  }

  function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    if (request.url?.split("?", 1)[0] !== marketSocketPath) {
      return rejectUpgrade(socket, "404 Not Found");
    }
    if (!validOrigin(request, allowedOrigins)) {
      return rejectUpgrade(socket, "403 Forbidden");
    }

    wss.handleUpgrade(request, socket, head, (websocket) => {
      const client: Client = {
        symbols: new Set(),
        lastPong: performance.now(),
      };
      clients.set(websocket, client);
      websocket.on("pong", () => {
        client.lastPong = performance.now();
      });
      websocket.on("message", (data, binary) => {
        try {
          handleMessage(websocket, client, data, binary);
        } catch (error) {
          app.log.error(error, "Market socket command failed");
          sendError(websocket, "UNAVAILABLE", "Market is not ready");
        }
      });
      websocket.on("error", (error) =>
        app.log.debug(error, "Market socket error"),
      );
      websocket.once("close", () => clients.delete(websocket));
    });
  }

  app.server.on("upgrade", upgrade);
  const unsubscribe = provider.subscribe((batch) => {
    for (const [socket, { symbols }] of clients) {
      const quotes = batch.filter((quote) => symbols.has(quote.symbol));
      if (!quotes.length) continue;
      try {
        send(socket, { ...envelope, type: "price_update", quotes });
      } catch (error) {
        app.log.error(error, "Market socket update failed");
        socket.close(1011, "Market update failed");
      }
    }
  });

  const heartbeat = setInterval(() => {
    const now = performance.now();
    for (const [socket, client] of clients) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (now - client.lastPong >= staleConnectionMs) socket.terminate();
      else socket.ping();
    }
  }, heartbeatIntervalMs);
  heartbeat.unref();

  app.addHook("preClose", async () => {
    app.server.off("upgrade", upgrade);
    unsubscribe();
    clearInterval(heartbeat);
    for (const socket of clients.keys())
      socket.close(1001, "Server shutting down");
    const deadline = setTimeout(() => {
      for (const socket of clients.keys()) socket.terminate();
    }, closeGraceMs);
    try {
      await new Promise<void>((resolve, reject) => {
        wss.close((error) => (error ? reject(error) : resolve()));
      });
    } finally {
      clearTimeout(deadline);
    }
  });
}
