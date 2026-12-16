import { syncSource } from "@/lib/sync/rules";

/** Marca los trades que llegaron por auto-sync. */
export function SourceBadge({ source }: { source: string | null | undefined }) {
  const platform = syncSource(source);
  if (!platform) return null;
  return (
    <span
      title={`Imported from ${platform.name}`}
      className="inline-flex items-center rounded border border-sky-400/40 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-sky-300"
    >
      {platform.short}
    </span>
  );
}
