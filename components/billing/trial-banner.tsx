"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { format } from "date-fns";
import { enUS } from "date-fns/locale";
import { Sparkles, X } from "lucide-react";
import { usePlan } from "@/lib/hooks/usePlan";
import { trialDaysLeft } from "@/lib/trial/trial-status";

const DISMISS_KEY = "zt-trial-banner-dismissed";

/**
 * T3.3b: aviso de los 7 días de ZenMode.
 * - Días 1–4: franja discreta con la fecha de fin (se puede cerrar por hoy).
 * - Día 5 (quedan 2 días) y día 7 (último día): aviso destacado.
 * Sin promesas de resultado: solo fecha, qué pasa al terminar y dónde ver los planes.
 */
export function TrialBanner() {
  const plan = usePlan();
  const pathname = usePathname();
  const [dismissedToday, setDismissedToday] = useState(true);

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    setDismissedToday(localStorage.getItem(DISMISS_KEY) === today);
  }, [today]);

  if (plan.loading || plan.status !== "on_trial" || !plan.currentPeriodEnd) return null;
  if (pathname.startsWith("/dashboard/billing") || pathname.startsWith("/dashboard/live-session")) return null;

  const daysLeft = trialDaysLeft(plan.currentPeriodEnd);
  if (daysLeft <= 0) return null;

  const urgent = daysLeft <= 2;
  if (!urgent && dismissedToday) return null;

  const endDate = format(new Date(plan.currentPeriodEnd), "MMMM d", { locale: enUS });
  const message = urgent
    ? daysLeft === 1
      ? `Your ZenMode trial ends in less than a day (${format(new Date(plan.currentPeriodEnd), "MMMM d, h:mm a", { locale: enUS })}).`
      : `Your ZenMode trial ends in ${daysLeft} days (${endDate}).`
    : `ZenMode is active until ${endDate}. No card needed.`;
  const detail = urgent
    ? "After that you move to the Free plan. Your accounts and trades stay."
    : "Try the Live Discipline Copilot, revenge trading alerts and the weekly AI report.";

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, today);
    setDismissedToday(true);
  }

  return (
    <div
      role="status"
      className={
        urgent
          ? "mb-4 flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center"
          : "mb-4 flex flex-col gap-3 rounded-xl border border-zen-forest/40 bg-zen-surface/60 px-4 py-3 sm:flex-row sm:items-center"
      }
    >
      <Sparkles className={urgent ? "h-5 w-5 shrink-0 text-amber-400" : "h-4 w-4 shrink-0 text-zen-caribbean-green"} />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-zen-anti-flash">{message}</p>
        <p className="text-zen-anti-flash/60">{detail}</p>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/dashboard/billing"
          className="rounded-lg bg-zen-caribbean-green px-4 py-2 text-sm font-semibold text-zen-rich-black transition-colors hover:bg-zen-mountain-meadow"
        >
          {urgent ? "Keep ZenMode" : "See plans"}
        </Link>
        {!urgent && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Hide for today"
            className="rounded-md p-1 text-zen-anti-flash/50 hover:text-zen-anti-flash"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
