"use client";

import { useEffect, useState } from "react";
import { REF_COOKIE } from "@/lib/affiliates/rules";

export interface Referral {
  name: string;
  trialDays: number;
}

let request: Promise<Referral | null> | null = null;

function loadReferral(): Promise<Referral | null> {
  request ??= fetch("/api/affiliate/ref")
    .then(async (res) => (res.ok ? ((await res.json()) as { referral: Referral | null }).referral : null))
    .catch(() => null);
  return request;
}

/** Afiliado que invitó a esta visita. Sin cookie zt_ref no hace ninguna petición. */
export function useReferral(): Referral | null {
  const [referral, setReferral] = useState<Referral | null>(null);
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${REF_COOKIE}=`))) return;
    let mounted = true;
    void loadReferral().then((r) => {
      if (mounted) setReferral(r);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return referral;
}
