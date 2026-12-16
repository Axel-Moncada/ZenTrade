import { Lock } from "lucide-react";
import { syncSource } from "@/lib/sync/rules";
import { formatSignedMoney } from "@/lib/utils/format-money";
import type { TradeWithInstrument } from "@/types/trades";

const join = (...values: (string | number | null | undefined)[]) =>
  values.filter((v) => v !== null && v !== undefined).join(" · ") || "—";

/** Datos de mercado de un trade sincronizado: vienen de la plataforma y no se editan. */
export function SyncedTradeFacts({ trade }: { trade: TradeWithInstrument }) {
  const name = syncSource(trade.source)?.name ?? "your platform";
  const facts: [string, string][] = [
    ["Instrument", trade.instrument.symbol],
    ["Long/Short", trade.side === "long" ? "LONG (Buy)" : "SHORT (Sell)"],
    ["Entry", join(trade.entry_time, trade.entry_price)],
    ["Exit", join(trade.exit_time, trade.exit_price)],
    ["Contracts", String(trade.contracts)],
    ["Result", formatSignedMoney(trade.result)],
    ["Commissions", formatSignedMoney(Math.abs(trade.commission ?? 0), { showPlus: false })],
  ];
  return (
    <div className="rounded-lg border border-zen-forest/40 p-3" title={`Imported from ${name} — not editable`}>
      <p className="mb-3 flex items-center gap-2 text-xs text-zen-anti-flash/60">
        <Lock className="h-3 w-3 shrink-0" />
        {`Imported from ${name} — not editable. You can still add your notes, emotions and screenshots.`}
      </p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-zen-anti-flash/60">{label}</dt>
            <dd className="font-semibold text-zen-anti-flash">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
