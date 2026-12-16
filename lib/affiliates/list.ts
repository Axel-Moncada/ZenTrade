import { supabaseAdmin } from "@/lib/supabase/admin";

export interface AffiliateSummary {
  id: string;
  name: string;
  slug: string | null;
  email: string | null;
  paypal_email: string | null;
  channel_url: string | null;
  audience: string | null;
  status: "pending" | "active" | "paused";
  commission_percent: number;
  signups: number;
  payments: number;
  /** Comisiones sin anular, en centavos de USD */
  earned_cents: number;
}

type Row = Omit<AffiliateSummary, "signups" | "payments" | "earned_cents"> & {
  profiles: Array<{ count: number }>;
  affiliate_commissions: Array<{ commission_cents: number; status: string }>;
};

/** Solo servidor (admin): afiliados con registros y comisiones. */
export async function listAffiliates(): Promise<AffiliateSummary[]> {
  const { data, error } = await supabaseAdmin
    .from("affiliate_codes")
    .select(
      "id, name, slug, email, paypal_email, channel_url, audience, status, commission_percent, profiles!profiles_referred_by_fkey(count), affiliate_commissions(commission_cents, status)"
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  return (data as unknown as Row[]).map(({ profiles, affiliate_commissions, ...affiliate }) => {
    const valid = affiliate_commissions.filter((c) => c.status !== "void");
    return {
      ...affiliate,
      signups: profiles[0]?.count ?? 0,
      payments: valid.length,
      earned_cents: valid.reduce((sum, c) => sum + c.commission_cents, 0),
    };
  });
}
