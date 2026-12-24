import { FormEvent, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import HeroBackdrop from "../components/HeroBackdrop";

export default function Login({ onSignedIn }: { onSignedIn: (email: string) => void }) {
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
      const user = await api.login(email, password) as { email: string };
      onSignedIn(user.email);
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const next = searchParams.get("next");
      navigate(from?.pathname ? `${from.pathname}${from.search || ""}` : next?.startsWith("/") ? next : "/dashboard", { replace: true });
    } catch (e) {
      setError(e instanceof Error && e.message.includes("401") ? "Email or password is incorrect." : "Sign-in failed. Check your connection and try again.");
    } finally { setBusy(false); }
  }
  return (
    <section className="login-hero">
      <HeroBackdrop />
      <section className="form-card">
        <h1>Sign in</h1>
        <form onSubmit={submit}>
          <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={!!error} /></label>
          <label>Password<span className="password-field"><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required aria-invalid={!!error} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{showPassword?<><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.2 0 8.5 4.2 9.5 6-.4.8-1.1 1.8-2.1 2.7"/><path d="M6.2 6.2C4.4 7.3 3.2 9 2.5 11c1 1.8 4.3 6 9.5 6 1 0 1.9-.2 2.8-.5"/></>:<><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="2.6"/></>}</svg></button></span></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </section>
    </section>
  );
}
