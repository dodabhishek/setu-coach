import VerifyEmailForm from "./verify-email-form";

export default function VerifyEmailPage() {
  return (
    <main className="shell auth-shell">
      <section className="auth-card">
        <span className="eyebrow">SetuCoach</span>
        <h1>Verify your email.</h1>
        <p>Use the link from your email to activate your account. Links expire after 24 hours.</p>
        <VerifyEmailForm />
      </section>
    </main>
  );
}
