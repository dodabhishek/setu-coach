"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function SettingsForm({
  name: initialName,
  timezone: initialTimezone,
}: {
  name: string;
  timezone: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, timezone }),
      });
      if (!response.ok)
        throw new Error("Could not save your profile. Check your name and timezone.");
      setMessage("Profile saved.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Try again.");
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out.");
      setBusy(false);
    }
  }
  return (
    <>
      <form className="authoring-form" onSubmit={save}>
        <label>
          Full name
          <input
            autoComplete="name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Timezone
          <input
            required
            maxLength={80}
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            aria-describedby="timezone-help"
          />
        </label>
        <p id="timezone-help">Use an IANA timezone such as Asia/Kolkata or Europe/London.</p>
        <button className="button" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <button className="text-button" disabled={busy} onClick={logout}>
        Sign out
      </button>
    </>
  );
}
