"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { KeyRound } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { useI18n } from "@/lib/i18n/context";

const COPY = {
  en: {
    back: "Back to log in",
    title: "Choose a new password",
    subtitle: "Use at least 6 characters. You'll stay signed in after saving it.",
    password: "New password",
    confirm: "Confirm new password",
    mismatch: "Passwords don't match",
    saving: "Saving...",
    save: "Save new password",
    error: "Could not update your password. Try again.",
    newLink: "Request a new link",
  },
  es: {
    back: "Volver a iniciar sesión",
    title: "Elige una nueva contraseña",
    subtitle: "Usa al menos 6 caracteres. Seguirás con la sesión iniciada al guardarla.",
    password: "Nueva contraseña",
    confirm: "Confirma la nueva contraseña",
    mismatch: "Las contraseñas no coinciden",
    saving: "Guardando...",
    save: "Guardar contraseña",
    error: "No pudimos actualizar tu contraseña. Inténtalo de nuevo.",
    newLink: "Pedir un enlace nuevo",
  },
} as const;

export default function ResetPasswordPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const c = COPY[locale];
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(c.mismatch);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data: { error?: string } = await res.json();
      if (!res.ok) {
        setExpired(res.status === 401);
        setError(data.error ?? c.error);
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(c.error);
      setLoading(false);
    }
  };

  const inputClass =
    "bg-zen-surface border-zen-border-soft text-zen-anti-flash placeholder:text-zen-text-muted focus:border-zen-caribbean-green";

  return (
    <AuthShell backHref="/login" backLabel={c.back} title={c.title} subtitle={c.subtitle}>
      {error && (
        <Alert className="mb-4 border-red-500/50 bg-red-500/10">
          <AlertDescription className="text-red-400">
            {error}{" "}
            {expired && (
              <Link href="/forgot-password" className="underline">
                {c.newLink}
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-password" className="text-zen-anti-flash">{c.password}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm-new-password" className="text-zen-anti-flash">{c.confirm}</Label>
          <Input
            id="confirm-new-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            disabled={loading}
            className={inputClass}
          />
        </div>
        <Button type="submit" variant="zenGreen" className="w-full" disabled={loading}>
          <KeyRound className="mr-2 h-4 w-4" />
          {loading ? c.saving : c.save}
        </Button>
      </form>
    </AuthShell>
  );
}
