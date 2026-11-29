import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import Mark from "../components/Mark.jsx";
import styles from "./Auth.module.css";

function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/api/auth/register", { email, password });
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Could not create your account.");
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
          <p className={styles.brandTagline}>Every allocation, computed in the open.</p>
        </div>
      </div>

      <div className={styles.formPanel}>
        <div className={styles.formInner}>
          <p className={styles.formEyebrow}>Get started</p>
          <h1 className={styles.heading}>Create your account</h1>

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
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>

            <label className={styles.field}>
              Confirm password
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
            </label>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? "Creating account…" : "Create account →"}
            </button>
          </form>

          <p className={styles.switch}>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Register;
