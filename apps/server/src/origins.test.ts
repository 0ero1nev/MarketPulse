import { describe, expect, it } from "vitest";
import { parseAllowedOrigins } from "./origins.js";

describe("allowed deployment origins", () => {
  it("normalizes an explicit list and defaults to no configured origins", () => {
    expect(parseAllowedOrigins(undefined)).toEqual([]);
    expect(
      parseAllowedOrigins(" https://market.example/, https://preview.example "),
    ).toEqual(["https://market.example", "https://preview.example"]);
  });

  it.each([
    "*",
    "null",
    "https://*.example",
    "https://market.example/api",
    "https://user@market.example",
  ])("rejects an invalid origin %s", (value) =>
    expect(() => parseAllowedOrigins(value)).toThrow(),
  );
});
