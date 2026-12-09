"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function NotificationControls({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function markRead() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/notifications/${id}/read`, { method: "POST" });
      if (!response.ok) throw new Error("Could not mark this notification as read. Try again.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update notification.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className="text-button"
        onClick={markRead}
        disabled={busy}
        aria-label={`Mark ${title} as read`}
      >
        {busy ? "Saving…" : "Mark as read"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ReminderPreference({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function update(value: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learningRemindersEnabled: value }),
      });
      if (!response.ok) throw new Error("Could not save your preference. Try again.");
      setMessage("Reminder preference saved.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save preference.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <legend>Preferences</legend>
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => update(event.target.checked)}
        />{" "}
        Learning reminders
      </label>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
