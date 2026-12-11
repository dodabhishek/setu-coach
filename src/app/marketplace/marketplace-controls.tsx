"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent } from "react";
import styles from "./marketplace.module.css";

export default function MarketplaceControls({ categories }: { categories: string[] }) {
  const router = useRouter(); const params = useSearchParams();
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const next = new URLSearchParams(); const q = String(data.get("q") ?? "").trim(); const category = String(data.get("category") ?? ""); if (q) next.set("q", q); if (category) next.set("category", category); router.push(`/marketplace?${next}` as never); }
  return <form className={styles.search} onSubmit={submit}><input name="q" defaultValue={params.get("q") ?? ""} placeholder="What do you want to learn?" aria-label="Search courses" /><select name="category" defaultValue={params.get("category") ?? ""} aria-label="Filter by category"><option value="">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select><button className="button" type="submit">Search</button></form>;
}
