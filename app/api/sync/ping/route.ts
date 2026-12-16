import { NextResponse, type NextRequest } from "next/server";
import { authenticateSync } from "@/lib/sync/tokens";
import { getUserSyncAccess } from "@/lib/sync/sync-user";

/** GET: el botón "Test connection" del Add-On. */
export async function GET(request: NextRequest) {
  const auth = await authenticateSync(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { email, plan } = await getUserSyncAccess(auth.userId);
    return NextResponse.json({ ok: true, email, plan });
  } catch (e) {
    console.error("[sync] ping:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
