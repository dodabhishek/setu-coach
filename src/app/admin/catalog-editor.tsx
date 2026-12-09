"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type Field = {
  name: string;
  label: string;
  value: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
};
export function CatalogEditor({
  kind,
  id,
  status,
  fields,
  admin,
}: {
  kind: "courses" | "cohorts";
  id: string;
  status: string;
  fields: Field[];
  admin: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(payload: object) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/${kind}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok)
        throw new Error(
          "Could not save. Check values, capacity, and unique slug; refresh before trying again.",
        );
      setMessage("Saved.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }
  function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: Record<string, unknown> = Object.fromEntries(new FormData(event.currentTarget));
    if (kind === "cohorts") {
      payload.capacity = payload.capacity ? Number(payload.capacity) : null;
      for (const key of ["startDate", "endDate"])
        payload[key] = new Date(`${payload[key]}Z`).toISOString();
    }
    void save(payload);
  }
  return (
    <div>
      {status !== "ARCHIVED" && (admin || status !== "PUBLISHED") && (
        <details>
          <summary>Edit details</summary>
          <form className="authoring-form" onSubmit={edit}>
            {fields.map((field) => (
              <label key={field.name}>
                {field.label}
                <input
                  name={field.name}
                  type={field.type ?? "text"}
                  required={field.required}
                  maxLength={field.maxLength}
                  defaultValue={field.value}
                  min={field.type === "number" ? 1 : undefined}
                  max={field.type === "number" ? 10000 : undefined}
                />
              </label>
            ))}
            <button disabled={busy} className="button">
              Save details
            </button>
          </form>
        </details>
      )}
      {admin && (
        <div className="dashboard-actions">
          {status === "ARCHIVED" ? (
            <button disabled={busy} onClick={() => save({ status: "DRAFT" })}>
              Restore as draft
            </button>
          ) : (
            <>
              <button disabled={busy} onClick={() => save({ status: "ARCHIVED" })}>
                Archive
              </button>
              {status !== "PUBLISHED" && (
                <button disabled={busy} onClick={() => save({ status: "PUBLISHED" })}>
                  Publish
                </button>
              )}
            </>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
