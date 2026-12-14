import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, Calendar, Target, DollarSign, Shield } from "lucide-react";
import PublicNavbar from "@/components/landing/public-navbar";
import PublicFooter from "@/components/landing/public-footer";
import CTAButton from "@/components/landing/cta-button";
import { createClient } from "@/lib/supabase/server";

const SITE_URL = "https://www.zen-trader.com";

export const metadata: Metadata = {
  title: "About ZenTrade — The AI Trading Journal Built for Prop Firm Traders",
  description:
    "ZenTrade was founded in 2024 by a futures trader because no trading journal was built around prop firm rules like consistency and trailing drawdown.",
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title: "About ZenTrade — Story, Mission and Founder",
    description:
      "The story behind ZenTrade, the AI trading journal built by a futures trader for traders working to pass prop firm evaluations.",
    type: "profile",
    url: `${SITE_URL}/about`,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      name: "About ZenTrade",
      url: `${SITE_URL}/about`,
      description:
        "ZenTrade is an AI trading journal founded in 2024. Built for futures traders working to pass evaluations at firms like Apex Trader Funding, Topstep, Lucid, Tradeify, MyFundedFutures and FTMO.",
      publisher: {
        "@type": "Organization",
        name: "ZenTrade",
        url: SITE_URL,
        foundingDate: "2024",
        foundingLocation: { "@type": "Place", name: "Colombia" },
      },
    },
    {
      "@type": "Person",
      name: "Axel Moncada",
      jobTitle: "Founder, ZenTrade",
      worksFor: { "@type": "Organization", name: "ZenTrade", url: SITE_URL },
      nationality: { "@type": "Country", name: "Colombia" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "About ZenTrade", item: `${SITE_URL}/about` },
      ],
    },
  ],
};

const VALUES = [
  {
    icon: Target,
    title: { en: "Built to get you funded" },
    desc: {
      en: "Every feature exists to help you pass evaluations and keep funded accounts. No bloat, no busywork.",
    },
  },
  {
    icon: DollarSign,
    title: { en: "Fair pricing" },
    desc: {
      en: "A free-forever plan and paid plans from $9/mo. Paying for evaluations is expensive enough.",
    },
  },
  {
    icon: Shield,
    title: { en: "Your data stays yours" },
    desc: {
      en: "Strict Row Level Security: no user can see another user's data. Your trading history is private.",
    },
  },
];

const TIMELINE = [
  {
    date: "2024",
    title: { en: "Development starts" },
    desc: {
      en: "First version of ZenTrade: manual trade logging, a core KPI dashboard and support for FTMO evaluations.",
    },
  },
  {
    date: { en: "Early 2025" },
    title: { en: "AI comes in" },
    desc: {
      en: "Revenge trading detection and the first automated weekly reports that analyze your trading patterns.",
    },
  },
  {
    date: "2026",
    title: { en: "Public launch" },
    desc: {
      en: "Open to everyone with 4 plans (Free to ZenMode), the Live Discipline Copilot and configurable evaluation rules for firms like Apex, Topstep, Lucid, Tradeify, MyFundedFutures and FTMO.",
    },
  },
];

function Bi({ text }: { text: string | { en: string } }) {
  return typeof text === "string" ? <>{text}</> : <>{text.en}</>;
}

