// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { App } from "./app";

afterEach(cleanup);

it("identifies the application and the simulated data scope", () => {
  render(<App />);
  expect(
    screen.getByRole("heading", { level: 1, name: "MarketPulse" }),
  ).toBeDefined();
  expect(screen.getByText(/simulated market data/i)).toBeDefined();
});
