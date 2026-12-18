import { Briefcase, ChartNoAxesColumnIncreasing, Star } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { FeedStatus } from "../components/feed-status";
import { StockTradeProvider } from "../features/portfolio/components/trade-links";
import { RouteErrorBoundary } from "./route-error-boundary";

export function Layout() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (previousPath.current !== pathname) {
      content.current?.focus();
      window.scrollTo(0, 0);
      previousPath.current = pathname;
    }
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="masthead">
        <div className="masthead-content">
          <Link className="brand" to="/" aria-label="MP MarketPulse home">
            <span className="brand-mark" aria-hidden="true">
              MP
            </span>{" "}
            MarketPulse
          </Link>
          <nav className="main-nav" aria-label="Primary">
            <NavLink end to="/">
              <ChartNoAxesColumnIncreasing aria-hidden="true" />
              Market
            </NavLink>
            <NavLink to="/watchlist">
              <Star aria-hidden="true" />
              Watchlist
            </NavLink>
            <NavLink to="/portfolio">
              <Briefcase aria-hidden="true" />
              Portfolio
            </NavLink>
          </nav>
          <FeedStatus />
        </div>
      </header>
      <main className="dashboard" id="main" ref={content} tabIndex={-1}>
        <RouteErrorBoundary key={pathname}>
          <StockTradeProvider>
            <Outlet />
          </StockTradeProvider>
        </RouteErrorBoundary>
      </main>
    </>
  );
}
