"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

export default function VerifyEmailForm() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) {
      setToken(value);
      window.history.replaceState(null, "", window.location.pathname);
      void verify(value);
    }
  }, []);

  async function verify(value: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/verify-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: value }),
      });
      if (!response.ok) throw new Error("This verification link is invalid or has expired.");
      setMessage("Email verified. You can now sign in.");
      setToken("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Verification failed.");
      setToken("");
    } finally {
      setBusy(false);
    }
  }

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/auth/resend-verification", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error("We could not resend the verification email yet.");
      setMessage("If that account needs verification, a new link has been sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not resend verification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {token && busy && <p role="status">Verifying your email…</p>}
      {!token && !message && (
        <form className="auth-form" onSubmit={resend}>
          <label>
            Email address
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              required
            />
          </label>
          <button className="button" disabled={busy}>
            {busy ? "Sending…" : "Resend verification email"}
          </button>
        </form>
      )}
      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && <Link href="/login">Go to sign in</Link>}
    </>
  );
}
