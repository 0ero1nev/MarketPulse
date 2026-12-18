import { describe, expect, it } from "vitest";
import { resolveApiOrigin, resolveSocketUrl } from "./market-endpoints";

describe("market deployment endpoints", () => {
  it("preserves local proxy paths and infers the socket protocol from the page", () => {
    expect(resolveApiOrigin("", false)).toBe("");
    expect(
      resolveSocketUrl(undefined, "", "http://127.0.0.1:5173/stocks/AAPL"),
    ).toBe("ws://127.0.0.1:5173/ws");
    expect(
      resolveSocketUrl(undefined, "", "https://market.example/portfolio"),
    ).toBe("wss://market.example/ws");
  });

  it("uses the configured API origin and explicit or derived socket URL", () => {
    const origin = resolveApiOrigin("https://api.example/", true);
    expect(origin).toBe("https://api.example");
    expect(resolveSocketUrl("", origin, "https://market.example")).toBe(
      "wss://api.example/ws",
    );
    expect(
      resolveSocketUrl(
        "wss://stream.example/ws",
        origin,
        "https://market.example",
      ),
    ).toBe("wss://stream.example/ws");
  });

  it.each([
    "http://api.example",
    "https://api.example/api",
    "https://user:password@api.example",
    "https://api.example/?extra=1",
  ])("rejects a misconfigured hosted API URL %s", (value) =>
    expect(() => resolveApiOrigin(value, true)).toThrow(),
  );

  it.each([
    "ws://api.example/ws",
    "wss://api.example/other",
    "https://api.example/ws",
    "wss://api.example/ws?extra=1",
  ])("rejects a misconfigured secure socket URL %s", (value) =>
    expect(() =>
      resolveSocketUrl(value, "https://api.example", "https://market.example"),
    ).toThrow(),
  );
});
