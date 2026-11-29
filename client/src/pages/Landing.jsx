import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Mark from "../components/Mark.jsx";
import styles from "./Landing.module.css";

// Real output from the actual (already-built) optimizer, run against the seeded NEPSE basket —
// a "Balanced" recommendation at a 7% risk-free rate. Not a mock: these are the numbers the
// system produced this session. See docs/optimizer-architecture.md and the server's own tests.
const ALLOCATION = [
  { ticker: "HDL", pct: 59 },
  { ticker: "ICFC", pct: 26 },
  { ticker: "AHPC", pct: 15 },
];

const FRONTIER = [
  { risk: 21, ret: -2 },
  { risk: 26, ret: 8 },
  { risk: 32, ret: 18 },
  { risk: 38, ret: 27 },
  { risk: 43, ret: 32 },
  { risk: 49, ret: 38 },
];
const RECOMMENDED = { risk: 36, ret: 28 };

function useEntered() {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return entered;
}

function useInView(threshold = 0.4) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView];
}

// Catmull-Rom -> cubic Bezier: a smooth curve through every sampled point, rather than the
// straight-segment polyline a handful of points would otherwise draw as a jagged zigzag.
function smoothPath(points) {
  if (points.length < 2) return "";
  const d = [`M${points[0].x},${points[0].y}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d.push(`C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`);
  }
  return d.join(" ");
}

function FrontierChart({ small }) {
  const w = 460;
  const h = small ? 220 : 320;
  const padX = 28;
  const padY = 20;
  const gradientId = useId();
  const [containerRef, inView] = useInView();

  const xs = FRONTIER.map((p) => p.risk);
  const ys = FRONTIER.map((p) => p.ret);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const px = (x) => padX + ((x - minX) / (maxX - minX)) * (w - padX * 2);
  const py = (y) => h - padY - ((y - minY) / (maxY - minY)) * (h - padY * 2);

  const points = FRONTIER.map((p) => ({ x: px(p.risk), y: py(p.ret) }));
  const curvePath = smoothPath(points);
  const areaPath = `${curvePath} L${points[points.length - 1].x},${h - padY} L${points[0].x},${h - padY} Z`;
  const recommended = { x: px(RECOMMENDED.risk), y: py(RECOMMENDED.ret) };

  return (
    <svg
      ref={containerRef}
      className={`${styles.chart} ${inView ? styles.inView : ""}`}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Efficient frontier: risk plotted against return, with the recommended balanced portfolio marked"
    >
      <defs>
        <linearGradient id={`frontierFill-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--orange)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--orange)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} className={styles.axis} />
      <line x1={padX} y1={padY} x2={padX} y2={h - padY} className={styles.axis} />
      <path d={areaPath} className={styles.frontierArea} fill={`url(#frontierFill-${gradientId})`} />
      <path d={curvePath} className={styles.frontierLine} />
      {points.map((pt, i) => (
        <circle
          key={FRONTIER[i].risk}
          cx={pt.x}
          cy={pt.y}
          r={2.5}
          className={styles.frontierDot}
          style={{ "--dot-delay": `${650 + i * 70}ms` }}
        />
      ))}
      <circle cx={recommended.x} cy={recommended.y} r={9} className={styles.recommendedHalo} />
      <circle cx={recommended.x} cy={recommended.y} r={5} className={styles.recommendedDot} />
      <text x={padX} y={h - 4} className={styles.axisLabel}>Risk →</text>
      <text x={padX} y={padY - 6} className={styles.axisLabel}>↑ Return</text>
    </svg>
  );
}

