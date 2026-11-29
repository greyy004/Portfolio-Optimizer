import { useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Line,
  Scatter,
} from "recharts";
import DashboardShell from "../components/DashboardShell.jsx";
import styles from "./Dashboard.module.css";

const ASSET_UNIVERSE = [
  { ticker: "BND", name: "Vanguard Total Bond Market ETF", sector: "Fixed income", risk: 4, ret: 2.5, defaultChecked: true },
  { ticker: "VTI", name: "Vanguard Total Stock Market ETF", sector: "Broad equity", risk: 15, ret: 8.5, defaultChecked: true },
  { ticker: "JNJ", name: "Johnson & Johnson", sector: "Healthcare", risk: 12, ret: 7.5, defaultChecked: true },
  { ticker: "GLD", name: "SPDR Gold Shares", sector: "Commodities", risk: 13, ret: 6.0, defaultChecked: true },
  { ticker: "VNQ", name: "Vanguard Real Estate ETF", sector: "REIT", risk: 18, ret: 7.0, defaultChecked: true },
  { ticker: "XOM", name: "Exxon Mobil", sector: "Energy", risk: 22, ret: 9.0, defaultChecked: true },
  { ticker: "AAPL", name: "Apple Inc.", sector: "Technology", risk: 25, ret: 12.0, defaultChecked: false },
  { ticker: "MSFT", name: "Microsoft Corp.", sector: "Technology", risk: 24, ret: 13.0, defaultChecked: false },
];

const FRONTIER = [
  { risk: 5, ret: 3 },
  { risk: 8, ret: 6 },
  { risk: 12, ret: 8.5 },
  { risk: 17, ret: 11 },
  { risk: 22, ret: 12.8 },
  { risk: 24, ret: 13.2 },
];

const YOUR_PORTFOLIO = [{ risk: 13, ret: 9.2 }];
const MAX_SHARPE = [{ risk: 17.5, ret: 11.2 }];

const ALLOCATION = [
  { ticker: "BND", pct: 30 },
  { ticker: "VTI", pct: 25 },
  { ticker: "JNJ", pct: 15 },
  { ticker: "GLD", pct: 15 },
  { ticker: "VNQ", pct: 10 },
  { ticker: "XOM", pct: 5 },
];

function AssetDot({ cx, cy, payload }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={4} fill="var(--db-muted)" />
      <text x={cx + 8} y={cy + 4} fontSize={11} fill="var(--db-muted)">
        {payload.ticker}
      </text>
    </g>
  );
}

function PortfolioDot({ cx, cy }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={6} fill="var(--db-accent)" stroke="var(--db-surface)" strokeWidth={2} />
      <text x={cx + 10} y={cy - 6} fontSize={11} fontWeight={700} fill="var(--db-accent)">
        Your portfolio
      </text>
    </g>
  );
}

function MaxSharpeDot({ cx, cy }) {
  return (
    <g>
      <rect
        x={cx - 5}
        y={cy - 5}
        width={10}
        height={10}
        transform={`rotate(45 ${cx} ${cy})`}
        fill="var(--db-surface)"
        stroke="var(--db-accent)"
        strokeWidth={2}
      />
      <text x={cx + 10} y={cy + 4} fontSize={11} fontWeight={700} fill="var(--db-accent)">
        Max Sharpe
      </text>
    </g>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className={styles.tooltip}>
      {point.ticker && <div className={styles.tTicker}>{point.ticker}</div>}
      <div className={styles.tRow}>Risk {point.risk}%</div>
      <div className={styles.tRow}>Return {point.ret}%</div>
    </div>
  );
}

