import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/auth/is-admin";
import { canSeeIntegrations } from "@/lib/sync/addon";
import { getSyncStatus } from "@/lib/sync/status";
import { IntegrationsClient } from "@/components/integrations/integrations-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!canSeeIntegrations(isAdminEmail(user.email))) redirect("/dashboard");

  const [status, { data: accounts }] = await Promise.all([
    getSyncStatus(user.id),
    supabase.from("accounts").select("id, name").eq("user_id", user.id).order("name"),
  ]);
  return <IntegrationsClient status={status} accounts={(accounts ?? []) as { id: string; name: string }[]} />;
}
