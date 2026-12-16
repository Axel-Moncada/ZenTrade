import { isLiveSubscription } from '@/lib/trial/trial-status';
import { PARTNER_VARIANT } from '@/lib/affiliates/partner-access';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import BillingDashboard from '@/components/billing/billing-dashboard';

// ── Types exported for Client Component ──────────────────────────────────────

export type PlanConfig = {
  slug: string;
  name: string;
  price_monthly: number;
  price_annual: number;
  features: { en: string[] };
  highlight?: boolean;
  disabled?: boolean;
  badge?: { en: string };
};

export type ActiveSubscription = {
  plan_key: 'starter' | 'pro' | 'zenmode';
  status: string;
  billing_interval: 'monthly' | 'annual';
  current_period_end: string | null;
  customer_portal_url: string | null;
  /** ZenMode gratis de un afiliado: no tiene cobros ni se cancela */
  is_partner: boolean;
} | null;

// ── Plan config ───────────────────────────────────────────────────────────────

const PLAN_CONFIGS: PlanConfig[] = [
  {
    slug: 'starter',
    name: 'Starter',
    price_monthly: 9,
    price_annual:  84,
    badge: { en: 'Best to Start' },
    features: {
      en: [
        '2 trading accounts',
        'Unlimited manual trade logging',
        'Dashboard: win rate, P&L and drawdown in real time',
        'Monthly trade calendar',
        'CSV import: up to 30 trades/month',
        'CSV export of all your trades',
        'Per-account rule tracking (drawdown, daily limit)',
        'Email support',
      ],
    },
  },
  {
    slug: 'pro',
    name: 'Professional',
    price_monthly: 29,
    price_annual:  249,
    highlight: true,
    badge: { en: 'Most Popular' },
    features: {
      en: [
        'Unlimited accounts',
        'Unlimited CSV import (Rithmic, NinjaTrader, Tradovate)',
        'Full analytics dashboard: profit factor, R:R, consistency score',
        'Equity curve with drawdown limit overlay',
        'Emotion calendar with daily tags and notes',
        'Advanced filters by instrument, session, setup and emotion',
        'Structured trading plan per account',
        'Unlimited CSV, PDF and Excel export',
        'Priority support',
      ],
    },
  },
  {
    slug: 'zenmode',
    name: 'ZenMode',
    price_monthly: 59,
    price_annual:  499,
    badge: { en: 'For Serious Traders' },
    features: {
      en: [
        'Everything in Professional',
        'Live Discipline Copilot during your session',
        'ZenCoach, your AI trading coach (daily chat with full context)',
        'Log trades from a screenshot with ZenCoach',
        'Real-time revenge trading detection',
        'Weekly AI trading report',
        'Weekly Market Radar of high-impact events (AI)',
        'Dedicated support',
      ],
    },
  },
];

// ── Page ─────────────────────────────────────────────────────────────────────

interface PageProps {
  searchParams: Promise<{ success?: string; canceled?: string; subscription_id?: string }>;
}

export default async function BillingPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const params = await searchParams;

  const { data: latestSubscription } = await supabase
    .from('subscriptions')
    .select('plan_key, status, billing_interval, current_period_end, customer_portal_url, variant_id')
    .eq('user_id', user.id)
    .in('status', ['active', 'on_trial', 'past_due', 'cancelled'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  // Una prueba vencida o un plan cancelado cuyo período terminó ya no se muestra
  let subscription: ActiveSubscription = null;
  if (latestSubscription && isLiveSubscription(latestSubscription)) {
    const { variant_id, ...rest } = latestSubscription;
    subscription = { ...rest, is_partner: variant_id === PARTNER_VARIANT } as ActiveSubscription;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <BillingDashboard
        plans={PLAN_CONFIGS}
        subscription={subscription}
        successParam={params.success}
        canceledParam={params.canceled}
        paypalSubscriptionId={params.subscription_id}
      />
    </div>
  );
}