export default async function AboutPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-zen-rich-black">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicNavbar isAuthenticated={!!user} />

      <main className="max-w-4xl mx-auto px-6 lg:px-8 pt-32 pb-24">

        {/* ── Header ── */}
        <div className="mb-16">
          <div className="flex items-center gap-4 mb-8">
            <div className="h-px flex-1 bg-zen-border-soft" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zen-caribbean-green px-1">
              {"About ZenTrade"}
            </span>
            <div className="h-px flex-1 bg-zen-border-soft" />
          </div>
          <h1 className="text-4xl lg:text-5xl font-bold text-zen-anti-flash leading-tight mb-6">
            {"Built by a trader,"}{" "}
            <span className="text-zen-caribbean-green">{"for traders"}</span>
          </h1>
          <p className="text-zen-anti-flash/60 text-lg leading-relaxed max-w-2xl">
            {"ZenTrade started in 2024 to fix a real problem: no trading journal was built around the rules prop firms actually grade you on."}
          </p>
        </div>

        {/* ── Origin story ── */}
        <section className="mb-16">
          <div className="bg-zen-surface border border-zen-border-soft rounded-2xl p-8 space-y-4">
            <h2 className="text-xl font-bold text-zen-anti-flash">
              {"The problem that started it"}
            </h2>
            <p className="text-zen-anti-flash/70 leading-relaxed">
              {"Trading futures in an Apex or TopStep evaluation takes more than a good strategy. The rules are strict: consistency score, trailing drawdown, max daily loss, profit target. You can hit your profit target and still fail because one day broke the consistency rule."}
            </p>
            <p className="text-zen-anti-flash/70 leading-relaxed">
              {"The popular tools, like TradeZella, Edgewonk and Tradervue, are general-purpose journals built for every kind of trader, not around evaluation rules. We wanted the metrics that decide whether you get funded front and center, all the time."}
            </p>
            <p className="text-zen-anti-flash/70 leading-relaxed">
              {"ZenTrade was built to close that gap: a trading journal designed from day one around the evaluation rules (consistency, trailing drawdown, daily loss) of firms like Apex Trader Funding, Topstep, Lucid, Tradeify, MyFundedFutures and FTMO, with AI that flags your costly patterns before they blow an evaluation."}
            </p>
          </div>
        </section>

        {/* ── Founder ── */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-zen-anti-flash mb-6">{"Founder"}</h2>
          <div className="bg-zen-surface border border-zen-border-soft rounded-2xl p-8">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="w-16 h-16 rounded-full bg-zen-caribbean-green/10 border border-zen-caribbean-green/30 flex items-center justify-center shrink-0">
                <span className="text-zen-caribbean-green text-2xl font-bold">A</span>
              </div>
              <div className="space-y-3">
                <div>
                  <h3 className="text-lg font-bold text-zen-anti-flash">Axel Moncada</h3>
                  <p className="text-sm text-zen-caribbean-green font-medium">{"Founder & CEO, ZenTrade"}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-zen-anti-flash/50">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Colombia
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {"Founded in 2024"}
                  </span>
                </div>
                <p className="text-zen-anti-flash/70 text-sm leading-relaxed">
                  {"CME futures trader focused on NQ and GC. He built ZenTrade after struggling firsthand to track prop firm evaluations with any precision, combining trading experience with product development."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Mission & values ── */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-zen-anti-flash mb-6">{"Mission and values"}</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {VALUES.map(({ icon: Icon, title, desc }) => (
              <div key={title.en} className="bg-zen-surface border border-zen-border-soft rounded-xl p-6">
                <div className="w-9 h-9 rounded-lg bg-zen-caribbean-green/10 flex items-center justify-center mb-4">
                  <Icon className="w-4.5 h-4.5 text-zen-caribbean-green" />
                </div>
                <h3 className="text-sm font-bold text-zen-anti-flash mb-2"><Bi text={title} /></h3>
                <p className="text-xs text-zen-anti-flash/60 leading-relaxed"><Bi text={desc} /></p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Timeline ── */}
        <section className="mb-16">
          <h2 className="text-xl font-bold text-zen-anti-flash mb-6">{"Our story"}</h2>
          <div className="space-y-0">
            {TIMELINE.map((item, i) => (
              <div key={i} className="flex gap-6 pb-8 last:pb-0">
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full bg-zen-caribbean-green shrink-0 mt-1" />
                  {i < TIMELINE.length - 1 && <div className="w-px flex-1 bg-zen-border-soft mt-2" />}
                </div>
                <div className="pb-2">
                  <span className="text-xs font-semibold text-zen-caribbean-green uppercase tracking-widest"><Bi text={item.date} /></span>
                  <h3 className="text-sm font-bold text-zen-anti-flash mt-1 mb-1"><Bi text={item.title} /></h3>
                  <p className="text-sm text-zen-anti-flash/60 leading-relaxed"><Bi text={item.desc} /></p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Contact ── */}
        <section className="mb-16">
          <div className="bg-zen-surface border border-zen-border-soft rounded-2xl p-8">
            <h2 className="text-lg font-bold text-zen-anti-flash mb-4">{"Contact"}</h2>
            <div className="space-y-2 text-sm text-zen-anti-flash/70">
              <p>{"Support and questions"}: <a href="mailto:support@zen-trader.com" className="text-zen-caribbean-green hover:underline">support@zen-trader.com</a></p>
              <p>{"Based in Colombia, available worldwide"}</p>
              <p>{"Platform"}: <a href={SITE_URL} className="text-zen-caribbean-green hover:underline">zen-trader.com</a></p>
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="text-center space-y-4">
          <h2 className="text-2xl font-bold text-zen-anti-flash">{"Ready to get funded?"}</h2>
          <p className="text-zen-anti-flash/60 text-sm">
            {"Create your free account and start logging your trades today. No credit card required."}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <CTAButton size="lg" />
            <Link href="/blog" className="text-sm text-zen-anti-flash/60 hover:text-zen-caribbean-green transition-colors flex items-center gap-1">
              {"Read the blog"} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
