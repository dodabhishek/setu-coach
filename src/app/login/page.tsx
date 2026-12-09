import LoginForm from "./login-form";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="shell auth-shell">
      <section className="auth-card">
        <span className="eyebrow">SetuCoach</span>
        <h1>Welcome back.</h1>
        <p>Sign in to continue your cohort journey.</p>
        <LoginForm />
        <p>
          <Link href="/reset-password">Set or reset your password</Link>
        </p>
      </section>
    </main>
  );
}
