import OnboardingForm from "./onboarding-form";

export default function OnboardingPage() {
  return (
    <main className="shell auth-shell">
      <section className="auth-card">
        <span className="eyebrow">First steps</span>
        <h1>Make your profile yours.</h1>
        <p>Set your name and timezone so your schedule and coaching reminders feel local.</p>
        <OnboardingForm />
      </section>
    </main>
  );
}
