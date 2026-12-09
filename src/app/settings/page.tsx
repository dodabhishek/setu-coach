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
    <main className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <section className="dashboard-section authoring-page">
        <h1>Account settings</h1>
        <p>{user.email}</p>
        <SettingsForm name={user.name} timezone={user.timezone} />
        <MfaSettings enabled={user.mfaEnabled} mandatory={user.role !== "STUDENT"} />
        <Link href="/notifications">Notification preferences</Link>
      </section>
    </main>
  );
}
