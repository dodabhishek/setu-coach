"use client";
import { FormEvent, useEffect, useState } from "react";
export function RecoveryForm() {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) {
      setToken(value);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (token && data.get("password") !== data.get("confirm"))
        throw new Error("Passwords do not match.");
      const response = await fetch(
        token ? "/api/v1/auth/reset-password" : "/api/v1/auth/recovery",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            token ? { token, password: data.get("password") } : { email: data.get("email") },
          ),
        },
      );
      if (!response.ok)
        throw new Error(
          token
            ? "This link may have expired or already been used. Request a new link."
            : "Recovery is unavailable. Try again later.",
        );
      setMessage(
        token
          ? "Password updated. Sign in with your new password."
          : "If this email belongs to an active account, a recovery link will be sent. Check your inbox.",
      );
      if (token) {
        setDone(true);
        setToken("");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete recovery.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!done && (
        <form className="auth-form" onSubmit={submit}>
          {token ? (
            <>
              <label>
                New password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
            </>
          ) : (
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required maxLength={320} />
            </label>
          )}
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : token ? "Set password" : "Send recovery link"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {token && error && <a href="/reset-password">Request another link</a>}
    </>
  );
}
