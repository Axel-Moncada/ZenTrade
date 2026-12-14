"use client";

import { CheckCircle2, X, Clock } from "lucide-react";
import { FREE_IMPORT_LIMIT } from "@/lib/plans/import-limits";
import { useI18n } from "@/lib/i18n/context";

type CellValue = boolean | { en: string };

interface FeatureRow {
  label: { en: string };
  starter: CellValue;
  pro: CellValue;
  zenmode: CellValue;
  comingSoon?: boolean;
}

const UNLIMITED = { en: "Unlimited" };

const FEATURES: FeatureRow[] = [
  // ── Cuentas ──────────────────────────────────────────────────────────────
  { label: { en: "Trading accounts" }, starter: { en: "2" }, pro: UNLIMITED, zenmode: UNLIMITED },

  // ── Core ─────────────────────────────────────────────────────────────────
  { label: { en: "Manual trade logging" }, starter: true, pro: true, zenmode: true },
  { label: { en: "Core dashboard (win rate, P&L, DD)" }, starter: true, pro: true, zenmode: true },
  { label: { en: "Trade calendar" }, starter: true, pro: true, zenmode: true },
  { label: { en: "CSV export" }, starter: true, pro: true, zenmode: true },

  // ── Import & export avanzado ──────────────────────────────────────────────
  { label: { en: "CSV import" }, starter: { en: `${FREE_IMPORT_LIMIT} trades/mo` }, pro: UNLIMITED, zenmode: UNLIMITED },
  { label: { en: "Unlimited PDF / Excel export" }, starter: false, pro: true, zenmode: true },

  // ── Analytics ────────────────────────────────────────────────────────────
  { label: { en: "Full analytics dashboard" }, starter: false, pro: true, zenmode: true },
  { label: { en: "Profit factor and consistency score" }, starter: false, pro: true, zenmode: true },
  { label: { en: "Equity curve and distribution" }, starter: false, pro: true, zenmode: true },
  { label: { en: "Advanced filters (session, setup)" }, starter: false, pro: true, zenmode: true },

  // ── Prop Firm tools ───────────────────────────────────────────────────────
  { label: { en: "Trading plan PDF export" }, starter: false, pro: true, zenmode: true },
  { label: { en: "Calendar with emotion notes" }, starter: false, pro: true, zenmode: true },

  // ── ZenMode exclusivo ─────────────────────────────────────────────────────
  { label: { en: "Live Discipline Copilot" }, starter: false, pro: false, zenmode: true },
  { label: { en: "Revenge trading detection (AI)" }, starter: false, pro: false, zenmode: true },
  { label: { en: "ZenCoach AI trading coach" }, starter: false, pro: false, zenmode: true },
  { label: { en: "Automated weekly email report" }, starter: false, pro: false, zenmode: true },
  { label: { en: "Weekly Market Radar" }, starter: false, pro: false, zenmode: true },
  { label: { en: "Best trading hours analysis (AI)" }, starter: false, pro: false, zenmode: true, comingSoon: true },
  { label: { en: "Benchmark vs. prop firm rules" }, starter: false, pro: false, zenmode: true, comingSoon: true },
  { label: { en: "Monthly 1-on-1 coaching (30 min)" }, starter: false, pro: false, zenmode: true, comingSoon: true },

  // ── Soporte ───────────────────────────────────────────────────────────────
  { label: { en: "Email support" }, starter: true, pro: false, zenmode: false },
  { label: { en: "Priority support" }, starter: false, pro: true, zenmode: false },
  { label: { en: "Dedicated support" }, starter: false, pro: false, zenmode: true },
];

interface PlanFeaturesProps {
  /** Plan del usuario actual — resalta la columna correspondiente */
  highlightPlan?: "starter" | "pro" | "zenmode";
}

function FeatureCell({ value, comingSoon, locale }: { value: CellValue; comingSoon?: boolean; locale: "es" | "en" }) {
  if (typeof value === "object") {
    return <span className="text-sm font-medium text-zen-anti-flash">{value.en}</span>;
  }
  if (value && comingSoon) {
    return <Clock className="w-4 h-4 mx-auto" style={{ color: "#00C17C", opacity: 0.7 }} />;
  }
  return value ? (
    <CheckCircle2 className="w-4 h-4 mx-auto" style={{ color: "#00C17C" }} />
  ) : (
    <X className="w-4 h-4 mx-auto text-zen-anti-flash/20" />
  );
}

export function PlanFeatures({ highlightPlan }: PlanFeaturesProps) {
  const starterActive = highlightPlan === "starter";
  const proActive     = highlightPlan === "pro";
  const zenActive     = highlightPlan === "zenmode";
  const { locale } = useI18n();
  const perMonth = "USD/mo";

  const colStyle = (active: boolean) =>
    active ? { background: "rgba(0,193,124,0.08)" } : undefined;

  const cellStyle = (active: boolean) =>
    active ? { background: "rgba(0,193,124,0.04)" } : undefined;

  const headingColor = (active: boolean) =>
    active ? "text-zen-caribbean-green" : "text-zen-anti-flash/70";

  const subColor = (active: boolean) =>
    active ? "text-zen-anti-flash/60" : "text-zen-anti-flash/35";

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
      {/* Cabecera de columnas */}
      <div className="grid grid-cols-4 text-sm" style={{ background: "#001810" }}>
        <div className="px-4 py-3 text-zen-anti-flash/50 font-medium">{"Feature"}</div>

        {/* Starter */}
        <div className="px-4 py-3 text-center" style={colStyle(starterActive)}>
          <p className={`font-semibold text-sm ${headingColor(starterActive)}`}>Starter</p>
          <p className={`text-xs mt-0.5 ${subColor(starterActive)}`}>$9 {perMonth}</p>
        </div>

        {/* Professional */}
        <div className="px-4 py-3 text-center" style={colStyle(proActive)}>
          <p className={`font-semibold text-sm ${headingColor(proActive)}`}>Professional</p>
          <p className={`text-xs mt-0.5 ${subColor(proActive)}`}>$29 {perMonth}</p>
        </div>

        {/* ZenMode */}
        <div className="px-4 py-3 text-center" style={colStyle(zenActive)}>
          <p className={`font-semibold text-sm ${headingColor(zenActive)}`}>ZenMode</p>
          <p className={`text-xs mt-0.5 ${subColor(zenActive)}`}>$59 {perMonth}</p>
        </div>
      </div>

      {/* Filas */}
      {FEATURES.map((row, i) => (
        <div
          key={row.label.en}
          className="grid grid-cols-4 items-center"
          style={{
            borderTop: "1px solid rgba(255,255,255,0.04)",
            background: i % 2 === 0 ? "rgba(0,0,0,0.12)" : "transparent",
          }}
        >
          <div className="px-4 py-2.5 text-sm text-zen-anti-flash/60">
            {row.label.en}
            {row.comingSoon && (
              <span className="ml-1.5 text-[10px] uppercase tracking-wide text-zen-caribbean-green/70">
                {"Coming soon"}
              </span>
            )}
          </div>

          <div className="px-4 py-2.5 text-center" style={cellStyle(starterActive)}>
            <FeatureCell value={row.starter} locale={locale} />
          </div>

          <div className="px-4 py-2.5 text-center" style={cellStyle(proActive)}>
            <FeatureCell value={row.pro} locale={locale} />
          </div>

          <div className="px-4 py-2.5 text-center" style={cellStyle(zenActive)}>
            <FeatureCell value={row.zenmode} comingSoon={row.comingSoon} locale={locale} />
          </div>
        </div>
      ))}
    </div>
  );
}
