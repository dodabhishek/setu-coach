import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="shell auth-shell">
      <section className="auth-card">
        <span className="eyebrow">SetuCoach</span>
        <h1>Welcome back.</h1>
        <p>Sign in to continue your cohort journey.</p>
        <LoginForm />
      </section>
    </main>
  );
}
