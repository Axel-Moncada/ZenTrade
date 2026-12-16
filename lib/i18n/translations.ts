/** El producto es solo inglés (2026-12-14). */
export type Locale = 'en';

const translations = {
  en: {
    // ── Sidebar ──────────────────────────────────────────────
    nav: {
      dashboard: 'Dashboard',
      accounts: 'Accounts',
      withdrawals: 'Withdrawals',
      calendar: 'Calendar',
      trades: 'Trades',
      tradingPlan: 'Trading Plan',
      liveSession: 'Live Session',
      profile: 'Profile',
      backtesting: 'Backtesting',
      integrations: 'Integrations',
      billing: 'Billing',
      admin: 'Admin',
    },
    sidebar: {
      user: 'User',
      language: 'Language',
    },

    // ── Común ────────────────────────────────────────────────
    common: {
      loading: 'Loading...',
      error: 'Error',
      retry: 'Retry',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      create: 'Create',
      confirm: 'Confirm',
      back: 'Back',
      export: 'Export',
      import: 'Import',
      search: 'Search',
      filter: 'Filter',
      all: 'All',
      yes: 'Yes',
      no: 'No',
    },

    // ── Dashboard page ───────────────────────────────────────
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Performance analysis',
      noAccounts: 'No accounts yet',
      noAccountsDesc: 'Create your first trading account to start tracking your performance.',
      createFirst: 'Create first account',
      pnlTotal: 'Total P&L',
      winRate: 'Win Rate',
      streak: 'Streak',
      bestDay: 'Best Day',
      worstDay: 'Worst Day',
      bestDayAlert: (pct: string) => `Best day = ${pct}% of total`,
      winners: 'winners',
      ops: 'ops',
      lastDays: (n: number) => `Last ${n} days`,
    },

    // ── Accounts page ────────────────────────────────────────
    accounts: {
      title: 'Accounts',
      subtitle: 'Manage your trading accounts',
      loadingAccounts: 'Loading accounts...',
      loadError: 'Error loading accounts',
      loadErrorGeneric: 'Error loading',
      noAccounts: 'No accounts yet',
      noAccountsDesc: 'Start by creating your first trading account to record your trades.',
      newAccount: 'New Account',
      createFirst: 'Create First Account',
    },

    // ── Trades page ──────────────────────────────────────────
    trades: {
      title: 'Trade History',
      subtitle: 'View and manage all your trades',
      importBtn: 'Import',
      exportBtn: 'Export CSV',
      newTrade: 'New trade',
      totalTrades: 'Total trades',
      winners: 'Winners',
      losers: 'Losers',
      totalPnl: 'Total P&L',
      loading: 'Loading...',
      selectedInfo: (n: number) => `${n} trade(s) selected`,
      deselectAll: 'Deselect all',
      deleteSelected: 'Delete selected',
      deleting: 'Deleting...',
      confirmDelete: (n: number) => `Are you sure you want to delete ${n} trade(s)? This action cannot be undone.`,
      deleteSuccess: (n: number) => `${n} trade(s) deleted successfully`,
      deleteError: 'An error occurred while deleting trades',
      prevPage: 'Previous',
      nextPage: 'Next',
      page: (cur: number, total: number) => `Page ${cur} of ${total}`,
    },

    // ── Calendar page ────────────────────────────────────────
    calendar: {
      title: 'Calendar',
      subtitle: 'Daily trading history',
      loadError: 'Error loading accounts',
      loadSummariesError: 'Error loading summaries',
      saveNotesError: 'Error saving notes',
      connectionError: 'Connection error',
      noAccounts: 'No accounts yet',
      noAccountsDesc: 'Create an account to start recording your trading days.',
      retry: 'Retry',
    },

    // ── Profile page ─────────────────────────────────────────
    profile: {
      title: 'Profile',
      subtitle: 'Manage your personal information and preferences',
      memberSince: 'Member since',
      editProfile: 'Edit',
      saveChanges: 'Save changes',
      saveSuccess: 'Changes saved successfully',
      saveError: 'Error saving changes',
      fullName: 'Full name',
      timezone: 'Timezone',
      currency: 'Currency',
      membership: 'Membership',
      planCurrentBadge: 'Current',
      planLockedLabel: 'Locked',
      planComingSoon: 'Coming Soon',
      planUpgradePro: 'Upgrade to Pro',
      planFreeName: 'Free',
      planFreePrice: 'Free',
      planFreeDesc: 'To start your trading journal',
      planFreeFeatures: ['1 trading account', 'Manual trade logging', 'Basic dashboard', 'CSV export'],
      planFreeCtaLabel: 'Current plan',
      planStarterName: 'Starter',
      planStarterPrice: '$9 USD/mo',
      planStarterDesc: 'For traders who want a serious journal',
      planStarterFeatures: ['2 trading accounts', 'Unlimited manual logging', 'CSV import (30 trades/mo)', 'Basic dashboard', 'CSV export'],
      planStarterCtaLabel: 'Upgrade to Starter',
      planProName: 'Professional',
      planProPrice: '$29 USD/mo',
      planProDesc: 'Everything you need to be profitable',
      planProFeatures: ['Unlimited accounts', 'Unlimited CSV import', 'Full analytical dashboard', 'Trading Plan PDF export'],
      planProCtaLabel: 'Upgrade to Professional',
      planMaxName: 'ZenMode',
      planMaxPrice: '$59 USD/mo',
      planMaxDesc: 'The highest level with AI and automation',
      planMaxFeatures: ['Everything in Professional +', 'Revenge trading detection', 'Weekly email reports', 'Live Discipline Copilot'],
      planMaxCtaLabel: 'Get ZenMode',
      upgradePlan: 'Upgrade plan',
      session: 'Active session',
      signOut: 'Sign out',
    },

    // ── Trading Plan page ────────────────────────────────────
    tradingPlan: {
      title: 'Trading Plan',
      subtitle: 'Define your trading rules and goals',
      noPlan: 'No active plan',
      noPlanDesc: 'Create a trading plan to define your rules and objectives.',
      createPlan: 'Create Plan',
      editPlan: 'Edit Plan',
      exportPdf: 'Export PDF',
      activeSince: 'Active since',
      riskPerTrade: 'Risk per trade',
      maxDrawdown: 'Max drawdown',
      dailyTarget: 'Daily target',
    },

    // ── Withdrawals page ─────────────────────────────────────
    withdrawals: {
      title: 'Withdrawals',
      subtitle: 'Manage withdrawals from live accounts. You can only withdraw when your balance exceeds 30% of the initial balance.',
      totalWithdrawn: 'Total Withdrawn',
      completed: 'Completed Withdrawals',
      lastWithdrawal: 'Last Withdrawal',
      noLiveAccounts: 'No live accounts',
      noLiveAccountsDesc: 'Withdrawals are only available for LIVE account types',
      liveAccounts: (n: number) => `Live Accounts (${n})`,
      recentWithdrawals: 'Recent Withdrawals',
      statusCompleted: 'Completed',
      statusPending: 'Pending',
      statusCancelled: 'Cancelled',
      loading: 'Loading withdrawals...',
    },

    // ── Landing page ─────────────────────────────────────────
    landing: {
      // navbar
      features: 'Features',
      pricing: 'Pricing',
      faq: 'FAQ',
      signIn: 'Sign In',
      tryFree: 'Start Free',
      goToDashboard: 'Go to Dashboard',
      // cta buttons
      ctaPrimary: 'Start Free',
      ctaSecondary: 'Create Free Account',
      // hero
      heroBadge: 'The AI Trading Journal Built for Prop Firm Traders',
      heroHeadline1: 'Your AI Coach.',
      heroHeadline2: 'Your Prop Firm Edge.',
      heroDescriptor: "ZenTrade's AI watches your patterns, flags revenge trading in real time, and sends you a weekly performance breakdown — so the next evaluation is the last one you need.",
      heroSubPrefix: 'Most traders who fail prop firm evaluations aren\'t bad at trading. They\'re making the same 2–3 mistakes on repeat, and they have no system that shows them which ones. ',
      heroSubHighlight: 'ZenTrade is that system',
      heroSubSuffix: ' — AI-powered, built for futures, free to start.',
      heroProof1: 'Revenge Trading AI Detection',
      heroProof2: 'Weekly AI Performance Report',
      heroProof3: 'Market Radar — Every Sunday',
      heroProof4: 'Apex · Topstep · Lucid · Tradeify · MyFundedFutures · FTMO',
      heroSeePlans: 'See Plans',
      heroStat1Value: '3',
      heroStat1Label: 'AI-powered analysis tools',
      heroStat2Value: '$0',
      heroStat2Label: 'To start — no card required',
      heroCtaMicrocopy: 'No card required — free plan forever, upgrade anytime',
      heroMiniTestimonial: '',
      heroMiniTestimonialAuthor: '',
      // ai features section
      aiSectionBadge: 'AI-Powered · Built on Gemini 2.5',
      aiSectionTitle1: 'The AI That Trades',
      aiSectionTitle2: 'Alongside You',
      aiSectionSubtitle: "ZenTrade doesn't just log your trades. It reads your patterns — emotional, behavioral, time-based — and tells you what your P&L can't tell you on its own.",
      aiSectionCta: 'Weekly Reports are included in Professional. The full AI stack — in ZenMode.',
      aiSectionCtaButton: 'See ZenMode Plans',
      aiFeatures: [
        {
          badge: 'ZenMode · Professional',
          title: 'Your Monday Edge Brief',
          description: 'Every Monday morning, Gemini analyzes your previous week: peak performance hours, emotional states tied to losses, how close you were to breaching prop firm rules, and one specific fix for the coming week. Not a generic summary — a pre-market briefing written for your trades, not a template.',
          icon: 'report',
          highlight: false,
        },
        {
          badge: 'ZenMode Exclusive',
          title: 'Sunday Market Radar',
          description: 'Every Sunday evening, ZenTrade\'s AI scans global news using Google Search and delivers 6–9 high-impact events for the coming week — CPI, FOMC, earnings, geopolitical risks — each mapped to your instruments. NQ, ES, CL, GC. You open Monday knowing what to watch. No other trading journal does this.',
          icon: 'radar',
          highlight: true,
        },
        {
          badge: 'ZenMode',
          title: 'AI Revenge Guard',
          description: 'You took a loss. Ten minutes later you were back in the market — bigger size, no setup, just adrenaline. ZenTrade flags every trade entered within 30 minutes of a loss and surfaces consecutive losing streaks before they become a blown evaluation. One alert per session can be the difference between passing and resetting.',
          icon: 'guard',
          highlight: false,
        },
      ],
      // problem section
      problemTitle: '90% Don\'t Fail Because of Their Strategy',
      problemSubtitle: 'They fail because of a lack of discipline, because they don\'t know their own error patterns, and because they make emotional decisions that destroy weeks of work in minutes.',
      problemEmphasis: 'You can\'t fix what you can\'t see. Without a journal, you\'re trading blind.',
      problemPoints: [
        { title: 'Silent Revenge Trading', description: 'After a loss, you re-enter too fast, with bigger size, trying to recover. It doesn\'t feel like revenge trading. But the numbers know.' },
        { title: 'Rules That Only Exist on Paper', description: 'You have a trading plan. But when the market moves against you, the rules disappear. Without an objective record, there\'s no accountability.' },
        { title: 'Evaluations That Keep Repeating', description: 'You hit the profit target and get rejected for consistency. Or you breach the max daily loss on your worst day. The prop firm has the data. You don\'t.' },
      ],
      // solution section
      solutionTitle1: 'A Journal That Works',
      solutionTitle2: 'With You and For You',
      solutionSubtitle: 'ZenTrade is not just a trade log. It\'s a continuous improvement system that combines your trade history with AI analysis to show you exactly what\'s holding back your progress.',
      solutionItems: [
        'Log every trade with notes, emotions, and market context',
        'The AI detects your error patterns before they cost you another evaluation',
        'Complete dashboard: profit factor, consistency score, equity curve',
        'Digital trading plan with PDF export for prop firms',
      ],
      solutionTestimonial: 'Your journal shows you which hours, setups and emotions cost you money, so you fix the pattern before it costs you another evaluation.',
      solutionTestimonialAuthor: '',
      // features section
      featuresTitle1: 'Everything You Need To',
      featuresTitle2: 'Become a Consistent Trader',
      featuresSubtitle: 'Every feature was built with the trader who wants to pass a prop firm evaluation or scale a live account in mind — no guessing, no improvising.',
      featuresBottomTitle: 'Compatible With Your Trading Platform',
      featuresBottomSubtitle: 'Import from NinjaTrader, Rithmic, Tradovate, or any platform with our CSV template',
      featuresList: [
        { title: 'AI-Powered Multi-Account Journal', description: 'Manage your evaluation accounts (FTMO, Apex, TopStep) and your live accounts in one place. The AI analyzes your patterns across all of them.' },
        { title: 'Discipline Dashboard', description: 'Win rate, profit factor, consistency score and drawdown in real time. Not just to know where you stand — but to know why.' },
        { title: 'Automatic CSV Import', description: 'Load your trade history from NinjaTrader, Rithmic or Tradovate in seconds. No copy-paste, no spreadsheets.' },
        { title: 'Trading Plan With Measurable Rules', description: 'Set your max daily loss, position size, and entry rules. Export as a professional PDF. Compare your rules against your actual trades.' },
        { title: 'Emotional Calendar', description: 'Tag each day with your emotional state and session type. Over time, the AI identifies when you trade best — and when you should step away.' },
      ],
      // benefits section
      benefitsTitle1: 'Stop Guessing Why',
      benefitsTitle2: 'You Keep Losing Evaluations',
      benefitsSubtitle: "The gap between traders who pass evaluations and traders who keep paying for them isn't strategy — it's visibility. ZenTrade gives you AI-level visibility into your own behavior. Revenge trading, bad hours, broken rules, emotional patterns. Visible. Actionable. Fixed.",
      benefitsList: [
        { title: 'AI Catches Revenge Trades', description: 'The AI flags entries made within 30 minutes of a loss, or after 3+ consecutive losers. One real-time alert can save a $150 reset fee and a month of work.' },
        { title: 'Know Your Actual Edge', description: 'Your dashboard shows PnL by hour, instrument, and session. Most traders discover they have one profitable 2-hour window — and they\'ve been losing money outside of it.' },
        { title: 'Every Account. One Dashboard.', description: 'Evaluation accounts (FTMO, Apex, TopStep), funded accounts, and live accounts — tracked separately, seen together. Consistency rules per account, not combined.' },
        { title: 'Prop Firm-Ready Documentation', description: 'Consistency score, equity curve, max drawdown — visible in real time, exportable as PDF. The exact evidence prop firms look for, organized before they ask.' },
      ],
      // pricing section
      pricingBadge: 'Transparent Pricing',
      pricingTitle1: 'A Plan For',
      pricingTitle2: 'Every Stage',
      pricingSubtitle: 'No surprises. No long-term contracts. Cancel anytime. Start on the Free plan, no card needed.',
      pricingBillingMonthly: 'Monthly billing • Cancel anytime',
      pricingBillingAnnual: 'Billed annually • Cancel anytime',
      pricingToggleMonthly: 'Monthly',
      pricingToggleAnnual: 'Annual',
      pricingAnnualBadge: 'Save up to 28%',
      pricingAnnualNote: '/mo · billed annually',
      pricingAnnualSaveLabel: 'Save',
      pricingAnnualSaveYear: '/year',
      // backward compat
      pricingBilling: 'Monthly billing • Cancel anytime',
      pricingFaqTitle: 'Questions about the plans?',
      pricingFaq: [
        { title: 'Can I change plans?', description: 'Yes, upgrade or downgrade at any time. Changes take effect on your next billing cycle.' },
        { title: 'Can I try it for free?', description: 'Yes. The Free plan is free forever and requires no credit card.' },
        { title: 'What does the Free plan include?', description: '1 account, unlimited manual logging, KPI dashboard and calendar. Upgrade whenever you need more.' },
        { title: 'How does the AI work in ZenMode?', description: 'It analyzes your trading patterns session by session. It alerts you when it detects revenge trading, when your consistency score is at risk, and generates a weekly report with emotional and performance analysis.' },
      ],
      pricingGuarantee: '7-Day Refund Window',
      pricingGuaranteeDesc: 'Not the right fit? Email us within 7 days of your first payment to request a refund. Every request is reviewed personally.',
      pricingTiers: [
        {
          name: 'ZenMode', price: 59, priceAnnual: 42, saveAnnual: 209, period: 'USD/mo',
          description: 'Revenge Trading AI · Weekly Performance Report · Sunday Market Radar — the full AI stack for serious evaluation traders',
          badge: 'Full AI Stack',
          comingSoon: false,
          features: ['Everything in Professional +', 'Live Discipline Copilot: alerts before you break your daily loss limit or drawdown', 'Revenge trading detection (AI)', 'ZenCoach: your AI trading coach', 'Automated weekly report with emotional analysis (AI)', 'Sunday Market Radar — 6–9 high-impact events (AI)', 'Dedicated support'],
          cta: 'Start Free',
        },
        {
          name: 'Professional', price: 29, priceAnnual: 21, saveAnnual: 99, period: 'USD/mo',
          description: 'The complete system for traders serious about their discipline and evaluations',
          badge: 'Most Popular',
          features: ['Unlimited accounts (evaluation, funded and personal)', 'Auto CSV import (Rithmic, NinjaTrader, Tradovate)', 'Full analytical dashboard with all KPIs', 'Digital Trading Plan exportable as PDF', 'Calendar with emotional notes and setup tags', 'Advanced filters by instrument, session, setup', 'Profit factor, consistency score and equity curve', 'Unlimited CSV/PDF/Excel export', 'Priority support'],
          cta: 'Start Free',
          highlight: true,
        },
        {
          name: 'Starter', price: 9, priceAnnual: 7, saveAnnual: 24, period: 'USD/mo',
          description: 'Start logging, measuring and understanding your trading today',
          badge: 'Ideal to Start',
          features: ['2 Trading Accounts', 'Unlimited manual trade logging', 'CSV import: up to 30 trades/month', 'Basic dashboard: Win Rate, PnL, Drawdown', 'Trade calendar', 'CSV export', 'Email support'],
          cta: 'Get Started',
        },
      ],
      // FAQ section
      faqBadge: 'Frequently Asked Questions',
      faqTitle1: 'Everything You Need',
      faqTitle2: 'To Know',
      faqSubtitle: 'If you have more questions, write to us at support@zen-trader.com and we will respond within 24 hours.',
      faqContact: 'Another question? Write to us at support@zen-trader.com',
      faqItems: [
        {
          q: 'Do I need a credit card to get started?',
          a: 'No. The Free plan is free forever with no payment information required. Just create your account and get started.',
        },
        {
          q: 'What exactly does the Weekly AI Report include?',
          a: "Every Monday morning, Gemini 2.5 analyzes your previous week's trades and delivers a written breakdown covering: your highest-performing hours, emotional states correlated with losses, adherence to your trading plan rules, consistency score status relative to your prop firm, and one specific recommendation for the coming week. It's generated per account — if you trade FTMO and a live account, you get two separate reports.",
        },
        {
          q: 'What is the Market Radar and how is it different from a news alert?',
          a: "The Market Radar is a ZenMode-exclusive email delivered every Sunday evening. ZenTrade's AI uses Google Search to scan global economic and geopolitical events, then builds a curated list of 6–9 high-impact items for the coming week — each tagged with the instrument most affected (NQ, ES, CL, GC) and the expected volatility direction (bullish/bearish/high-volatility). It's not a news feed. It's a prep brief written for a futures trader, not a general investor.",
        },
        {
          q: 'Is it useful for prop firm evaluations like FTMO or Apex Trader?',
          a: 'Yes. ZenTrade was built with evaluation traders in mind. It includes the exact metrics prop firms use to evaluate you: max drawdown, consistency score, and profit factor. You can see in real time whether you\'re meeting their rules.',
        },
        {
          q: 'Which trading platforms is ZenTrade compatible with?',
          a: 'CSV import from NinjaTrader, Rithmic and Tradovate, or from any platform using our CSV template. You can also log any trade manually.',
        },
        {
          q: 'Can I cancel my subscription at any time?',
          a: 'Yes, with no commitments or penalties. Cancel from your billing portal at any time and keep access until the end of your paid period.',
        },
        {
          q: 'Is my trading data private and secure?',
          a: 'Completely. We use Row Level Security (RLS) in the database, which guarantees that each user can only see their own data. No one else can access your information.',
        },
      ],
      // final CTA section
      ctaSection1: 'Your AI Eval Coach',
      ctaSection2: 'Is Already Waiting',
      ctaSectionSubtitle: "Every week you trade without a journal is a week of patterns you can't see. Start free — no card, no catch — and find out what your last evaluation couldn't tell you.",
      ctaSectionPoints: [
        'Free plan forever, no credit card',
        'Prop firm rules tracked on every account',
        'Live Copilot, weekly AI report and Market Radar on ZenMode',
        'Works for evaluations and live accounts',
      ],
      ctaTrust1: 'Free Plan Forever',
      ctaTrust2: 'No Credit Card',
      ctaTrust3: 'Set Up in 2 Minutes',
      // footer
      footerTagline: 'The AI-powered trading journal for traders who build real discipline.',
      footerProduct: 'Product',
      footerResources: 'Resources',
      footerLegal: 'Legal',
      footerLinkFeatures: 'Features',
      footerLinkPricing: 'Pricing',
      footerLinkDashboard: 'Dashboard',
      footerLinkBlog: 'Blog',
      footerLinkDocs: 'Documentation',
      footerLinkRoadmap: 'Roadmap',
      footerLinkPrivacy: 'Privacy',
      footerLinkTerms: 'Terms',
      footerLinkContact: 'Contact',
      footerLinkRefunds: 'Refunds',
      footerLinkCookies: 'Cookies',
      footerLinkDisclaimer: 'Legal Disclaimer',
      footerCopyright: 'All rights reserved.',
      // newsletter footer
      newsletterTitle: 'Stay updated',
      newsletterDesc: 'Trading tips and ZenTrade updates straight to your inbox.',
      newsletterPlaceholder: 'you@email.com',
      newsletterCta: 'Subscribe',
      newsletterSuccess: 'Subscribed! Check your email.',
      newsletterAlready: 'This email is already subscribed.',
    },

    // ── Legal pages ──────────────────────────────────────────
    legal: {
      lastUpdated: 'Last updated',
      backHome: 'Back to Home',
      terms: {
        title: 'Terms of Service',
        date: 'March 1, 2026',
        subtitle: 'Please read these terms carefully before using ZenTrade. By accessing the Service, you confirm that you have read and agree to be bound by them.',
        sections: [
          {
            heading: '1. Acceptance of Terms',
            body: [
              'By accessing and using ZenTrade ("the Service"), you agree to be bound by these Terms of Service. If you disagree with any part of these terms, you may not access the Service.',
              'You must be at least 18 years of age to use ZenTrade. By creating an account, you confirm that you meet this age requirement.',
            ],
          },
          {
            heading: '2. Description of Service',
            body: [
              'ZenTrade is a web-based trading journal platform that allows users to log trades, analyze performance metrics and generate reports. ZenTrade is exclusively an organization and analysis tool; it does not constitute financial advice of any kind.',
              'We reserve the right to modify, suspend or discontinue any part of the Service at any time with reasonable prior notice.',
            ],
          },
          {
            heading: '3. Acceptable Use',
            body: [
              'You agree to use the Service only for lawful purposes and in accordance with these Terms.',
              'The following is prohibited: a sharing login credentials with third parties; (b) attempting to access other users\' data; (c) reverse engineering the software; (d) using the Service for fraudulent or illegal activities; (e) overloading or interfering with the Service infrastructure.',
            ],
          },
          {
            heading: '4. Subscriptions and Payments',
            body: [
              'Paid plans are billed according to the chosen cycle (monthly or annual) and renew automatically until cancelled. Payments are processed by PayPal (paypal.com).',
              'We reserve the right to modify prices with at least 30 days prior email notice. The price in effect at the time of renewal will apply to the next billing cycle.',
            ],
          },
          {
            heading: '5. Cancellation',
            body: [
              'You may cancel your subscription at any time from your account\'s billing portal. After cancellation, you will retain full access to the paid plan until the end of the current billing period.',
              'ZenTrade reserves the right to cancel or suspend accounts that violate these Terms of Service without prior notice.',
            ],
          },
          {
            heading: '6. Intellectual Property',
            body: [
              'All content, design, code, trademarks and logos of ZenTrade are the exclusive property of their creators and are protected by intellectual property laws. No license is granted to reproduce, distribute or create derivative works without express written authorization.',
              'The user retains all rights to the trading data they input into the platform.',
            ],
          },
          {
            heading: '7. Limitation of Liability',
            body: [
              'ZenTrade is provided "as is" and "as available" without warranties of any kind. We do not guarantee that the Service will be uninterrupted or error-free.',
              'In no event shall ZenTrade be liable for: trading losses or investment decisions made based on the Service, data loss, business interruption, or any indirect or consequential damages arising from the use or inability to use the Service.',
            ],
          },
          {
            heading: '8. Changes and Contact',
            body: [
              'We reserve the right to modify these Terms at any time. Material changes will be notified by email with at least 15 days advance notice. Continued use of the Service after notification implies acceptance of the new terms.',
              'For inquiries about these Terms of Service: support@zen-trader.com',
            ],
          },
        ],
      },
      privacy: {
        title: 'Privacy Policy',
        date: 'December 16, 2026',
        subtitle: 'At ZenTrade we are committed to protecting your privacy. This policy explains what data we collect, how we use it and what your rights are under GDPR and applicable laws.',
        sections: [
          {
            heading: '1. Data Controller',
            body: [
              'ZenTrade ("we", "our") is the data controller for your personal data. For any privacy-related inquiries, contact us at: support@zen-trader.com',
            ],
          },
          {
            heading: '2. Data We Collect',
            body: [
              'Account data: name, email address and password (stored in hashed form; we never store passwords in plain text).',
              'Trading data: trade records, metrics, journal notes and account configurations you voluntarily enter into the platform.',
              'Billing data: managed directly by PayPal. ZenTrade does not store credit card data or banking information.',
              'Technical data: IP address, browser type, operating system and access logs, collected automatically for security and diagnostics.',
              'Visit and referral data: the ad, campaign, website or partner link that brought you here, the first page you opened, your country and your browser language. If you create an account, we save it with your profile.',
            ],
          },
          {
            heading: '3. How We Use Your Data',
            body: [
              'We use your data to: provide and maintain the Service; manage your account and subscription; send transactional communications (payment confirmations, account notices, support); improve the platform and fix bugs; and comply with legal and regulatory obligations.',
              'We do not sell your personal data for money. We use Google Analytics and Google Ads to see which ads and pages lead to sign-ups and purchases, which means Google receives usage data as described in our Cookie Policy.',
            ],
          },
          {
            heading: '4. Third-Party Services',
            body: [
              'Supabase (supabase.com): database and authentication provider. Your data is stored on Supabase servers. See their privacy policy at supabase.com/privacy.',
              'PayPal (paypal.com): payment processing and subscription management. They independently manage payment data. See their policy at paypal.com/privacy.',
              'Resend (resend.com): transactional email delivery service. They only receive your email address and the content of messages we send you. See their policy at resend.com/privacy.',
              'Google (google.com): Google Analytics and Google Ads measurement, sign-in with Google if you choose it, and Gemini, the AI model behind ZenCoach and our AI reports. When you use those AI features, the trading data needed to answer is sent to Gemini. See their policy at policies.google.com/privacy.',
              'Anthropic (anthropic.com): AI that may help answer emails you send to support. See their policy at anthropic.com/legal/privacy.',
              'Cloudflare (cloudflare.com): Turnstile, which protects our sign-up and login forms from bots. See their policy at cloudflare.com/privacypolicy.',
              'Vercel (vercel.com): application hosting and deployment infrastructure. They may process access logs and performance metrics. See their policy at vercel.com/legal/privacy-policy.',
            ],
          },
          {
            heading: '5. Data Retention',
            body: [
              'We retain your personal data while your account is active. If you delete your account, your data is permanently erased within a maximum of 30 days, unless the law requires longer retention for tax or legal reasons.',
            ],
          },
          {
            heading: '6. Your Rights (GDPR)',
            body: [
              'If you are a resident of the European Economic Area, you have the right to: Access (obtain a copy of your data); Rectification (correct inaccurate data); Erasure ("right to be forgotten"); Portability (receive your data in a structured format); Objection (object to processing based on legitimate interest); Restriction of processing in certain circumstances.',
              'To exercise any of these rights, write to us at support@zen-trader.com. You also have the right to file a complaint with the data protection authority in your country.',
            ],
          },
          {
            heading: '7. Data Security',
            body: [
              'We implement technical and organizational measures to protect your data: transit encryption (HTTPS/TLS), secure authentication, and Row Level Security (RLS) in the database to ensure each user can only access their own data.',
              'However, no data transmission or storage system is 100% secure. In the event of a security breach affecting your data, we will notify you within the timeframe required by applicable law.',
            ],
          },
          {
            heading: '8. Changes and Contact',
            body: [
              'We will notify any significant changes to this policy by email with at least 15 days advance notice. Continued use of the Service after notification implies acceptance of the updated policy.',
              'For privacy inquiries: support@zen-trader.com',
            ],
          },
        ],
      },
      refunds: {
        title: 'Refund Policy',
        date: 'December 16, 2026',
        subtitle: 'This policy explains our approach to refunds in a transparent manner.',
        sections: [
          {
            heading: '1. Payment Processing with PayPal',
            body: [
              'All ZenTrade payments are processed by PayPal. PayPal handles recurring billing and transaction security; ZenTrade never sees or stores your card details.',
              'Your subscription is charged when you subscribe and then renews automatically every month or every year, depending on the billing cycle you choose. You will receive a payment confirmation from PayPal after each purchase.',
            ],
          },
          {
            heading: '2. 7-Day Refund Request Window',
            body: [
              'If ZenTrade is not the right fit for you, you can request a refund in writing within 7 calendar days of your first payment. Email support@zen-trader.com with the subject "Refund Request" from the email on your account and tell us why.',
              'Every request is reviewed individually, and ZenTrade decides at its discretion whether to grant a full refund, a partial refund or no refund. We reply within 48 business hours.',
              'If we refund your payment in full, your subscription is cancelled and your paid plan ends right away. Your account moves to the Free plan and you keep your data.',
              'Requests sent after the 7-day window and renewal charges are not eligible for a refund, except for the cases in section 3.',
            ],
          },
          {
            heading: '3. Exceptions',
            body: [
              'We will refund in these cases regardless of timing: a a verifiable duplicate charge caused by a technical error on our part; (b) a service outage of more than 72 consecutive hours attributable solely to ZenTrade.',
              'For these cases, email support@zen-trader.com with the subject "Refund Request" and include your payment receipt.',
            ],
          },
          {
            heading: '4. Subscription Cancellation',
            body: [
              'You may cancel your subscription at any time from your account\'s billing portal. Cancellation is immediate: no future charges will be made.',
              'No pro-rata refunds are issued for the remaining time of an already-paid billing period. You will retain full access to the paid plan until the end of that period.',
            ],
          },
          {
            heading: '5. Payment Disputes',
            body: [
              'Before initiating a chargeback with your bank, please contact us directly. We respond to 100% of cases within 48 business hours and resolve legitimate cases without the need for banking disputes.',
              'Chargebacks initiated without prior contact with our support may result in immediate account suspension. Payment support: support@zen-trader.com',
            ],
          },
        ],
      },
      cookies: {
        title: 'Cookie Policy',
        date: 'December 16, 2026',
        subtitle: 'This policy explains how ZenTrade uses cookies and similar technologies for the operation of the Service.',
        sections: [
          {
            heading: '1. What Are Cookies?',
            body: [
              'Cookies are small text files stored on your device (computer, tablet or mobile) when you visit a website. They allow the site to remember your preferences and keep your session active between visits.',
            ],
          },
          {
            heading: '2. Essential Cookies',
            body: [
              'These cookies are strictly necessary for the operation of the Service. Without them, ZenTrade cannot function correctly and they cannot be disabled.',
              'They include: authentication session cookie (keeps you logged in) and CSRF security token (prevents request forgery attacks).',
            ],
          },
          {
            heading: '3. Analytics and Advertising Measurement Cookies',
            body: [
              'Vercel Analytics may collect anonymous, aggregated data about site performance (load times, error rates, pages visited) to help us improve the Service. This data does not include personally identifiable information.',
              'Google Analytics sets cookies (such as _ga) to measure visits, sign-ups and purchases. If you are signed in when you buy a plan, the purchase we report to Google includes an internal account ID, not your name or email.',
              'If you arrive from a Google ad, Google may set cookies (such as _gcl_au) so we can tell which ads lead to sign-ups and purchases.',
              'Our own attribution cookie (zt_attr) remembers for 90 days which ad, campaign or website brought you here, plus your country, browser language and the first page you opened.',
              'If you arrive through a partner link, a referral cookie (zt_ref) remembers that partner for 90 days so we can credit them and apply your extra ZenMode days if you create an account.',
            ],
          },
          {
            heading: '4. What We Do Not Do',
            body: [
              'We do not show third-party ads on ZenTrade, and we do not use social media tracking cookies. We do not send your trades, journal notes or account balances to advertising services.',
            ],
          },
          {
            heading: '5. Cookie Control',
            body: [
              'You can configure your browser to reject some or all cookies. You can also opt out of Google Analytics with the browser add-on at tools.google.com/dlpage/gaoptout and manage Google ads at adssettings.google.com. Note that disabling essential cookies will prevent ZenTrade from functioning correctly, including logging in.',
              'Instructions for common browsers: Chrome (chrome://settings/cookies), Firefox (Menu → Settings → Privacy), Safari (Preferences → Privacy), Edge (Settings → Cookies and site permissions).',
            ],
          },
          {
            heading: '6. Contact',
            body: [
              'For any inquiries about our cookie policy: support@zen-trader.com',
            ],
          },
        ],
      },
      disclaimer: {
        title: 'Legal Disclaimer — Not Financial Advice',
        date: 'March 1, 2026',
        subtitle: 'Read this disclaimer in full before using ZenTrade. Trading carries significant financial risks.',
        warning: {
          title: 'IMPORTANT: ZenTrade does NOT provide financial advice.',
          body: 'This platform is exclusively a software tool for personal trade logging and analysis. Nothing in ZenTrade constitutes an investment recommendation.',
        },
        sections: [
          {
            heading: '1. Not Financial Advice',
            body: [
              'ZenTrade is exclusively a software tool for the personal recording, organization and analysis of trading operations. NOTHING on this platform — including metrics, charts, reports, AI analysis, system suggestions or any other content — constitutes financial advice, investment advice, legal advice or tax advice.',
              'We are not a registered financial advisor, broker-dealer, or investment manager under any financial regulation.',
            ],
          },
          {
            heading: '2. For Informational and Organizational Purposes Only',
            body: [
              'All information presented in ZenTrade is for purely informational and organizational purposes. Performance metrics (win rate, profit factor, drawdown, etc.) reflect only the trading history the user has entered into the system.',
              'No content in ZenTrade should be interpreted as a recommendation to buy, sell, hold or transact in any financial instrument, cryptocurrency, commodity or any other asset.',
            ],
          },
          {
            heading: '3. Risk of Capital Loss',
            body: [
              'Trading futures, forex, options, stocks, cryptocurrencies and other financial instruments carries substantial risk of loss and may not be appropriate for all investors. There is a real possibility of losing an amount equal to or greater than the capital invested.',
              'You should only trade with capital that you can afford to lose entirely without affecting your personal or family financial situation.',
            ],
          },
          {
            heading: '4. Past Performance Does Not Guarantee Future Results',
            body: [
              'The statistics, metrics and historical results shown in ZenTrade are based solely on trading history recorded by the user. Past performance is not indicative or a guarantee of future results.',
              'Financial markets are inherently unpredictable and influenced by macroeconomic, geopolitical and liquidity factors that no tool can predict with certainty.',
            ],
          },
          {
            heading: '5. Sole Responsibility of the User',
            body: [
              'The user is the sole and exclusive responsible party for all trading decisions. ZenTrade assumes no responsibility for financial losses, economic damages or any negative consequences arising from the use of this platform.',
              'Before starting to trade in financial markets, consider consulting with a certified and regulated financial advisor in your jurisdiction.',
            ],
          },
          {
            heading: '6. Regulatory Compliance',
            body: [
              'The user is responsible for ensuring that their trading activities comply with all laws, regulations and tax requirements applicable in their jurisdiction. ZenTrade does not guarantee that use of the platform is appropriate or legal in all jurisdictions.',
              'For general inquiries: support@zen-trader.com',
            ],
          },
        ],
      },
    },

    // ── Onboarding Tour ──────────────────────────────────────
    tour: {
      welcome: {
        title: 'Welcome to ZenTrade! 👋',
        description: "Let's take a quick 30-second tour so you can start tracking your trades like a pro.",
      },
      accounts: {
        title: 'Trading Accounts',
        description: 'Start here — create your evaluation or live accounts. Each one tracks its own P&L, drawdown rules, and progress.',
      },
      trades: {
        title: 'Log Trades',
        description: 'Record every trade manually or import them via CSV from your broker. Keep a complete history of your performance.',
      },
      calendar: {
        title: 'Trading Calendar',
        description: 'See your P&L day by day at a glance. Click any day to add journal notes, emotions, and daily summaries.',
      },
      dashboard: {
        title: 'Analytics Dashboard',
        description: 'Track win rate, profit factor, equity curve, and all the key metrics to improve your edge.',
      },
      tradingPlan: {
        title: 'Trading Plan',
        description: 'Define your rules and keep them in front of you. Stick to the plan — consistency is everything.',
      },
      final: {
        title: "You're all set! 🚀",
        description: 'Create your first trading account to start logging trades and building your performance journal.',
      },
      next: 'Next →',
      prev: '← Previous',
      done: "Let's go! 🚀",
      of: 'of',
    },
  },
} as const;

export type Translations = typeof translations.en;
export default translations;
