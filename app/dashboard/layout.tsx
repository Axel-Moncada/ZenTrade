import { createClient } from "@/lib/supabase/server";
import SignupTracker from "@/components/analytics/signup-tracker";
import { redirect } from "next/navigation";
import { SidebarLayout } from "@/components/dashboard/sidebar-layout";
import { ReviewPrompt } from "@/components/reviews/review-prompt";
import { TrialBanner } from "@/components/billing/trial-banner";
import { SyncNotice } from "@/components/integrations/sync-notice";
import { isAdminEmail } from "@/lib/auth/is-admin";
import { canSeeIntegrations } from "@/lib/sync/addon";
import { getSyncSummary, type SyncSummary } from "@/lib/sync/status";

/** Solo consulta de más si el usuario ya usó el auto-sync. Un fallo aquí no debe tumbar el dashboard. */
async function readSyncSummary(userId: string, started: string | null | undefined): Promise<SyncSummary | null> {
  if (!started) return null;
  try {
    return await getSyncSummary(userId);
  } catch (e) {
    console.error("[sync] aviso del dashboard:", e);
    return null;
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, has_completed_tour, sync_trial_started_at")
    .eq("id", user.id)
    .single();

  const isAdmin = isAdminEmail(user.email);
  const sync = await readSyncSummary(user.id, profile?.sync_trial_started_at);

  return (
    <SidebarLayout
      userEmail={user.email || ""}
      userName={profile?.full_name || ""}
      isAdmin={isAdmin}
      showIntegrations={canSeeIntegrations(isAdmin)}
      hasCompletedTour={profile?.has_completed_tour ?? false}
    >
      <SignupTracker />
      <TrialBanner />
      {sync && <SyncNotice {...sync} />}
      {children}
      <ReviewPrompt />
    </SidebarLayout>
  );
}
