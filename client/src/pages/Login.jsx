import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import Mark from "../components/Mark.jsx";
import styles from "./Auth.module.css";

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.post("/api/auth/login", { email, password });
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Could not log in. Check your email and password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.brandPanel}>
        <div className={styles.brandTop}>
          <Link to="/" className={styles.wordmark}>
            <Mark size={16} />
            SECLUVA
          </Link>
          <p className={styles.brandEyebrow}>Modern portfolio theory</p>
          <p className={styles.brandTagline}>Welcome back. Pick up right where you left off.</p>
        </div>
      </div>

      <div className={styles.formPanel}>
        <div className={styles.formInner}>
          <p className={styles.formEyebrow}>Account access</p>
          <h1 className={styles.heading}>Log in</h1>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>

            <label className={styles.field}>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? "Logging in…" : "Log in →"}
            </button>
          </form>

          <p className={styles.switch}>
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
