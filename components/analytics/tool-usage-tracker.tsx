"use client";

import { useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics/track";

/**
 * Envía `tool_used` una vez por visita, la primera vez que alguien usa la herramienta
 * (cambia un campo o hace clic en un botón o enlace dentro de ella). T2.6.
 */
export function ToolUsageTracker({ toolName, children }: { toolName: string; children: ReactNode }) {
  const sent = useRef(false);

  const markUsed = () => {
    if (sent.current) return;
    sent.current = true;
    track("tool_used", { tool_name: toolName });
  };

  return (
    <div
      onChangeCapture={markUsed}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) markUsed();
      }}
    >
      {children}
    </div>
  );
}
