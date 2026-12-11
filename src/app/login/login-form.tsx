"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authenticatedDestination } from "@/lib/auth/client-session";

export default function LoginForm({
  onSuccess,
  returnTo,
}: {
  onSuccess?: () => void | Promise<void>;
  returnTo?: string | null;
} = {}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [unverified, setUnverified] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch(challenge ? "/api/v1/auth/mfa/verify" : "/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(challenge ? { challengeToken: challenge, code } : { email, password }),
      });
      if (response.status === 403) {
        setUnverified(true);
        setError(
          "Please verify your email before signing in. You can resend the verification email.",
        );
        return;
      }
      if (!response.ok)
        throw new Error(
          challenge
            ? "Code invalid or expired. After five attempts, start sign-in again."
            : "We could not sign you in. Check your details and try again.",
        );
      const body = (await response.json()) as { mfaRequired?: boolean; challengeToken?: string };
      if (body.mfaRequired && body.challengeToken) {
        setChallenge(body.challengeToken);
        setPassword("");
        return;
      }
      const destination = await authenticatedDestination(fetch, returnTo);
      await onSuccess?.();
      router.replace(destination as never);
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      {challenge ? (
        <>
          <p>Enter the six-digit code sent to your account email. It expires in 10 minutes.</p>
          <label htmlFor="code">Verification code</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button
            type="button"
            className="text-button"
            disabled={loading}
            onClick={() => {
              setChallenge("");
              setCode("");
              setError("");
            }}
          >
            Start sign-in again
          </button>
        </>
      ) : (
        <>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {unverified && <Link href="/verify-email">Resend verification email</Link>}
      <button className="button" type="submit" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
