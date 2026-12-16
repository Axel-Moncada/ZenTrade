import type { Metadata } from "next";
import PublicNavbar from "@/components/landing/public-navbar";
import PublicFooter from "@/components/landing/public-footer";
import { PartnerForm } from "@/components/partners/partner-form";
import { createClient } from "@/lib/supabase/server";
import {
  COMMISSION_HOLD_DAYS,
  COMMISSION_MONTHS,
  COMMISSION_PERCENT,
  MIN_PAYOUT_USD,
  REFERRED_TRIAL_DAYS,
} from "@/lib/affiliates/rules";

const PAGE_URL = "https://www.zen-trader.com/partners";
const title = "ZenTrade Partner Program for Futures Trading Creators";
const description = `Earn ${COMMISSION_PERCENT}% of each payment for ${COMMISSION_MONTHS} months when your audience subscribes. New accounts get ${REFERRED_TRIAL_DAYS} days of ZenMode, no card needed.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: PAGE_URL },
  openGraph: { title, description, url: PAGE_URL, type: "website" },
};

const OFFER = [
  {
    title: `${COMMISSION_PERCENT}% for ${COMMISSION_MONTHS} months`,
    body: "You earn a share of each payment your referrals make, starting with their first one. Monthly and annual plans both count.",
  },
  {
    title: `${REFERRED_TRIAL_DAYS} days of ZenMode for your audience`,
    body: "New accounts from your link get it without a card. Afterwards they move to the Free plan and keep their data.",
  },
  {
    title: "ZenMode for you",
    body: "You get our top plan at no cost while you're an active partner, so you can show the real product.",
  },
];

const TERMS = [
  `Commission is ${COMMISSION_PERCENT}% of what each referred customer pays, for ${COMMISSION_MONTHS} months from their first payment.`,
  "Your link sets a 90-day cookie. If someone uses several partner links, the last one before they create their account counts.",
  `A commission becomes payable ${COMMISSION_HOLD_DAYS} days after the customer's payment. We pay by PayPal on the 5th of each month once you have at least $${MIN_PAYOUT_USD}.`,
  "If a payment is refunded or charged back, its commission is void.",
  "You must disclose the relationship clearly every time you mention ZenTrade, for example with “affiliate link” or “#ad”. The FTC requires it.",
  "You can't promise results, profits or passing an evaluation.",
  "You can't bid on the ZenTrade brand name in search ads.",
  "You can't refer yourself. We may void commissions and end the partnership in cases of fraud or self-referral.",
];

export default async function PartnersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-zen-rich-black">
      <PublicNavbar isAuthenticated={!!user} />
      <main className="mx-auto max-w-4xl space-y-16 px-6 pb-24 pt-32 lg:px-8">
        <header className="space-y-6">
          <h1 className="text-4xl font-bold leading-tight text-zen-anti-flash lg:text-5xl">
            Earn {COMMISSION_PERCENT}% when your audience subscribes to ZenTrade
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-zen-anti-flash/60">
            ZenTrade is a trading journal for futures traders taking prop firm evaluations. It tracks the consistency
            rule, trailing drawdown and daily loss limit on every account.
          </p>
          <a
            href="#apply"
            className="inline-block rounded-xl bg-zen-caribbean-green px-8 py-4 text-lg font-bold text-zen-rich-black transition-colors hover:bg-zen-mountain-meadow"
          >
            Apply to the program
          </a>
        </header>

        <section className="grid gap-8 sm:grid-cols-3">
          {OFFER.map((item) => (
            <div key={item.title} className="space-y-2 border-t border-zen-caribbean-green/40 pt-4">
              <h2 className="text-lg font-bold text-zen-anti-flash">{item.title}</h2>
              <p className="text-sm leading-relaxed text-zen-anti-flash/60">{item.body}</p>
            </div>
          ))}
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-zen-anti-flash">Who it&apos;s for</h2>
          <p className="max-w-2xl leading-relaxed text-zen-anti-flash/70">
            Creators who trade or teach futures and talk honestly about prop firm evaluations, losing days included.
            Small channels are welcome. It isn&apos;t a fit for signal sellers or channels that promise income.
          </p>
        </section>

        <section id="apply" className="scroll-mt-28 space-y-6">
          <h2 className="text-2xl font-bold text-zen-anti-flash">Apply</h2>
          <PartnerForm />
        </section>

        <section id="terms" className="scroll-mt-28 space-y-4">
          <h2 className="text-2xl font-bold text-zen-anti-flash">Program terms</h2>
          <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed text-zen-anti-flash/70">
            {TERMS.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
          <p className="text-sm text-zen-anti-flash/60">
            Questions? Email{" "}
            <a href="mailto:support@zen-trader.com" className="text-zen-caribbean-green hover:underline">
              support@zen-trader.com
            </a>
            .
          </p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
