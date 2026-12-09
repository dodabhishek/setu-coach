"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep the error boundary intentionally quiet for users while preserving a useful dev log.
    if (process.env.NODE_ENV !== "production") console.error(error);
  }, [error]);

  return (
    <main className="shell">
      <section className="error-state" role="alert" aria-labelledby="error-title">
        <span className="eyebrow">SetuCoach</span>
        <h1 id="error-title">We couldn’t load this page.</h1>
        <p>
          Something went wrong while loading this workspace. You can try again or return to your
          learning hub.
        </p>
        <div className="error-actions">
          <button className="button" type="button" onClick={() => reset()}>
            Try again
          </button>
          <Link className="text-button" href="/">
            Return home
          </Link>
        </div>
      </section>
    </main>
  );
}
