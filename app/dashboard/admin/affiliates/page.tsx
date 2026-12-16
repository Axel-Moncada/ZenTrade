import { redirect } from "next/navigation";
import AffiliatesAdminPanel from "@/components/admin/affiliates-admin-panel";
import { isAdminSession } from "@/lib/affiliates/require-admin";
import { listAffiliates } from "@/lib/affiliates/list";

export default async function AffiliatesAdminPage() {
  if (!(await isAdminSession())) redirect("/dashboard");
  const affiliates = await listAffiliates();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zen-anti-flash">Affiliates</h1>
        <p className="mt-1 text-sm text-zen-text-muted">
          Partner links, signups and commissions. Applications from /partners arrive as pending.
        </p>
      </div>
      <AffiliatesAdminPanel affiliates={affiliates} />
    </div>
  );
}
