"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CartActions({ courseId, checkout }: { courseId?: string; checkout?: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function run() { setBusy(true); setError(""); const response = await fetch(checkout ? "/api/v1/marketplace/checkout" : "/api/v1/marketplace/cart", { method: checkout ? "POST" : "DELETE", headers: { "content-type": "application/json" }, body: checkout ? undefined : JSON.stringify({ courseId }) }); const data = await response.json(); setBusy(false); if (!response.ok) { setError(data.error ?? "Unable to complete"); return; } if (checkout) router.push("/dashboard"); else router.refresh(); }
  return <>{checkout ? <button className="button" disabled={busy} onClick={run}>{busy ? "Processing…" : "Complete purchase"}</button> : <button className="text-link" disabled={busy} onClick={run}>{busy ? "Removing…" : "Remove"}</button>}{error && <small className="form-error">{error}</small>}</>;
}
