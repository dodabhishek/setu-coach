"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import LoginForm from "./login/login-form";

type Mode = "login" | "signup" | "coach";

export default function AuthModal({
  trigger,
  initialMode = "login",
}: {
  trigger: ReactNode;
  initialMode?: Mode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function open(nextMode: Mode) {
    setMode(nextMode);
    setMessage("");
    setError("");
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const data = new FormData(form);
    try {
      const response = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      if (!response.ok)
        throw new Error(
          response.status === 409
            ? "An account already exists for this email."
            : "Signup is unavailable. Try again.",
        );
      setMessage("Check your inbox. Your verification link is valid for 24 hours.");
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Signup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCoachApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const data = new FormData(form);
    try {
      const response = await fetch("/api/v1/coach-applications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      if (!response.ok) throw new Error("We could not submit your application. Try again.");
      setMessage("Application received. A SetuCoach administrator will review it and contact you.");
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Application failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <span onClick={() => open(initialMode)} role="presentation">
        {trigger}
      </span>
      <dialog
        ref={dialog}
        className="auth-dialog"
        aria-labelledby="auth-dialog-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="auth-dialog-header">
          <div>
            <span className="eyebrow">SetuCoach</span>
            <h2 id="auth-dialog-title">
              {mode === "login"
                ? "Welcome back."
                : mode === "signup"
                  ? "Create your account."
                  : "Become a coach."}
            </h2>
          </div>
          <button type="button" className="detail-dialog-close" aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        <div className="auth-dialog-body">
          {mode === "login" && <LoginForm onSuccess={close} />}
          {mode === "signup" && (
            <form className="auth-form" onSubmit={submitSignup}>
              <label>
                Full name
                <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
              </label>
              <label>
                Email address
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={12}
                  autoComplete="new-password"
                />
              </label>
              <button className="button" disabled={busy}>
                {busy ? "Creating account…" : "Create student account"}
              </button>
            </form>
          )}
          {mode === "coach" && (
            <form className="auth-form" onSubmit={submitCoachApplication}>
              <label>
                Full name
                <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
              </label>
              <label>
                Email address
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label>
                Coaching experience
                <textarea name="experience" required minLength={20} maxLength={2000} rows={5} />
              </label>
              <button className="button" disabled={busy}>
                {busy ? "Sending application…" : "Apply as a coach"}
              </button>
            </form>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="success-message" role="status">
              {message}
            </p>
          )}
          <div className="auth-dialog-switcher">
            {mode !== "login" && (
              <button type="button" className="text-button" onClick={() => open("login")}>
                Log in
              </button>
            )}
            {mode !== "signup" && (
              <button type="button" className="text-button" onClick={() => open("signup")}>
                Create student account
              </button>
            )}
            {mode !== "coach" && (
              <button type="button" className="text-button" onClick={() => open("coach")}>
                Apply as a coach
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
