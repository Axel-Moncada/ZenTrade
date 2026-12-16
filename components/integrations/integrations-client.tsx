"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Check, Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ADDON_DOWNLOAD } from "@/lib/sync/addon";
import { guessFirm, SYNC_ACCOUNT_LIMITS, SYNC_TRIAL_DAYS } from "@/lib/sync/rules";
import type { DetectedAccount, SyncStatus, SyncTokenInfo } from "@/lib/sync/status";

interface Props {
  status: SyncStatus;
  accounts: { id: string; name: string }[];
}

const POLL_MS = 10_000;
const POLL_LIMIT_MS = 15 * 60_000;
const COMING_SOON = ["MetaTrader 5", "Tradovate", "TopstepX"];
const NEW_ACCOUNT = "new";

const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true });

async function call(url: string, method: string, body?: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      method,
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (res.ok) return data;
    toast.error(typeof data.error === "string" ? data.error : "Something went wrong. Try again.");
  } catch {
    toast.error("Connection error. Try again.");
  }
  return null;
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zen-caribbean-green/20 text-sm font-bold text-zen-caribbean-green">
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <h3 className="pt-0.5 font-semibold text-zen-anti-flash">{title}</h3>
        {children}
      </div>
    </li>
  );
}

export function IntegrationsClient({ status, accounts }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState<SyncTokenInfo | null>(null);

  const { access, tokens, lastExecutionAt } = status;
  const connected = tokens.some((t) => t.last_used_at !== null);
  const hasUnlinked = status.accounts.some((a) => !a.account_id && !a.ignored);
  // Mientras el usuario instala y opera, la página se actualiza sola
  const waiting = tokens.length > 0 && (!connected || !lastExecutionAt);

  useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - started > POLL_LIMIT_MS) clearInterval(timer);
      else if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, router]);

  async function generate() {
    setBusy("token");
    const data = await call("/api/sync/tokens", "POST", {});
    if (typeof data?.token === "string") {
      setNewToken(data.token);
      setCopied(false);
      router.refresh();
    }
    setBusy(null);
  }

  async function copy() {
    if (!newToken) return;
    try {
      await navigator.clipboard.writeText(newToken);
      setCopied(true);
    } catch {
      toast.error("Could not copy. Select the token and copy it manually.");
    }
  }

  async function revoke(token: SyncTokenInfo) {
    setRevoking(null);
    setBusy(token.id);
    if (await call(`/api/sync/tokens/${token.id}`, "DELETE")) {
      if (newToken?.startsWith(token.token_prefix)) setNewToken(null);
      toast.success("Token revoked");
      router.refresh();
    }
    setBusy(null);
  }

  async function updateAccount(detected: DetectedAccount, body: { account_id: string | null } | { ignored: boolean }) {
    setBusy(detected.id);
    const data = await call(`/api/sync/accounts/${detected.id}`, "PATCH", body);
    if (data) {
      const created = Number(data.created ?? 0);
      toast.success(created > 0 ? `${created} trade${created === 1 ? "" : "s"} added to your journal` : "Saved");
      router.refresh();
    }
    setBusy(null);
  }

  function onSelect(detected: DetectedAccount, value: string) {
    if (value !== NEW_ACCOUNT) {
      void updateAccount(detected, { account_id: value || null });
      return;
    }
    const query = new URLSearchParams({ from: "integrations", name: detected.external_account });
    const firm = guessFirm(detected.external_account);
    if (firm) query.set("broker", firm);
    router.push(`/dashboard/accounts/new?${query}`);
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-zen-anti-flash">Integrations</h1>
        <p className="mt-2 text-zen-anti-flash/60">Connect your platform and let your trades log themselves.</p>
      </div>

      <section className="rounded-xl border border-zen-forest/40 bg-zen-surface/60 p-6">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-zen-anti-flash">NinjaTrader 8: Auto-sync</h2>
            <p className="mt-1 text-sm text-zen-anti-flash/60">
              Futures only. The add-on reads your executions. It never places or changes orders.
            </p>
          </div>
          <p
            suppressHydrationWarning
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              connected
                ? "border-zen-caribbean-green/40 bg-zen-caribbean-green/10 text-zen-caribbean-green"
                : "border-zen-forest/60 text-zen-anti-flash/60"
            }`}
          >
            {connected ? "Connected" : "Not connected"}
            {lastExecutionAt
              ? ` · last execution received ${ago(lastExecutionAt)}`
              : connected && " · no executions received yet"}
          </p>
        </div>

        <ol className="space-y-7">
          <Step n={1} title="Create your sync token">
            {newToken ? (
              <div className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <code className="min-w-0 flex-1 break-all rounded-lg border border-zen-caribbean-green/40 bg-zen-rich-black px-3 py-2 text-sm text-zen-anti-flash">
                    {newToken}
                  </code>
                  <Button onClick={copy} className="bg-zen-caribbean-green text-zen-rich-black hover:bg-zen-mountain-meadow">
                    {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <p className="text-sm text-amber-400">Copy it now: you won&apos;t see it again. Treat it like a password.</p>
              </div>
            ) : (
              <Button
                onClick={generate}
                disabled={busy !== null}
                className="bg-zen-caribbean-green text-zen-rich-black hover:bg-zen-mountain-meadow"
              >
                {busy === "token" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {tokens.length > 0 ? "Generate another token" : "Generate sync token"}
              </Button>
            )}
            {tokens.length > 0 && (
              <ul className="divide-y divide-zen-forest/30 rounded-lg border border-zen-forest/40">
                {tokens.map((token) => (
                  <li key={token.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 text-zen-anti-flash/70" suppressHydrationWarning>
                      <span className="font-mono text-zen-anti-flash">{token.token_prefix}…</span>
                      {token.last_used_at ? ` · used ${ago(token.last_used_at)}` : " · never used"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevoking(token)}
                      disabled={busy !== null}
                      className="font-semibold text-zen-danger hover:underline disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Step>

          <Step n={2} title="Install the add-on">
            {ADDON_DOWNLOAD ? (
              <>
                <a
                  href={ADDON_DOWNLOAD.href}
                  download
                  className="inline-flex items-center rounded-lg border border-zen-caribbean-green/40 px-4 py-2 text-sm font-semibold text-zen-caribbean-green hover:bg-zen-caribbean-green/10"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download add-on (v{ADDON_DOWNLOAD.version})
                </a>
                <p className="break-all font-mono text-xs text-zen-anti-flash/50">SHA-256: {ADDON_DOWNLOAD.sha256}</p>
              </>
            ) : (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
                Admin preview: the add-on file isn&apos;t published yet, so only admins can see this page.
              </p>
            )}
            <ul className="list-disc space-y-1 pl-5 text-sm text-zen-anti-flash/70">
              <li>Close your open positions first: NinjaTrader reloads its scripts during the install.</li>
              <li>
                In the NinjaTrader Control Center, go to <b>Tools → Import → NinjaScript Add-On</b> and choose the file you
                downloaded. Don&apos;t unzip it.
              </li>
            </ul>
          </Step>

          <Step n={3} title="Paste your token in NinjaTrader">
            <p className="text-sm text-zen-anti-flash/70">
              Go to <b>New → ZenTrade Sync</b>, paste the token and click <b>Test connection</b>. If you don&apos;t see the
              menu item, restart NinjaTrader.
            </p>
          </Step>

          <Step n={4} title="Choose where each account goes">
            <p className="text-sm text-zen-anti-flash/70">
              Your NinjaTrader accounts show up here after their first execution. You can try it with Sim101.
            </p>
            {status.accounts.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg border border-dashed border-zen-forest/60 px-3 py-4 text-sm text-zen-anti-flash/60">
                {waiting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                No accounts detected yet.
              </p>
            ) : (
              <ul className="divide-y divide-zen-forest/30 rounded-lg border border-zen-forest/40">
                {status.accounts.map((detected) => {
                  const taken = new Set(
                    status.accounts.filter((a) => a.id !== detected.id).map((a) => a.account_id)
                  );
                  return (
                    <li key={detected.id} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate font-semibold text-zen-anti-flash">{detected.external_account}</p>
                        <p className="text-zen-anti-flash/50">
                          {[detected.connection_name, detected.is_sim ? "Simulation" : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {detected.ignored ? (
                        <p className="text-sm text-zen-anti-flash/50">Ignored</p>
                      ) : (
                        <select
                          aria-label={`ZenTrade account for ${detected.external_account}`}
                          value={detected.account_id ?? ""}
                          disabled={busy !== null}
                          onChange={(e) => onSelect(detected, e.target.value)}
                          className="rounded-lg border border-zen-forest/60 bg-zen-dark-green px-3 py-2 text-sm text-zen-anti-flash disabled:opacity-50"
                        >
                          <option value="">Not linked</option>
                          {accounts
                            .filter((a) => !taken.has(a.id))
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          <option value={NEW_ACCOUNT}>+ Create a new account…</option>
                        </select>
                      )}
                      {!detected.account_id && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void updateAccount(detected, { ignored: !detected.ignored })}
                          className="text-sm text-zen-anti-flash/60 hover:text-zen-anti-flash hover:underline disabled:opacity-50"
                        >
                          {detected.ignored ? "Stop ignoring" : "Ignore"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {hasUnlinked && (
              <p className="text-sm text-amber-400">
                Executions from unlinked accounts are saved. They become trades when you link the account.
              </p>
            )}
          </Step>
        </ol>

        <div className="mt-7 space-y-2 border-t border-zen-forest/30 pt-5 text-sm text-zen-anti-flash/60">
          <p>
            A trade is logged when your position is back to flat. Results include commissions only if your NinjaTrader
            account has a commission template. Without one, NinjaTrader reports $0.
          </p>
          <p>
            {access.plan === "zenmode"
              ? "Your plan syncs unlimited accounts."
              : access.plan === "pro"
                ? `Your plan syncs up to ${SYNC_ACCOUNT_LIMITS.pro} accounts. ZenMode has no limit.`
                : `Free and Starter include ${SYNC_TRIAL_DAYS} days of auto-sync with 1 account, starting with your first execution. Professional syncs up to ${SYNC_ACCOUNT_LIMITS.pro} accounts and ZenMode has no limit.`}{" "}
            {access.plan !== "zenmode" && (
              <Link href="/dashboard/billing" className="font-semibold text-zen-caribbean-green hover:underline">
                See plans
              </Link>
            )}
          </p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {COMING_SOON.map((name) => (
          <div key={name} className="rounded-xl border border-zen-forest/30 bg-zen-surface/30 p-4">
            <p className="font-semibold text-zen-anti-flash/70">{name}</p>
            <p className="mt-1 text-xs text-zen-anti-flash/50">Coming soon</p>
          </div>
        ))}
      </section>

      <AlertDialog open={revoking !== null} onOpenChange={(open) => !open && setRevoking(null)}>
        <AlertDialogContent className="border-zen-forest/40 bg-zen-surface">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-zen-anti-flash">Revoke this token?</AlertDialogTitle>
            <AlertDialogDescription className="text-zen-anti-flash/70">
              The NinjaTrader that uses it will stop syncing until you paste a new token. Your trades stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-zen-forest/40 bg-zen-surface text-zen-anti-flash">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => revoking && void revoke(revoking)}
              className="bg-zen-danger text-white hover:bg-zen-danger/90"
            >
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
