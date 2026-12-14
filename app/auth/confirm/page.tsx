import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { emailLinkSchema, type EmailLinkType } from "@/lib/auth/email-link";

export const metadata: Metadata = {
  title: "Confirm | ZenTrade",
  robots: { index: false, follow: false },
};

/**
 * Paso intermedio de los enlaces de email (T2.1, 2026-12-14).
 * Los escáneres de correo (Outlook Safe Links, filtros corporativos) abren los enlaces
 * con GET antes que la persona. Si el GET canjeara el token, el escáner se quedaría con
 * la sesión y el usuario vería "link expired". Aquí el token solo se canjea con el POST
 * del botón, que los escáneres no envían.
 */
const COPY: Record<EmailLinkType, { title: string; subtitle: string; button: string }> = {
  signup: { title: "Confirm your email", subtitle: "One click and you're in your ZenTrade dashboard.", button: "Confirm my email" },
  email: { title: "Confirm your email", subtitle: "One click and you're in your ZenTrade dashboard.", button: "Confirm my email" },
  recovery: { title: "Reset your password", subtitle: "Continue to choose a new password.", button: "Continue" },
  email_change: { title: "Confirm your new email", subtitle: "Confirm the change to finish updating your account.", button: "Confirm new email" },
  invite: { title: "Accept your invite", subtitle: "Continue to set up your ZenTrade account.", button: "Accept invite" },
  magiclink: { title: "Sign in to ZenTrade", subtitle: "Continue to open your dashboard.", button: "Sign in" },
};

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ConfirmPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const parsed = emailLinkSchema.safeParse({
    token_hash: str(params.token_hash),
    type: str(params.type),
    next: str(params.next),
  });
  if (!parsed.success) redirect("/login?error=invalid_link");

  const { token_hash, type, next } = parsed.data;
  const c = COPY[type];

  return (
    <AuthShell backHref="/login" backLabel="Back to sign in" title={c.title} subtitle={c.subtitle}>
      <form method="POST" action="/api/auth/confirm" className="space-y-4">
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <button
          type="submit"
          className="w-full rounded-xl bg-zen-caribbean-green px-4 py-3 text-base font-semibold text-zen-rich-black transition-colors hover:bg-zen-caribbean-green/90"
        >
          {c.button}
        </button>
        <p className="text-center text-xs text-zen-text-muted">
          This extra step keeps email security scanners from using your link before you do.
        </p>
      </form>
    </AuthShell>
  );
}
