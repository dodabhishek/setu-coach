"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export function MfaSettings({ enabled, mandatory }: { enabled: boolean; mandatory: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/me/mfa", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: !enabled,
          password: new FormData(event.currentTarget).get("password"),
        }),
      });
      if (!response.ok)
        throw new Error("Could not update verification. Check your current password.");
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update verification.");
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Two-step sign-in</h2>
      <p>
        {mandatory
          ? "Email verification is required for staff accounts."
          : enabled
            ? "Email verification is enabled."
            : "Enable email verification for extra sign-in protection."}
      </p>
      {!mandatory && (
        <form className="authoring-form" onSubmit={submit}>
          <label>
            Current password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <button className="button" disabled={busy}>
            {enabled ? "Disable email verification" : "Enable email verification"}
          </button>
          <p>Changing this signs you out of all sessions.</p>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
