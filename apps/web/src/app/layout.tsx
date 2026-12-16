import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

export function Layout() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLElement>(null);

  useEffect(() => {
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
          <Link className="brand" to="/" aria-label="MarketPulse home">
            <span className="brand-mark" aria-hidden="true">
              MP
            </span>
            MarketPulse
          </Link>
          <nav className="main-nav" aria-label="Primary">
            <NavLink end to="/">
              Market
            </NavLink>
            <NavLink to="/watchlist">Watchlist</NavLink>
          </nav>
          <span className="feed-label">Simulated market data</span>
        </div>
      </header>
      <main className="dashboard" id="main" ref={content} tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}
