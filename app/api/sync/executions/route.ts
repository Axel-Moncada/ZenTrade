import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { authenticateSync } from "@/lib/sync/tokens";
import { isOversizedBatch, syncPayloadSchema, toExecutionRows } from "@/lib/sync/payload";
import { MAX_EXECUTIONS_PER_REQUEST, MAX_SYNC_BODY_BYTES } from "@/lib/sync/rules";
import { GAP_GRACE_MS } from "@/lib/sync/build-trades";
import { syncUserTrades } from "@/lib/sync/sync-user";

const tooLarge = () =>
  NextResponse.json(
    { error: `Batch too large. Send up to ${MAX_EXECUTIONS_PER_REQUEST} executions and 256 KB per request.` },
    { status: 413 }
  );

/** POST: el Add-On envía ejecuciones. Reenviar el mismo lote no duplica nada. */
export async function POST(request: NextRequest) {
  const auth = await authenticateSync(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_SYNC_BODY_BYTES) return tooLarge();
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_SYNC_BODY_BYTES) return tooLarge();

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "The body is not valid JSON" }, { status: 422 });
  }
  if (isOversizedBatch(body)) return tooLarge();

  const parsed = syncPayloadSchema.safeParse(body);
  if (!parsed.success) {
    // `path` incluye el índice: el Add-On aparta esa ejecución y reenvía el resto
    const details = parsed.error.issues.slice(0, 20).map((i) => ({ path: i.path, message: i.message }));
    return NextResponse.json({ error: "Invalid data", details }, { status: 422 });
  }

  const rows = toExecutionRows(parsed.data);
  const { data, error } = await supabaseAdmin.rpc("ingest_broker_executions", {
    p_user_id: auth.userId,
    p_source: parsed.data.source,
    p_rows: rows,
  });
  if (error) {
    console.error("[sync] ingest_broker_executions:", error.message);
    return NextResponse.json({ error: "Could not save the executions" }, { status: 500 });
  }
  const accepted = Number(data ?? 0);

  try {
    const { pendingLink, heldForUpgrade, waiting } = await syncUserTrades(auth.userId);
    return NextResponse.json({
      accepted,
      duplicates: rows.length - accepted,
      pendingLink,
      heldForUpgrade,
      // El Add-On reenvía su última ejecución pasado este tiempo para completar el trade
      recheckInSeconds: waiting ? Math.ceil(GAP_GRACE_MS / 1000) + 5 : null,
    });
  } catch (e) {
    // Ya están guardadas; con un 500 el Add-On reintenta y el lote repetido vuelve a armar los trades
    console.error("[sync] error armando trades:", e);
    return NextResponse.json({ error: "Executions saved, but trades could not be built yet" }, { status: 500 });
  }
}
