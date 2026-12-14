import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserPlan } from "@/lib/lemonsqueezy/get-user-plan";
import { getImportQuota } from "@/lib/plans/import-quota";

/** GET: cupo de import CSV del mes (limit/remaining en null = sin límite). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const plan = await getUserPlan(supabase, user.id);
  const quota = await getImportQuota(user.id, plan.planKey);
  return NextResponse.json({ plan: plan.planKey, ...quota });
}
