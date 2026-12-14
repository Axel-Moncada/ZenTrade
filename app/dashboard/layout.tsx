import { createClient } from "@/lib/supabase/server";
import SignupTracker from "@/components/analytics/signup-tracker";
import { redirect } from "next/navigation";
import { SidebarLayout } from "@/components/dashboard/sidebar-layout";
import { ReviewPrompt } from "@/components/reviews/review-prompt";
import { TrialBanner } from "@/components/billing/trial-banner";

function isAdminEmail(email: string): boolean {
  const adminEmails = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(email.toLowerCase());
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
    .select("full_name, has_completed_tour")
    .eq("id", user.id)
    .single();

  return (
    <SidebarLayout
      userEmail={user.email || ""}
      userName={profile?.full_name || ""}
      isAdmin={!!user.email && isAdminEmail(user.email)}
      hasCompletedTour={profile?.has_completed_tour ?? false}
    >
      <SignupTracker />
      <TrialBanner />
      {children}
      <ReviewPrompt />
    </SidebarLayout>
  );
}
