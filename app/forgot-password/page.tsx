"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { useI18n } from "@/lib/i18n/context";

const COPY = {
  en: {
    back: "Back to log in",
    title: "Reset your password",
    subtitle: "Enter the email you signed up with and we'll send you a link to choose a new password.",
    sending: "Sending...",
    send: "Send reset link",
    sent: "If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.",
    error: "Could not send the email. Please try again.",
    remember: "Remembered it?",
    login: "Log in",
  },
  es: {
    back: "Volver a iniciar sesión",
    title: "Recupera tu contraseña",
    subtitle: "Escribe el email con el que te registraste y te enviaremos un enlace para elegir una nueva.",
    sending: "Enviando...",
    send: "Enviar enlace",
    sent: "Si existe una cuenta con ese email, el enlace va en camino. Revisa la bandeja de entrada y el spam.",
    error: "No pudimos enviar el email. Inténtalo de nuevo.",
    remember: "¿La recordaste?",
    login: "Inicia sesión",
  },
} as const;

export default function ForgotPasswordPage() {
  const { locale } = useI18n();
  const c = COPY[locale];
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data: { error?: string } = await res.json();
      if (!res.ok) {
        setError(data.error ?? c.error);
      } else {
        setSent(true);
      }
    } catch {
      setError(c.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell backHref="/login" backLabel={c.back} title={c.title} subtitle={c.subtitle}>
      {error && (
        <Alert className="mb-4 border-red-500/50 bg-red-500/10">
          <AlertDescription className="text-red-400">{error}</AlertDescription>
        </Alert>
      )}

      {sent ? (
        <Alert className="border-zen-caribbean-green/50 bg-zen-caribbean-green/10">
          <CheckCircle2 className="h-4 w-4 text-zen-caribbean-green" />
          <AlertDescription className="text-zen-anti-flash">{c.sent}</AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-zen-anti-flash">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              className="bg-zen-surface border-zen-border-soft text-zen-anti-flash placeholder:text-zen-text-muted focus:border-zen-caribbean-green"
            />
          </div>
          <Button type="submit" variant="zenGreen" className="w-full" disabled={loading}>
            <Mail className="mr-2 h-4 w-4" />
            {loading ? c.sending : c.send}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-zen-text-muted">
        {c.remember}{" "}
        <Link href="/login" className="text-zen-caribbean-green hover:underline">
          {c.login}
        </Link>
      </p>
    </AuthShell>
  );
}
