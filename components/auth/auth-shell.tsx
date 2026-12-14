import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import logoZen from "@/data/assets/Logo-white.png";

interface AuthShellProps {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/** Marco visual compartido por las páginas de auth secundarias (recuperar y cambiar contraseña) */
export function AuthShell({ backHref, backLabel, title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative min-h-screen min-h-svh flex flex-col items-center justify-center">
      <div className="fixed inset-0 main-bg-login" />
      <div className="relative z-10 w-full max-w-lg mx-auto px-4 sm:px-6 py-8">
        <Link
          href={backHref}
          className="inline-flex items-center space-x-2 text-zen-anti-flash hover:text-zen-caribbean-green transition-colors mb-6 sm:mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </Link>
        <div className="bg-zen-surface-elevated rounded-3xl border border-zen-caribbean-green/30 shadow-[0px_0_100px_rgba(0,0,0,0.5)] p-5 sm:p-8">
          <div className="text-center mb-6">
            <Image src={logoZen} alt="ZenTrade" className="mx-auto mb-6 w-52 sm:w-64" />
            <h1 className="text-xl sm:text-2xl font-bold text-zen-anti-flash mb-2">{title}</h1>
            <p className="text-sm text-zen-text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