function Dashboard() {
  const [lookback, setLookback] = useState("5Y");
  const [riskTolerance, setRiskTolerance] = useState("Balanced");
  const [scenarioName, setScenarioName] = useState("Core + Gold Hedge");

  return (
    <DashboardShell active="dashboard" title="Dashboard">
      <p className={styles.notice}>
        Showing a worked example with placeholder numbers — the real optimizer endpoint isn&apos;t
        wired up yet.
      </p>

      <div className={styles.grid}>
        <div className={`${styles.card} ${styles.rail}`}>
          <div>
            <p className={styles.railLabel}>Assets</p>
            <div className={styles.assetList}>
              {ASSET_UNIVERSE.map((asset) => (
                <label className={styles.assetRow} key={asset.ticker}>
                  <input type="checkbox" defaultChecked={asset.defaultChecked} />
                  <span>
                    <span className={styles.ticker}>{asset.ticker}</span>
                    <br />
                    <span className={styles.meta}>
                      {asset.name} · {asset.sector}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className={styles.railLabel}>Lookback window</p>
            <div className={styles.segmented}>
              {["1Y", "3Y", "5Y", "10Y"].map((window) => (
                <button
                  key={window}
                  type="button"
                  className={lookback === window ? styles.active : ""}
                  onClick={() => setLookback(window)}
                >
                  {window}
                </button>
              ))}
            </div>
          </div>

          <label className={styles.field}>
            Risk-free rate (%)
            <input type="number" defaultValue="4.5" step="0.1" />
          </label>

          <div>
            <p className={styles.railLabel}>Risk tolerance</p>
            <div className={styles.segmented}>
              {["Conservative", "Balanced", "Aggressive"].map((level) => (
                <button
                  key={level}
                  type="button"
                  className={riskTolerance === level ? styles.active : ""}
                  onClick={() => setRiskTolerance(level)}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className={styles.computeBtn}>
            Compute efficient frontier →
          </button>
        </div>

        <div className={`${styles.card} ${styles.canvas}`}>
          <div className={styles.canvasHead}>
            <h2>Efficient frontier</h2>
            <span className={styles.sub}>{lookback} lookback · 6 assets · risk-free rate 4.5%</span>
          </div>

          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid stroke="var(--db-border)" />
              <XAxis
                dataKey="risk"
                type="number"
                domain={[0, 28]}
                tickFormatter={(v) => `${v}%`}
                stroke="var(--db-muted)"
                fontSize={11}
              />
              <YAxis
                dataKey="ret"
                type="number"
                domain={[0, 15]}
                tickFormatter={(v) => `${v}%`}
                stroke="var(--db-muted)"
                fontSize={11}
              />
              <Tooltip content={<ChartTooltip />} />
              <Line
                data={FRONTIER}
                dataKey="ret"
                stroke="var(--db-accent)"
                strokeWidth={2.5}
                dot={false}
                type="monotone"
                isAnimationActive={false}
              />
              <Scatter data={ASSET_UNIVERSE.filter((a) => a.defaultChecked)} dataKey="ret" shape={<AssetDot />} />
              <Scatter data={YOUR_PORTFOLIO} dataKey="ret" shape={<PortfolioDot />} />
              <Scatter data={MAX_SHARPE} dataKey="ret" shape={<MaxSharpeDot />} />
            </ComposedChart>
          </ResponsiveContainer>

          <div className={styles.chartCaption}>
            <span>● asset</span>
            <span>● your portfolio</span>
            <span>◆ max Sharpe (tangency)</span>
          </div>

          <div className={styles.statRow}>
            <div className={styles.statTile}>
              <div className="label">Expected return</div>
              <div className="value">9.2%</div>
            </div>
            <div className={styles.statTile}>
              <div className="label">Volatility</div>
              <div className="value">13.0%</div>
            </div>
            <div className={styles.statTile}>
              <div className="label">Sharpe ratio</div>
              <div className="value">0.36</div>
            </div>
          </div>

          <div className={styles.allocHead}>
            <h3>Recommended allocation</h3>
            <span className={styles.sub}>Long-only · weights sum to 100%</span>
          </div>
          <div>
            {ALLOCATION.map((row) => (
              <div className={styles.barRow} key={row.ticker}>
                <span className={styles.ticker}>{row.ticker}</span>
                <div className={styles.barTrack}>
                  <div className={styles.barFill} style={{ width: `${row.pct}%` }} />
                </div>
                <span className={styles.pct}>{row.pct}%</span>
              </div>
            ))}
          </div>

          <div className={styles.saveRow}>
            <input
              type="text"
              value={scenarioName}
              onChange={(event) => setScenarioName(event.target.value)}
            />
            <button type="button" className={styles.saveBtn}>
              Save scenario
            </button>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

export default Dashboard;
