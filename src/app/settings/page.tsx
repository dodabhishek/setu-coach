import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { SettingsForm } from "./settings-form";
import { MfaSettings } from "./mfa-settings";

export const dynamic = "force-dynamic";
export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <main className="dashboard-shell settings-page">
      <Link className="settings-back-link" href="/dashboard">
        ← Dashboard
      </Link>
      <header className="settings-header">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Account settings</h1>
          <p>Manage your profile, sign-in security, and notification preferences.</p>
        </div>
        <span className="settings-email">{user.email}</span>
      </header>
      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-heading">
            <div>
              <span className="settings-card-kicker">Profile</span>
              <h2>Personal information</h2>
            </div>
            <span className="settings-card-icon" aria-hidden="true">
              ◉
            </span>
          </div>
          <p className="settings-card-description">
            Keep your name and timezone up to date so your learning schedule stays accurate.
          </p>
          <SettingsForm name={user.name} timezone={user.timezone} />
        </section>
        <section className="settings-card">
          <div className="settings-card-heading">
            <div>
              <span className="settings-card-kicker">Security</span>
              <h2>Sign-in protection</h2>
            </div>
            <span className="settings-card-icon" aria-hidden="true">
              ✓
            </span>
          </div>
          <p className="settings-card-description">
            Use email verification to keep your SetuCoach account protected.
          </p>
          <MfaSettings enabled={user.mfaEnabled} mandatory={user.role !== "STUDENT"} />
        </section>
        <section className="settings-card settings-card-compact">
          <div className="settings-card-heading">
            <div>
              <span className="settings-card-kicker">Communication</span>
              <h2>Notification preferences</h2>
            </div>
            <span className="settings-card-icon" aria-hidden="true">
              ◌
            </span>
          </div>
          <p className="settings-card-description">
            Choose how you receive class updates, feedback, and learning reminders.
          </p>
          <Link className="settings-card-link" href="/notifications">
            Manage notifications <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
    </main>
  );
}
