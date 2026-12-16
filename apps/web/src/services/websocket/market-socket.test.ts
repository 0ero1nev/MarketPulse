import {
  heartbeatIntervalMs,
  staleConnectionMs,
  type ClientMessage,
  type ServerMessage,
} from "@marketpulse/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMarketStore } from "../../stores/market-store";
import { firstStream, quote, secondStream } from "../../test/live-fixture";
import { MarketSocket, reconnectDelay } from "./market-socket";

class FakeSocket extends EventTarget {
  sent: ClientMessage[] = [];
  close = vi.fn(() => this.dispatchEvent(new Event("close")));

  send(data: string) {
    this.sent.push(JSON.parse(data) as ClientMessage);
  }

  open() {
    this.dispatchEvent(new Event("open"));
  }

  frame(data: ServerMessage | string) {
    this.dispatchEvent(
      new MessageEvent("message", {
        data: typeof data === "string" ? data : JSON.stringify(data),
      }),
    );
  }

  pong() {
    const ping = [...this.sent]
      .reverse()
      .find((message) => message.type === "ping");
    if (!ping || ping.type !== "ping") throw new Error("No ping to answer");
    this.frame({ v: 1, type: "pong", nonce: ping.nonce });
  }

  snapshot(symbol: string, sequence: number, streamId = firstStream) {
    this.frame({
      v: 1,
      type: "snapshot",
      simulated: true,
      streamId,
      quotes: [quote(symbol, sequence)],
    });
  }

  update(symbol: string, sequence: number, streamId = firstStream) {
    this.frame({
      v: 1,
      type: "price_update",
      simulated: true,
      streamId,
      quotes: [quote(symbol, sequence)],
    });
  }
}

describe("central market socket", () => {
  let store: ReturnType<typeof createMarketStore>;
  let sockets: FakeSocket[];
  let client: MarketSocket;

  beforeEach(() => {
    vi.useFakeTimers();
    sockets = [];
    store = createMarketStore();
    client = new MarketSocket(
      store,
      () => {
        const socket = new FakeSocket();
        vi.spyOn(socket, "addEventListener");
        sockets.push(socket);
        return socket;
      },
      () => 0,
    );
  });

  afterEach(() => {
    client.stop();
    vi.useRealTimers();
  });

  it("opens once, subscribes on first interest and unsubscribes on last release", async () => {
    const releaseMarket = client.retain(["AAPL", "MSFT", "MSFT"]);
    const releaseDetail = client.retain(["MSFT"]);
    client.start();
    client.stop();
    client.start();
    await Promise.resolve();
    expect(sockets).toHaveLength(1);
    const socket = sockets[0]!;
    socket.open();
    expect(socket.sent.map((message) => message.type)).toEqual([
      "subscribe",
      "ping",
    ]);
    expect(socket.sent[0]).toMatchObject({ symbols: ["AAPL", "MSFT"] });
    releaseMarket();
    await Promise.resolve();
    expect(socket.sent.at(-1)).toMatchObject({
      type: "unsubscribe",
      symbols: ["AAPL"],
    });
    releaseDetail();
    releaseDetail();
    await Promise.resolve();
    expect(socket.sent.at(-1)).toMatchObject({
      type: "unsubscribe",
      symbols: ["MSFT"],
    });
    client.stop();
    expect(socket.close).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for a snapshot, ignores obsolete events and restores only current interests", async () => {
    const release = client.retain(["AAPL"]);
    client.start();
    await Promise.resolve();
    const old = sockets[0]!;
    const oldClose = vi
      .mocked(old.addEventListener)
      .mock.calls.find(([type]) => type === "close")?.[1];
    old.open();
    old.update("AAPL", 1);
    old.frame("{");
    expect(store.getState().streamId).toBeUndefined();
    old.snapshot("AAPL", 4);
    old.pong();
    expect(store.getState().status).toBe("live");
    old.update("AAPL", 2);
    expect(store.getState().bySymbol.AAPL?.quote.sequence).toBe(4);
    old.close();
    expect(store.getState().status).toBe("reconnecting");
    expect(store.getState().bySymbol.AAPL?.quote.sequence).toBe(4);

    release();
    client.retain(["MSFT"]);
    await vi.advanceTimersByTimeAsync(250);
    const replacement = sockets[1]!;
    replacement.open();
    expect(replacement.sent[0]).toMatchObject({
      type: "subscribe",
      symbols: ["MSFT"],
    });
    old.snapshot("AAPL", 50);
    old.dispatchEvent(new Event("close"));
    if (typeof oldClose !== "function")
      throw new Error("Expected a close listener");
    oldClose.call(old, new Event("close"));
    replacement.snapshot("MSFT", 0, secondStream);
    replacement.pong();
    replacement.update("MSFT", 40, firstStream);
    replacement.update("AAPL", 40, secondStream);
    expect(store.getState().streamId).toBe(secondStream);
    expect(store.getState().bySymbol.MSFT?.quote.sequence).toBe(0);
    expect(store.getState().bySymbol.AAPL).toBeUndefined();
    expect(store.getState().status).toBe("live");
    expect(sockets).toHaveLength(2);
  });

  it("closes a stale socket on a missed pong and resets backoff only on a matching pong", async () => {
    client.start();
    await Promise.resolve();
    const first = sockets[0]!;
    first.open();
    first.frame({ v: 1, type: "pong", nonce: "wrong" });
    await vi.advanceTimersByTimeAsync(staleConnectionMs - 1);
    expect(first.close).not.toHaveBeenCalled();
    expect(first.sent.filter(({ type }) => type === "ping")).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(first.close).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(250);
    const second = sockets[1]!;
    second.open();
    second.close();
    await vi.advanceTimersByTimeAsync(499);
    expect(sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    const third = sockets[2]!;
    third.open();
    third.pong();
    await vi.advanceTimersByTimeAsync(heartbeatIntervalMs);
    third.pong();
    third.close();
    await vi.advanceTimersByTimeAsync(250);
    expect(sockets).toHaveLength(4);
    expect(reconnectDelay(12, 1)).toBe(30_000);
    expect(reconnectDelay(3, 0.5)).toBe(3_000);
  });
});
