"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const inputClass =
  "border-zen-border-soft bg-zen-surface text-zen-anti-flash placeholder:text-zen-text-muted focus:border-zen-caribbean-green";

const FIELDS = [
  { name: "name", label: "Name or channel name", type: "text", placeholder: "Jane Trades", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", placeholder: "you@email.com", autoComplete: "email" },
  { name: "channelUrl", label: "Link to your main channel", type: "url", placeholder: "https://youtube.com/@yourchannel", autoComplete: "url" },
  { name: "paypalEmail", label: "PayPal email for payouts", type: "email", placeholder: "you@email.com", autoComplete: "off" },
] as const;

export function PartnerForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setState("sending");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), acceptTerms: form.get("acceptTerms") === "on" }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not send your application. Please try again.");
      }
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection error. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-zen-caribbean-green/30 bg-zen-caribbean-green/10 p-6">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-zen-caribbean-green" />
        <p className="text-zen-anti-flash">
          Application received. We review each one by hand and will reply by email if it&apos;s a fit.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="relative space-y-5 overflow-hidden rounded-2xl border border-zen-border-soft bg-zen-surface/60 p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.name} className="space-y-2 text-sm font-medium text-zen-anti-flash">
            <span>{f.label}</span>
            <Input name={f.name} type={f.type} placeholder={f.placeholder} autoComplete={f.autoComplete} required className={inputClass} />
          </label>
        ))}
      </div>
      <label className="block space-y-2 text-sm font-medium text-zen-anti-flash">
        <span>Your audience: size, and what they trade</span>
        <textarea
          name="audience"
          required
          maxLength={1000}
          rows={3}
          placeholder="12k on YouTube, mostly MNQ traders taking evaluations"
          className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
        />
      </label>
      {/* Campo trampa para bots */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex items-start gap-3 text-sm text-zen-anti-flash/70">
        <input type="checkbox" name="acceptTerms" required className="mt-1 accent-zen-caribbean-green" />
        <span>
          I accept the{" "}
          <a href="#terms" className="text-zen-caribbean-green underline">
            program terms
          </a>
          , including disclosing my relationship with ZenTrade.
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <Button type="submit" variant="zenGreen" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Apply to the program"}
      </Button>
    </form>
  );
}
