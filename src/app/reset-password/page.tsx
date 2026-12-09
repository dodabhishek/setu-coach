import Link from "next/link";
import { RecoveryForm } from "./recovery-form";
export default function RecoveryPage() {
  return (
    <main className="shell auth-shell">
      <section className="auth-card">
        <h1>Password recovery</h1>
        <RecoveryForm />
        <Link href="/login">Return to sign in</Link>
      </section>
    </main>
  );
}
