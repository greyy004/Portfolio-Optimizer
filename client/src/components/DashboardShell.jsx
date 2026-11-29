import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LayoutDashboard, Bookmark } from "lucide-react";
import api from "../services/api.js";
import styles from "./DashboardShell.module.css";

function DashboardShell({ active, title, children }) {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    api
      .get("/api/health")
      .then((res) => setStatus(res.data.status === "ok" ? "online" : "unavailable"))
      .catch(() => setStatus("unavailable"));
  }, []);

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link to="/" className={styles.wordmark}>
          SecLuva
        </Link>

        <nav className={styles.nav}>
          <Link
            to="/dashboard"
            className={`${styles.navItem} ${active === "dashboard" ? styles.active : ""}`}
          >
            <LayoutDashboard />
            Dashboard
          </Link>
          <Link
            to="/scenarios"
            className={`${styles.navItem} ${active === "scenarios" ? styles.active : ""}`}
          >
            <Bookmark />
            My Scenarios
          </Link>
        </nav>

        <div className={styles.sidebarFooter}>
          <span className={`${styles.statusDot} ${styles[status] || ""}`} />
          API {status}
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <h1 className={styles.pageTitle}>{title}</h1>
        </header>
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  );
}

export default DashboardShell;
