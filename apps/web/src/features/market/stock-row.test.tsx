// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { Profiler } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useMarketStore } from "../../stores/market-store";
import { firstStream, listing, quote } from "../../test/live-fixture";
import { StockRow } from "./stock-row";

afterEach(() => {
  cleanup();
  useMarketStore.setState(useMarketStore.getInitialState(), true);
});

it("commits only the affected row when one symbol receives a tick", () => {
  const apple = listing("AAPL", "Apple", 12000);
  const microsoft = listing("MSFT", "Microsoft", 18000);
  const appleRender = vi.fn();
  const microsoftRender = vi.fn();
  const { receive } = useMarketStore.getState();
  receive("snapshot", firstStream, [apple.quote, microsoft.quote]);
  render(
    <MemoryRouter>
      <table>
        <tbody>
          <Profiler id="AAPL" onRender={appleRender}>
            <StockRow listing={apple} streamId={firstStream} />
          </Profiler>
          <Profiler id="MSFT" onRender={microsoftRender}>
            <StockRow listing={microsoft} streamId={firstStream} />
          </Profiler>
        </tbody>
      </table>
    </MemoryRouter>,
  );
  appleRender.mockClear();
  microsoftRender.mockClear();
  act(() => receive("price_update", firstStream, [quote("AAPL", 2, 12345)]));
  expect(screen.getByText("$123.45")).toBeDefined();
  expect(appleRender).toHaveBeenCalledOnce();
  expect(microsoftRender).not.toHaveBeenCalled();
  act(() =>
    receive("price_update", firstStream, [
      quote("MSFT", 2, microsoft.quote.priceCents),
    ]),
  );
  expect(microsoftRender).not.toHaveBeenCalled();
});