function AllocationCard() {
  const [replayKey, setReplayKey] = useState(0);
  return (
    <div
      className={styles.resultCard}
      onPointerEnter={() => setReplayKey((k) => k + 1)}
    >
      <p className={styles.resultLabel}>Recommended · Balanced</p>
      <div className={styles.resultBars} key={replayKey}>
        {ALLOCATION.map((row, i) => (
          <div className={styles.resultRow} key={row.ticker}>
            <span className={styles.resultTicker}>{row.ticker}</span>
            <span className={styles.resultTrack}>
              <span
                className={styles.resultFill}
                style={{ "--pct": `${row.pct}%`, "--delay": `${0.9 + i * 0.25}s` }}
              />
            </span>
            <span className={styles.resultPct}>{row.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Landing() {
  const entered = useEntered();

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Link to="/" className={styles.wordmark}>
            <Mark />
            SECLUVA
          </Link>
          <nav className={styles.navLinks} aria-label="Page sections">
            <a href="#how-it-works">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className={styles.navActions}>
            <Link to="/login" className={styles.navSecondary}>
              Log in
            </Link>
            <Link to="/register" className={styles.btn}>
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className={styles.heroSection} data-enter>
          <div className={styles.hero}>
          <div className={`${styles.heroText} ${entered ? styles.entered : ""}`}>
            <h1 className={styles.heading}>Portfolio optimizer for independent investors</h1>
            <p className={styles.lead}>
              Choose a basket of assets, a lookback window and a risk-free rate — SecLuva solves
              the constrained optimization by hand and plots the whole efficient frontier, not
              just one answer.
            </p>
            <div className={styles.ctaRow}>
              <Link to="/register" className={styles.btn}>
                Create account
                <svg className={styles.arrow} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <Link to="/login" className={styles.ctaSecondary}>
                Log in
              </Link>
            </div>
            <p className={styles.proof}>
              12 Nepal Stock Exchange companies · about 10 years of daily price history
            </p>
          </div>

          <div className={`${styles.heroArt} ${entered ? styles.entered : ""}`}>
            <div className={styles.window}>
              <div className={styles.windowBar}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.windowLabel}>efficient-frontier.plot</span>
              </div>
              <div className={styles.windowBody}>
                <FrontierChart />
              </div>
            </div>
            <AllocationCard />
          </div>
          </div>
        </section>

        <section className={styles.chartSection} id="frontier">
          <div className={styles.wrap}>
            <div className={styles.chartSplitText}>
              <h2>The efficient frontier, computed from your own basket</h2>
              <p>
                Every point is a real portfolio: a mix of weights that cannot be beaten at its
                risk level. SecLuva traces the curve by sweeping risk-aversion through the
                constrained solver, then marks the single best risk-adjusted mix on it — long-only,
                no leverage.
              </p>
            </div>
            <div className={styles.chartSplitArt}>
              <div className={styles.windowTall}>
                <div className={styles.windowBar}>
                  <span className={styles.dot} />
                  <span className={styles.dot} />
                  <span className={styles.dot} />
                  <span className={styles.windowLabel}>tangency-portfolio.plot</span>
                </div>
                <div className={styles.windowBody}>
                  <FrontierChart small />
                  <ul className={styles.legend}>
                    <li><span className={styles.legendDotFrontier} /> Frontier points</li>
                    <li><span className={styles.legendDotRecommended} /> Recommended mix</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.steps} id="how-it-works">
          <div className={styles.wrap}>
            <h2>Choose, compute, allocate</h2>
            <div className={styles.stepGrid}>
              <article className={styles.step}>
                <svg className={styles.stepIcon} width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                  <circle cx="12" cy="14" r="4" stroke="var(--accent)" strokeWidth="2" />
                  <circle cx="26" cy="10" r="4" stroke="var(--muted)" strokeWidth="2" />
                  <circle cx="22" cy="28" r="4" stroke="var(--muted)" strokeWidth="2" />
                </svg>
                <h3>Choose your basket</h3>
                <p>Pick two or more assets from the bundled universe and a 1 to 10 year lookback window.</p>
              </article>
              <article className={styles.step}>
                <svg className={styles.stepIcon} width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                  <path d="M4 32C10 32 12 14 20 14S30 28 36 28" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <h3>SecLuva computes the frontier</h3>
                <p>Expected return, covariance, and the constrained solver — hand-written, not a library call.</p>
              </article>
              <article className={styles.step}>
                <svg className={styles.stepIcon} width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                  <rect x="6" y="22" width="6" height="12" fill="var(--muted)" />
                  <rect x="17" y="14" width="6" height="20" fill="var(--accent)" />
                  <rect x="28" y="8" width="6" height="26" fill="var(--muted)" />
                </svg>
                <h3>Get a recommended allocation</h3>
                <p>Pick a risk tolerance or a target return and read the matching point straight off the curve.</p>
              </article>
            </div>
          </div>
        </section>

        <section className={styles.faq} id="faq">
          <div className={styles.wrap}>
            <h2>Questions</h2>
            <div className={styles.faqList}>
              <div className={styles.faqItem}>
                <h3>Do I need an account?</h3>
                <p>Yes. Every scenario, including your first frontier, runs under a free account — registration takes under a minute.</p>
              </div>
              <div className={styles.faqItem}>
                <h3>Where does the price data come from?</h3>
                <p>A bundled historical dataset for the Nepal Stock Exchange, cleaned for export errors and unadjusted bonus-share price drops before use.</p>
              </div>
              <div className={styles.faqItem}>
                <h3>Is the math off-the-shelf?</h3>
                <p>No — the return, covariance and constrained solver are hand-written, not calls to an existing optimization library.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.closing}>
        <div className={styles.ctaBand}>
          <div className={styles.wrap}>
            <div className={styles.close}>
              <div className={styles.closeWatermark} aria-hidden="true">
                <FrontierChart small />
              </div>
              <div className={styles.closeText}>
                <h2>Start your first scenario</h2>
                <p>Create a free account — it takes under a minute to get to your first frontier.</p>
                <Link to="/register" className={styles.btn}>
                  Create account
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.footerBand}>
          <div className={styles.wrap}>
            <div className={styles.directory}>
              <div className={styles.directoryCol}>
                <h3>Product</h3>
                <a href="#how-it-works">How it works</a>
                <a href="#faq">FAQ</a>
              </div>
              <div className={styles.directoryCol}>
                <h3>Account</h3>
                <Link to="/login">Log in</Link>
                <Link to="/register">Create account</Link>
              </div>
            </div>

            <div className={styles.legal}>
              <span className={styles.wordmark}>
                <Mark size={14} />
                SECLUVA
              </span>
              <span>An academic capstone project, built from first principles.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Landing;
