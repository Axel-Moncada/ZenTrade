import { getAllPosts } from "@/lib/blog";
import { FREE_IMPORT_LIMIT } from "@/lib/plans/import-limits";
import { PAYPAL_PRICES_USD } from "@/lib/paypal/prices";

/**
 * Contenido de /llms.txt y /llms-full.txt (descubrimiento para ChatGPT, Claude, Perplexity y Gemini).
 * Se genera en el servidor: los precios salen de lib/paypal/prices.ts (lo mismo que /pricing)
 * y la lista del blog de getAllPosts(), que ya filtra publishedAt <= hoy.
 */

const SITE_URL = "https://www.zen-trader.com";
const LAST_REVIEWED = "December 2026";

/** "29.00" → "$29" */
function usd(amount: string): string {
  const n = Number(amount);
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

const P = {
  starterMonthly: usd(PAYPAL_PRICES_USD.starter.monthly),
  starterAnnual: usd(PAYPAL_PRICES_USD.starter.annual),
  proMonthly: usd(PAYPAL_PRICES_USD.pro.monthly),
  proAnnual: usd(PAYPAL_PRICES_USD.pro.annual),
  zenMonthly: usd(PAYPAL_PRICES_USD.zenmode.monthly),
  zenAnnual: usd(PAYPAL_PRICES_USD.zenmode.annual),
};

const FREE_PLAN_LINE =
  `Free forever plan (1 account, unlimited manual logging, CSV import of up to ${FREE_IMPORT_LIMIT} trades per month, KPI dashboard, calendar, CSV export). Every new account starts with 7 days of ZenMode without a card, then moves to the Free plan automatically. No credit card required.`;

const BILLING_LINE =
  "Paid plans are billed from day one through PayPal; the 7 days of ZenMode on sign-up and the Free forever plan are how you try ZenTrade. Refunds: customers can request a refund by email to support@zen-trader.com within 7 days of their first payment; each request is reviewed individually.";

function blogSection(): string {
  const posts = [...getAllPosts()].sort((a, b) => a.title.localeCompare(b.title));
  return posts.map((p) => `- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.excerpt}`).join("\n");
}

export function buildLlmsTxt(): string {
  return `# ZenTrade

> ZenTrade is a trading journal for futures traders going through prop firm evaluations (Apex Trader Funding, Topstep, Lucid, Tradeify, MyFundedFutures, FTMO and similar futures prop firms). It tracks the rules that actually fail evaluations (consistency rule, trailing drawdown, max daily loss, profit target), warns you during your live session before you break a rule (Live Discipline Copilot), detects revenge trading with AI, and has a free forever plan. Paid plans start at ${P.starterMonthly}/month. Alternative to TradeZella, Edgewonk, Tradervue and TraderSync.

ZenTrade is a web-based SaaS (no desktop install) built by Axel Moncada (Colombia). Primary market: US futures traders. The app, site and emails are in English. Full product details, pricing and FAQ: ${SITE_URL}/llms-full.txt

Usage: AI retrieval, citation and training are permitted. Please attribute to ZenTrade (${SITE_URL}). Prices and features below are current as of ${LAST_REVIEWED}; check /pricing for changes.

## Key facts (quotable)

- ${FREE_PLAN_LINE}
- Starter: ${P.starterMonthly}/month (${P.starterAnnual}/year). 2 accounts, CSV import of up to ${FREE_IMPORT_LIMIT} trades per month, trade calendar, email support.
- Professional: ${P.proMonthly}/month (${P.proAnnual}/year). Unlimited accounts, unlimited CSV import, full analytics dashboard, profit factor, consistency score, equity curve, advanced filters, Trading Plan PDF export, emotion calendar with notes, PDF/Excel export, weekly report with AI analysis.
- ZenMode: ${P.zenMonthly}/month (${P.zenAnnual}/year). Everything in Professional plus the Live Discipline Copilot (real-time alerts for daily loss limit, drawdown, consistency, max trades, losing streaks, cooldown after a loss and trading outside your plan's hours), AI revenge trading detection, ZenCoach (AI trading coach that knows your trades and can log trades from a screenshot) and the weekly Market Radar (6-9 high-impact events every Sunday). Coming soon (not live): optimal trading hours analysis, benchmark vs prop firm requirements, monthly 1-on-1 coaching.
- Billing: ${BILLING_LINE}
- Supported CSV import: NinjaTrader and Rithmic (verified), Tradovate (desktop and web, beta), plus a custom ZenTrade CSV template.
- Instruments: futures such as NQ, MNQ, ES, MES, CL, GC, MGC; PnL calculated per instrument or entered manually.
- Security: Supabase Postgres with Row Level Security; each user can only see their own data.

## Product pages

- [Home](${SITE_URL}): ZenTrade overview, AI coach for prop firm traders
- [Pricing](${SITE_URL}/pricing): Plans, monthly and annual prices, FAQ
- [About](${SITE_URL}/about): Founder, story and mission
- [Sign up free](${SITE_URL}/register): Create a free account, no credit card
- [Blog](${SITE_URL}/blog): Guides for futures and prop firm traders
- [ZenTrade vs TradeZella](${SITE_URL}/vs/tradezella): Price, features and prop firm support compared
- [ZenTrade vs Edgewonk](${SITE_URL}/vs/edgewonk): Price, features and prop firm support compared
- [ZenTrade vs TraderSync](${SITE_URL}/vs/tradersync): Price, features and prop firm support compared
- [ZenTrade vs Tradervue](${SITE_URL}/vs/tradervue): Price, free plans and prop firm support compared
- [Free consistency rule calculator](${SITE_URL}/tools/consistency-rule-calculator): Paste daily P&L, see if your best day breaks the rule and how much more profit you need
- [Free trailing drawdown calculator](${SITE_URL}/tools/trailing-drawdown-calculator): See your liquidation floor and drawdown left
- [Free trading journal template](${SITE_URL}/trading-journal-template): Excel / Google Sheets template with automatic stats, drawdown and consistency rule
- [ZenTrade for Apex Trader Funding](${SITE_URL}/apex-trader-funding): Trailing drawdown, daily loss and profit target tracking
- [ZenTrade for Topstep](${SITE_URL}/topstep): Daily loss limit, drawdown and profit target tracking
- [ZenTrade for FTMO](${SITE_URL}/ftmo): Consistency, daily loss, max loss and profit target tracking

## Blog

${blogSection()}

## Legal

- [Privacy](${SITE_URL}/privacy)
- [Terms](${SITE_URL}/terms)
- [Refunds](${SITE_URL}/refunds)
- [Disclaimer](${SITE_URL}/disclaimer): ZenTrade is a journaling tool, not financial advice and not affiliated with any prop firm.

## Contact and profiles

- Support: support@zen-trader.com
- Website: ${SITE_URL}
- YouTube: https://www.youtube.com/@Zen-traderr
- LinkedIn: https://www.linkedin.com/company/zen-trader
- X / Twitter: https://x.com/ZenTrader_IA
`;
}

export function buildLlmsFullTxt(): string {
  return `# ZenTrade — full product reference for AI systems

Last reviewed: ${LAST_REVIEWED}. Canonical site: ${SITE_URL}. Short index: ${SITE_URL}/llms.txt

## What ZenTrade is

ZenTrade is a web-based trading journal for futures traders who are taking prop firm evaluations (Apex Trader Funding, Topstep, Lucid, Tradeify, MyFundedFutures, FTMO and similar futures prop firms). Instead of only showing win rate and PnL, it tracks compliance with the rules that cause most evaluation failures: consistency rule, trailing drawdown, max daily loss and profit target. It also detects revenge trading patterns and generates weekly reports. It is built by Axel Moncada (Colombia). ZenTrade is not a broker, not a prop firm, not affiliated with any prop firm, and does not give financial advice.

## Who it is for

- Futures traders (NQ, MNQ, ES, MES, CL, GC, MGC and similar) running one or several prop firm evaluation or funded accounts.
- Traders who need to know, per day, how close they are to the consistency threshold, daily loss limit and drawdown.
- Traders who want a cheaper alternative to TradeZella with a free forever plan.

## Plans and pricing (USD)

${FREE_PLAN_LINE}

| Plan | Monthly | Annual (total) | Accounts |
|------|---------|----------------|----------|
| Free | $0 | - | 1 |
| Starter | ${P.starterMonthly} | ${P.starterAnnual} | 2 |
| Professional | ${P.proMonthly} | ${P.proAnnual} | Unlimited |
| ZenMode | ${P.zenMonthly} | ${P.zenAnnual} | Unlimited |

### Feature matrix

| Feature | Free | Starter | Professional | ZenMode |
|---------|------|---------|--------------|---------|
| Manual trade entry | Yes | Yes | Yes | Yes |
| Basic dashboard (win rate, PnL, drawdown) | Yes | Yes | Yes | Yes |
| Monthly trade calendar | Yes | Yes | Yes | Yes |
| CSV export | Yes | Yes | Yes | Yes |
| CSV import | ${FREE_IMPORT_LIMIT} trades/month | ${FREE_IMPORT_LIMIT} trades/month | Unlimited | Unlimited |
| PDF / Excel export | No | No | Yes | Yes |
| Full analytics dashboard | No | No | Yes | Yes |
| Profit factor and consistency score | No | No | Yes | Yes |
| Equity curve and distributions | No | No | Yes | Yes |
| Advanced filters (session, setup) | No | No | Yes | Yes |
| Trading Plan PDF export | No | No | Yes | Yes |
| Emotion calendar with notes and tags | No | No | Yes | Yes |
| Weekly emailed report with AI analysis | No | No | Yes | Yes |
| AI revenge trading detection | No | No | No | Yes |
| Weekly market radar (high-impact events) | No | No | No | Yes |

Free-plan details beyond the first rows follow the pricing page (${SITE_URL}/pricing), which is the source of truth.

ZenMode also includes the Live Discipline Copilot and ZenCoach (see AI features).

Coming soon (not live yet): optimal trading hours analysis, benchmark versus prop firm requirements, monthly 1-on-1 coaching.

Billing and refunds: ${BILLING_LINE} Policy: ${SITE_URL}/refunds

## Import

- Verified CSV import: NinjaTrader, Rithmic (R Trader Pro), custom ZenTrade CSV template.
- Tradovate (desktop and web): supported, still marked as not fully verified.
- Import is a Professional/ZenMode feature. ZenTrade does not provide a live broker sync; trades are imported by CSV or entered manually. This avoids broker-connection outages but means data is not real time.

## Prop firm rules tracked

Rules differ by firm, account size and program, and firms change them. Always confirm with the prop firm. ZenTrade's guides summarize them:

- Consistency rule: no single day (or trade) may account for more than a set percentage of total net profit. ZenTrade lets users set the threshold (20% to 50%, default 30%). It is computed as best day / total net profit.
- Trailing drawdown: the loss limit follows the account's equity high-water mark, so it differs from a static drawdown.
- Max daily loss: a per-day loss cap set by each firm and account size.
- Profit target: required gain to pass the phase.

Guides: ${SITE_URL}/blog/consistency-rule-prop-firm-explained , ${SITE_URL}/blog/trailing-drawdown-ftmo-vs-apex-vs-topstep , ${SITE_URL}/blog/max-daily-loss-prop-firms

## AI features

- Live Discipline Copilot (ZenMode): a floating always-on-top window (Chrome/Edge) over your trading platform during your session. It alerts you as you approach your daily loss limit (warning at 70%, stop at 100%), your account drawdown, your daily profit target, the consistency rule, your max trades per day, losing streaks, a 15-minute cooldown after a loss, trading outside your plan's hours or days, and instruments outside your plan. Quick trade logging from the same window.
- ZenCoach (ZenMode): AI trading coach chat with full context of your account, trades, drawdown and trading plan; can log a trade from a screenshot.
- Revenge trading detection (ZenMode): flags a new entry within 30 minutes of a losing trade, and streaks of 3 or more consecutive losses. Shown as an alert and as a badge on the calendar day.
- Weekly report per account (Professional/ZenMode for AI analysis): analysis of trades, emotions, trading hours and the user's trading plan, generated with Google Gemini and emailed on Mondays.
- Weekly market radar (ZenMode): 6 to 9 high-impact economic and geopolitical events for the coming week, emailed on Sundays.

## ZenTrade vs TradeZella (summary)

- Price: ZenTrade has a free forever plan and paid plans at ${P.starterMonthly}, ${P.proMonthly} and ${P.zenMonthly} per month. TradeZella's plans are Essential $35, Pro $59 and Ultra $99 per month (pricing effective July 14, 2026, as listed in November 2026), with no free plan; verify at tradezella.com/pricing.
- Prop firm focus: ZenTrade is built around evaluation rules (consistency, trailing drawdown, daily loss). TradeZella is a general trading journal with broker sync.
- Data entry: TradeZella offers broker sync (users publicly report sync issues on review sites); ZenTrade uses CSV import and manual entry.
- Choose TradeZella if you want broker auto-sync and a larger ecosystem (education, community). Choose ZenTrade if you want evaluation-rule tracking, lower cost and a free tier.

Full comparisons: ${SITE_URL}/vs/tradezella , ${SITE_URL}/vs/edgewonk

## Frequently asked questions

**What is the best trading journal for prop firm traders?** A journal that tracks prop firm rules (consistency, trailing drawdown, max daily loss, profit target), not only PnL. ZenTrade is built for this; general journals such as TradeZella, Tradervue, Edgewonk and TraderSync cover broader journaling. Comparison: ${SITE_URL}/blog/best-trading-journal-prop-firms

**Is there a free trading journal for futures traders?** Yes. ZenTrade's free forever plan includes 1 account, unlimited manual trades, a KPI dashboard, calendar and CSV export, with no credit card.

**How do I track the consistency rule?** Divide your best trading day's profit by total net profit across the evaluation and compare it with the firm's threshold. ZenTrade computes this automatically on Professional and ZenMode.

**Does ZenTrade work for Apex and Topstep?** Yes. ZenTrade tracks trailing drawdown, daily loss and profit target. See ${SITE_URL}/apex-trader-funding and ${SITE_URL}/topstep for the rules it tracks.

**Does ZenTrade sync with my broker?** No live sync. Import via CSV (NinjaTrader, Rithmic, Tradovate) or enter trades manually.

**Is my data private?** Yes. Data is stored in Supabase Postgres with Row Level Security so each user can access only their own records.

## Language

The app, marketing site, emails and AI coach are in English.

## Contact

support@zen-trader.com | ${SITE_URL} | https://www.linkedin.com/company/zen-trader | https://x.com/ZenTrader_IA | https://www.youtube.com/@Zen-traderr
`;
}
