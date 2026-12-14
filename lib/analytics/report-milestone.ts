"use client";

import { track } from "@/lib/analytics/track";

type Milestone = "first_login" | "account_created" | "first_trade";

/**
 * Pide al servidor marcar el hito y envía el evento solo si es la primera vez (T2.6).
 * Nunca lanza: la analítica no debe romper el flujo del usuario.
 */
export async function reportMilestone(event: Milestone, method?: "manual" | "import"): Promise<void> {
  try {
    const res = await fetch("/api/analytics/milestone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, method }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { fire?: boolean };
    if (data.fire) track(event, method ? { method } : {});
  } catch {
    // sin red o sin sesión: no se cuenta
  }
}
