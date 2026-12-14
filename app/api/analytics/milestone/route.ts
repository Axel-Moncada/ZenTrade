import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { claimMilestone, milestoneSchema } from "@/lib/analytics/milestones";

/** POST { event, method? } → { fire } — true solo la primera vez que el usuario alcanza el hito. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = milestoneSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid event" }, { status: 400 });

  const fire = await claimMilestone(user.id, parsed.data.event);
  return NextResponse.json({ fire });
}
