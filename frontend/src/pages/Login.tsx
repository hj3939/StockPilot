import { FormEvent, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";

export default function Login({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.login(email, password);
      onSignedIn();
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const next = searchParams.get("next");
      navigate(from?.pathname ? `${from.pathname}${from.search || ""}` : next?.startsWith("/") ? next : "/dashboard", { replace: true });
    } catch (e) {
      setError(e instanceof Error && e.message.includes("401") ? "Email or password is incorrect." : "Sign-in failed. Check your connection and try again.");
    } finally { setBusy(false); }
  }
  return (
    <section className="form-card">
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={!!error} /></label>
        <label>Password<span className="password-wrap"><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required aria-invalid={!!error} /><button className="inline-button" type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </section>
  );
}
