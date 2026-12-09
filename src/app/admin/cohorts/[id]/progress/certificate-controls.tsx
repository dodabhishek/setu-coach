"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function CertificateControls({
  cohortId,
  userId,
  eligible,
  admin,
  certificate,
}: {
  cohortId: string;
  userId: string;
  eligible: boolean;
  admin: boolean;
  certificate: { id: string; status: string; verificationId: string } | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(reason?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        certificate
          ? `/api/v1/certificates/${certificate.id}/revoke`
          : `/api/v1/cohorts/${cohortId}/certificates`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(certificate ? { reason } : { userId }),
        },
      );
      if (!response.ok)
        throw new Error(
          "Could not update the certificate. Refresh and check completion requirements.",
        );
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update certificate.");
    } finally {
      setBusy(false);
    }
  }
  function revoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(String(new FormData(event.currentTarget).get("reason")));
  }
  return (
    <div>
      {certificate ? (
        <>
          <p>Certificate: {certificate.status}</p>
          <Link href={`/certificates/verify/${certificate.verificationId}`}>Verify</Link>
          {admin && certificate.status === "ISSUED" && (
            <details>
              <summary>Revoke certificate</summary>
              <form onSubmit={revoke} className="authoring-form">
                <label>
                  Reason
                  <textarea name="reason" required minLength={3} maxLength={1000} />
                </label>
                <button className="button" disabled={busy}>
                  Revoke certificate
                </button>
              </form>
            </details>
          )}
        </>
      ) : (
        <button className="button" disabled={busy || !eligible} onClick={() => send()}>
          Issue certificate
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
