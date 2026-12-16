import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { FREE_IMPORT_LIMIT } from "@/lib/plans/import-limits";
import { SYNC_TRIAL_REMINDER_DAYS } from "@/lib/sync/rules";
import type { SyncSummary } from "@/lib/sync/status";

/** Aviso de la prueba de auto-sync (Free y Starter). No se muestra en los demás planes. */
export function SyncNotice({ daysLeft, syncedTrades, heldExecutions }: SyncSummary) {
  if (daysLeft === null) return null;
  const ended = daysLeft <= 0;
  if (ended && heldExecutions === 0) return null;
  const urgent = ended || daysLeft <= SYNC_TRIAL_REMINDER_DAYS;
  const csv = `CSV import stays free, up to ${FREE_IMPORT_LIMIT} trades a month.`;

  return (
    <div
      role="status"
      className={`mb-4 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center ${
        urgent ? "border-amber-500/40 bg-amber-500/10" : "border-zen-forest/40 bg-zen-surface/60"
      }`}
    >
      <RefreshCw className={`h-4 w-4 shrink-0 ${urgent ? "text-amber-400" : "text-zen-caribbean-green"}`} />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-zen-anti-flash">
          {ended
            ? `${heldExecutions} NinjaTrader execution${heldExecutions === 1 ? " is" : "s are"} waiting. Unlock them with Professional.`
            : `Auto-sync trial: ${daysLeft} day${daysLeft === 1 ? "" : "s"} left · ${syncedTrades} trade${syncedTrades === 1 ? "" : "s"} logged automatically`}
        </p>
        {urgent && (
          <p className="text-zen-anti-flash/60">
            {ended
              ? `Your auto-sync trial ended. ${csv}`
              : `After that, new executions are saved but don't become trades until you upgrade. ${csv}`}
          </p>
        )}
      </div>
      <Link
        href={urgent ? "/dashboard/billing" : "/dashboard/integrations"}
        className={
          urgent
            ? "rounded-lg bg-zen-caribbean-green px-4 py-2 text-center text-sm font-semibold text-zen-rich-black transition-colors hover:bg-zen-mountain-meadow"
            : "text-sm font-semibold text-zen-caribbean-green hover:underline"
        }
      >
        {urgent ? "Keep auto-sync with Professional" : "Manage"}
      </Link>
    </div>
  );
}
