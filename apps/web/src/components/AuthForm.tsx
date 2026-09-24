"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { deviceTz, useProgress } from "@/lib/progress";
import { formatWait } from "@/lib/retry-after";
import { Header } from "./Header";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { adoptAuth, ready } = useProgress();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // After a 429 with a readable Retry-After: when the form may be used again.
  const [retryUntil, setRetryUntil] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);

  // One interval drives the countdown; it is cleared when the wait ends, on
  // success and on unmount. The number ticks in the button label, which is not
  // a live region — the alert above it is set once and never re-announced.
  useEffect(() => {
    if (retryUntil === null) return;
    const tick = () => {
      const left = Math.ceil((retryUntil - Date.now()) / 1000);
      if (left <= 0) {
        setRemaining(0);
        setRetryUntil(null);
        setError(null);
      } else setRemaining(left);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [retryUntil]);

  const waiting = retryUntil !== null && remaining > 0;
  const actionLabel = mode === "register" ? "Sign up" : "Log in";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !ready || waiting) return;
    setBusy(true);
    setError(null);
    try {
      const tokens =
        mode === "register"
          ? await api.register(email.trim(), password, deviceTz())
          : await api.login(email.trim(), password);
      await adoptAuth(tokens);
      setRetryUntil(null);
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        const seconds = err.retryAfterSeconds;
        if (seconds !== undefined) {
          setRetryUntil(Date.now() + seconds * 1000);
          setRemaining(seconds);
          setError(`Too many attempts. Try again in ${formatWait(seconds)}.`);
        } else {
          // header missing or not exposed cross-origin: the honest fallback
          setError("Too many attempts. Please wait a minute and try again.");
        }
      } else {
        setError(err instanceof ApiError && err.status >= 500
          ? "The service is temporarily unavailable. Please try again shortly."
          : err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
      setBusy(false);
    }
  };

  return (
    <>
      <Header hideAuth />
      <main id="main-content" tabIndex={-1} className="container">
        <div className="center-card">
          <h1 className="page-title">{mode === "register" ? "Create your account" : "Welcome back"}</h1>
          {mode === "register" && (
            <p className="muted-note">Your guest progress carries over automatically.</p>
          )}
          <form className="form" onSubmit={submit} aria-busy={busy}>
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Email"
              value={email}
              required
              disabled={busy}
              onChange={(e) => setEmail(e.target.value)}
            />
            <label htmlFor="auth-password">Password</label>
            <div className="password-field"><input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              aria-describedby={[mode === "register" ? "password-help" : "", error ? "auth-error" : ""].filter(Boolean).join(" ") || undefined}
              placeholder={mode === "register" ? "Password (8+ characters)" : "Password"}
              value={password}
              required
              disabled={busy}
              minLength={8}
              maxLength={200}
              onChange={(e) => setPassword(e.target.value)}
            /><button type="button" className="text-button" disabled={busy} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button></div>
            {mode === "register" && <p id="password-help" className="field-help">Use at least 8 characters. A unique passphrase is easy to remember.</p>}
            {error && <p id="auth-error" className="form-error" role="alert">{error}</p>}
            <button
              className="btn btn-primary btn-block"
              disabled={busy || !ready || waiting}
              aria-label={waiting ? `${actionLabel} (wait ${remaining} s)` : undefined}
            >
              {busy ? "Please wait…" : waiting ? `${actionLabel} in ${remaining} s` : actionLabel}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "register" ? (
              <>Already have an account? <Link href="/login">Log in</Link></>
            ) : (
              <>New here? <Link href="/register">Create an account</Link></>
            )}
          </p>
        </div>
      </main>
    </>
  );
}
