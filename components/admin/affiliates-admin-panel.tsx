"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AffiliateSummary } from "@/lib/affiliates/list";

const SITE = "https://www.zen-trader.com";
const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const ACCESS_NOTE: Record<string, string> = {
  granted: "Their account now has ZenMode.",
  no_account: "No account with that email yet: they get ZenMode when they sign up.",
  has_paid_plan: "They pay for a plan. Cancel it first if you want to give them ZenMode.",
  revoked: "Their link and partner ZenMode are off.",
  error: "The status was saved, but their ZenMode access was not updated. Check the logs.",
};

const STATUS_CLASS: Record<AffiliateSummary["status"], string> = {
  pending: "bg-amber-400/15 text-amber-400",
  active: "bg-zen-caribbean-green/15 text-zen-caribbean-green",
  paused: "bg-zen-anti-flash/10 text-zen-anti-flash/50",
};

const FIELDS = [
  { key: "name", label: "Public name (shown as “Invited by…”)", placeholder: "Jane Trades", type: "text", required: true },
  { key: "slug", label: "Link (?ref=)", placeholder: "jane-trades", type: "text", required: true },
  { key: "email", label: "Email of their ZenTrade account", placeholder: "jane@email.com", type: "email", required: true },
  { key: "paypal_email", label: "PayPal email (optional)", placeholder: "jane@paypal.com", type: "email", required: false },
  { key: "channel_url", label: "Channel (optional)", placeholder: "https://youtube.com/@jane", type: "url", required: false },
] as const;

const EMPTY = { name: "", slug: "", email: "", paypal_email: "", channel_url: "" };

export default function AffiliatesAdminPanel({ affiliates }: { affiliates: AffiliateSummary[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState<string | null>(null);

  async function send(url: string, method: "POST" | "PATCH", body: unknown, busyKey: string, done: string) {
    setBusy(busyKey);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { access?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Please try again");
      const notify = data.access === "error" ? toast.warning : toast.success;
      notify(done, { description: ACCESS_NOTE[data.access ?? ""] });
      router.refresh();
      return true;
    } catch (e) {
      toast.error("Could not save", { description: e instanceof Error ? e.message : "Please try again" });
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const ok = await send(
      "/api/admin/affiliates",
      "POST",
      { ...form, paypal_email: form.paypal_email.trim() || null, channel_url: form.channel_url.trim() || null },
      "create",
      `${form.name} is active`
    );
    if (ok) {
      setForm(EMPTY);
      setShowForm(false);
    }
  }

  async function copyLink(slug: string) {
    await navigator.clipboard.writeText(`${SITE}/?ref=${slug}`);
    toast.success("Link copied");
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="zenGreen" onClick={() => setShowForm((v) => !v)}>
          <Plus className="mr-2 h-4 w-4" />
          New affiliate
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-zen-forest/40 bg-zen-surface/60 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <label key={f.key} className="space-y-1.5 text-sm text-zen-anti-flash/70">
                <span>{f.label}</span>
                <Input
                  type={f.type}
                  required={f.required}
                  placeholder={f.placeholder}
                  value={form[f.key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  className="border-zen-forest/30 bg-zen-surface text-zen-anti-flash"
                />
              </label>
            ))}
          </div>
          <Button type="submit" variant="zenGreen" disabled={busy === "create"}>
            {busy === "create" ? "Creating…" : "Create and activate"}
          </Button>
        </form>
      )}

      {affiliates.length === 0 && (
        <p className="rounded-xl border border-zen-forest/30 bg-zen-surface/60 p-10 text-center text-zen-anti-flash/50">
          No affiliates yet.
        </p>
      )}

      {affiliates.map((a) => (
        <div
          key={a.id}
          className="flex flex-col gap-4 rounded-xl border border-zen-forest/30 bg-zen-surface/60 p-4 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-zen-anti-flash">{a.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_CLASS[a.status]}`}>{a.status}</span>
            </div>
            {a.slug && (
              <button
                type="button"
                onClick={() => copyLink(a.slug!)}
                className="flex items-center gap-1.5 font-mono text-xs text-zen-caribbean-green hover:underline"
              >
                ?ref={a.slug} <Copy className="h-3 w-3" aria-label="Copy link" />
              </button>
            )}
            <p className="break-words text-xs text-zen-anti-flash/50">
              {[a.email, a.paypal_email && `PayPal: ${a.paypal_email}`, a.channel_url].filter(Boolean).join(" · ")}
            </p>
            {a.audience && <p className="break-words text-xs text-zen-anti-flash/50">{a.audience}</p>}
          </div>
          <p className="text-sm text-zen-anti-flash/70">
            {a.signups} signups · {a.payments} payments · {usd(a.earned_cents)} in commissions ({a.commission_percent}%)
          </p>
          {a.slug && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy === a.id}
              onClick={() => {
                const next = a.status === "active" ? "paused" : "active";
                void send(`/api/admin/affiliates/${a.id}`, "PATCH", { status: next }, a.id, `${a.name} is ${next}`);
              }}
            >
              {a.status === "active" ? "Pause" : "Activate"}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
