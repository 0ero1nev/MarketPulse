import { once } from "node:events";
import {
  heartbeatIntervalMs,
  historyResponseSchema,
  maxClientMessageBytes,
  protocolVersion,
  serverMessageSchema,
  stockResponseSchema,
  type ClientMessage,
} from "@marketpulse/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { buildApp } from "../app.js";
import { marketFixture, streamId } from "../test/market-fixture.js";

async function receive(socket: WebSocket) {
  const [data] = await once(socket, "message", {
    signal: AbortSignal.timeout(2_000),
  });
  if (!Buffer.isBuffer(data)) throw new Error("Expected a message buffer");
  return serverMessageSchema.parse(JSON.parse(data.toString("utf8")));
}

function command(socket: WebSocket, message: ClientMessage) {
  const next = receive(socket);
  socket.send(JSON.stringify(message));
  return next;
}

function subscribe(socket: WebSocket, ...symbols: string[]) {
  return command(socket, { v: protocolVersion, type: "subscribe", symbols });
}

function ping(socket: WebSocket) {
  return command(socket, { v: protocolVersion, type: "ping", nonce: "ready" });
}

describe("market WebSocket transport", () => {
  let app: ReturnType<typeof buildApp> | undefined;
  const open = async (address: string, options?: WebSocket.ClientOptions) => {
    const socket = new WebSocket(
      address.replace("http:", "ws:") + "/ws",
      options,
    );
    await once(socket, "open", { signal: AbortSignal.timeout(2_000) });
    return socket;
  };

  afterEach(async () => {
    try {
      await app?.close();
      app = undefined;
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends filtered batches consistent with HTTP, then restores current state for a new connection", async () => {
    const { provider, advance } = marketFixture();
    app = buildApp({ provider, logger: false });
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const apple = await open(address, { origin: address });
    const tesla = await open(address);
    const initial = await subscribe(apple, "AAPL", "AAPL");
    const initialRest = stockResponseSchema.parse(
      (await app.inject("/api/stocks/AAPL")).json(),
    );
    expect(initial).toEqual({
      v: 1,
      type: "snapshot",
      simulated: true,
      streamId,
      quotes: [initialRest.data.quote],
    });
    expect(await subscribe(tesla, "TSLA")).toMatchObject({
      type: "snapshot",
      quotes: [{ symbol: "TSLA" }],
    });

    const appleTick = receive(apple);
    const teslaTick = receive(tesla);
    advance();
    const quote = stockResponseSchema.parse(
      (await app.inject("/api/stocks/AAPL")).json(),
    ).data.quote;
    const history = historyResponseSchema.parse(
      (await app.inject("/api/stocks/AAPL/history?range=1Y")).json(),
    );
    expect(await appleTick).toMatchObject({
      type: "price_update",
      streamId,
      quotes: [quote],
    });
    expect(await teslaTick).toMatchObject({
      type: "price_update",
      quotes: [{ symbol: "TSLA", sequence: 1 }],
    });
    expect(history.throughSequence).toBe(quote.sequence);
    expect(history.candles.at(-1)?.closeCents).toBe(quote.priceCents);

    const disconnected = once(apple, "close");
    apple.close();
    await disconnected;
    advance();
    const replacement = await open(address);
    expect(await subscribe(replacement, "AAPL")).toMatchObject({
      type: "snapshot",
      streamId,
      quotes: [{ symbol: "AAPL", sequence: 2 }],
    });
    const tick = receive(replacement);
    advance();
    expect(await tick).toMatchObject({
      type: "price_update",
      quotes: [{ symbol: "AAPL", sequence: 3 }],
    });
  });

  it("rejects invalid and unknown subscription commands atomically, handles ping and unsubscribes", async () => {
    const { provider, advance } = marketFixture();
    app = buildApp({ provider, logger: false });
    const socket = await open(await app.listen({ host: "127.0.0.1", port: 0 }));
    expect(await subscribe(socket, "AAPL")).toMatchObject({ type: "snapshot" });

    for (const payload of [
      "{",
      Buffer.from('{"v":1,"type":"ping","nonce":"binary"}'),
      '{"v":2,"type":"subscribe","symbols":["TSLA"]}',
    ]) {
      const response = receive(socket);
      socket.send(payload);
      expect(await response).toMatchObject({
        type: "error",
        code: "INVALID_MESSAGE",
      });
    }
    expect(await subscribe(socket, "TSLA", "UNKNOWN")).toMatchObject({
      type: "error",
      code: "UNKNOWN_SYMBOL",
    });
    expect(
      await command(socket, {
        v: 1,
        type: "unsubscribe",
        symbols: ["AAPL", "UNKNOWN"],
      }),
    ).toMatchObject({
      type: "error",
      code: "UNKNOWN_SYMBOL",
    });
    const tick = receive(socket);
    advance();
    expect(await tick).toMatchObject({
      type: "price_update",
      quotes: [{ symbol: "AAPL" }],
    });

    socket.send(
      JSON.stringify({ v: 1, type: "unsubscribe", symbols: ["AAPL", "AAPL"] }),
    );
    expect(await ping(socket)).toEqual({ v: 1, type: "pong", nonce: "ready" });
    advance();
    expect(await ping(socket)).toEqual({ v: 1, type: "pong", nonce: "ready" });
  });

  it("enforces the cumulative symbol limit while keeping previous subscriptions", async () => {
    const { provider } = marketFixture();
    const fixture = provider.getStock("AAPL")!;
    vi.spyOn(provider, "getStock").mockImplementation((symbol) => ({
      stock: { ...fixture.stock, symbol },
      quote: { ...fixture.quote, symbol },
    }));
    app = buildApp({ provider, logger: false });
    const socket = await open(await app.listen({ host: "127.0.0.1", port: 0 }));
    const symbols = Array.from({ length: 100 }, (_, index) => `T${index}`);
    expect(await subscribe(socket, ...symbols)).toMatchObject({
      type: "snapshot",
    });
    expect(await subscribe(socket, "EXTRA")).toMatchObject({
      type: "error",
      code: "SUBSCRIPTION_LIMIT",
    });
    socket.send(JSON.stringify({ v: 1, type: "unsubscribe", symbols: ["T0"] }));
    expect(await subscribe(socket, "EXTRA")).toMatchObject({
      type: "snapshot",
      quotes: [{ symbol: "EXTRA" }],
    });
  });

  it("rejects cross-origin upgrades and closes connections that exceed the payload limit", async () => {
    const { provider } = marketFixture();
    app = buildApp({ provider, logger: false });
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    await expect(
      open(address, { origin: "https://example.com" }),
    ).rejects.toThrow("403");

    const socket = await open(address);
    const closed = once(socket, "close", {
      signal: AbortSignal.timeout(2_000),
    });
    socket.send("x".repeat(maxClientMessageBytes + 1));
    expect((await closed)[0]).toBe(1009);
  });

  it("accepts precisely the configured cross-origin browser and rejects other upgrades", async () => {
    const { provider } = marketFixture();
    const origin = "https://market.example";
    app = buildApp({ provider, logger: false, allowedOrigins: [origin] });
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const socket = await open(address, { origin });
    expect(await subscribe(socket, "AAPL")).toMatchObject({
      type: "snapshot",
      quotes: [{ symbol: "AAPL" }],
    });
    for (const rejected of [
      address,
      "https://market.example.evil.test",
      "http://market.example",
      "null",
    ]) {
      await expect(open(address, { origin: rejected })).rejects.toThrow("403");
    }
    const commandLine = await open(address);
    expect(await ping(commandLine)).toMatchObject({ type: "pong" });
  });

  it("terminates a client that stops answering transport pings", async () => {
    vi.useFakeTimers({
      toFake: ["setInterval", "clearInterval", "performance"],
    });
    const { provider } = marketFixture();
    app = buildApp({ provider, logger: false });
    const socket = await open(
      await app.listen({ host: "127.0.0.1", port: 0 }),
      { autoPong: false },
    );
    const closed = once(socket, "close", {
      signal: AbortSignal.timeout(2_000),
    });
    await vi.advanceTimersByTimeAsync(3 * heartbeatIntervalMs);
    expect((await closed)[0]).toBe(1006);
  });

  it("closes active sockets with a going-away frame and stops the provider", async () => {
    const { provider } = marketFixture();
    app = buildApp({ provider, logger: false });
    const socket = await open(await app.listen({ host: "127.0.0.1", port: 0 }));
    const closed = once(socket, "close", {
      signal: AbortSignal.timeout(2_000),
    });
    await app.close();
    app = undefined;
    expect((await closed)[0]).toBe(1001);
    expect(provider.ready).toBe(false);
  });
});
