const sampleQuotes = [
  {
    symbol: "AAPL",
    company: "Apple",
    price: "$237.50",
    change: "+1.84%",
    direction: "gain",
  },
  {
    symbol: "NVDA",
    company: "NVIDIA",
    price: "$134.90",
    change: "+2.36%",
    direction: "gain",
  },
  {
    symbol: "MSFT",
    company: "Microsoft",
    price: "$426.80",
    change: "−0.42%",
    direction: "loss",
  },
  {
    symbol: "TSLA",
    company: "Tesla",
    price: "$289.80",
    change: "−1.12%",
    direction: "loss",
  },
  {
    symbol: "AMZN",
    company: "Amazon",
    price: "$214.30",
    change: "+0.63%",
    direction: "gain",
  },
] as const;

export function App() {
  return (
    <>
      <header className="masthead">
        <div className="masthead-content">
          <span className="brand">
            <span className="brand-mark" aria-hidden="true">
              MP
            </span>{" "}
            MarketPulse
          </span>
          <span className="feed-label">Simulated market data</span>
        </div>
      </header>
      <main className="dashboard">
        <div className="dashboard-heading">
          <h1 aria-label="MarketPulse">
            Market<span>Pulse</span>
          </h1>
          <p>Market overview</p>
        </div>
        <p className="preview-label">Design preview · Sample prices</p>
        <div className="dashboard-grid">
          <section className="panel" aria-labelledby="market-heading">
            <header className="panel-header">
              <h2 id="market-heading">Stocks</h2>
              <span className="data-label">USD</span>
            </header>
            <table className="market-table">
              <thead>
                <tr>
                  <th scope="col">Company</th>
                  <th scope="col">Price</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {sampleQuotes.map((stock) => (
                  <tr key={stock.symbol}>
                    <th scope="row">
                      <span className="ticker">{stock.symbol}</span>
                      <span className="company">{stock.company}</span>
                    </th>
                    <td>{stock.price}</td>
                    <td className={stock.direction}>{stock.change}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel" aria-labelledby="detail-heading">
            <header className="panel-header">
              <h2 id="detail-heading">Apple</h2>
              <span className="data-label">AAPL</span>
            </header>
            <div className="detail">
              <p className="detail-exchange">NASDAQ · Technology</p>
              <p className="detail-price">{sampleQuotes[0].price}</p>
              <p className="gain">{sampleQuotes[0].change} today</p>
              <figure className="chart">
                <figcaption>
                  <span>Price history</span>
                  <span className="data-label">1D</span>
                </figcaption>
                <div className="chart-plot" aria-hidden="true">
                  <div className="chart-line" />
                </div>
                <div className="chart-axis" aria-hidden="true">
                  <span>09:30</span>
                  <span>12:00</span>
                  <span>16:00</span>
                </div>
              </figure>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
