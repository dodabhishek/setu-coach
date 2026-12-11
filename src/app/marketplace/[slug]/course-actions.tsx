"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../marketplace.module.css";

export default function CourseActions({ courseId, priceCents, enrolled }: { courseId: string; priceCents: number; enrolled: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function act(url: string, method = "POST") { setBusy(true); setMessage(""); const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ courseId }) }); const data = await response.json(); setBusy(false); if (!response.ok) { if (response.status === 401) router.push(`/login?next=${encodeURIComponent(location.pathname)}` as never); else setMessage(data.error ?? "Something went wrong"); return false; } return true; }
  if (enrolled) return <button className="button" onClick={() => router.push("/dashboard")}>Start learning</button>;
  return <div className={styles.actions}><button className="button" disabled={busy} onClick={async () => { if (priceCents === 0) { if (await act("/api/v1/marketplace/enroll/free")) router.refresh(); } else if (await act("/api/v1/marketplace/cart")) router.push("/marketplace/cart" as never); }}>{busy ? "Working…" : priceCents === 0 ? "Enroll for free" : "Buy now"}</button><button className={styles.wishlist} disabled={busy} onClick={() => act("/api/v1/marketplace/cart")}>Add to cart</button>{message && <small className={styles.message}>{message}</small>}</div>;
}
