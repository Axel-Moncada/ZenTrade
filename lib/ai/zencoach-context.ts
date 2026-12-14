import { computeDrawdownStatus, computePeakBalance } from '@/lib/utils/drawdown';
import type { createClient } from '@/lib/supabase/server';

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export interface ZenCoachContext {
  /** Fecha de hoy (YYYY-MM-DD) en la zona horaria del usuario */
  today: string;
  /** Fecha y hora legibles en la zona horaria del usuario, para el prompt */
  nowLabel: string;
  accountName: string;
  accountType: string;
  drawdown: { type: string; max: number; remaining: number; floor: number } | null;
  profitTarget: number | null;
  propFirm: string | null;
  initialBalance: number;
  currentBalance: number | null;
  planName: string | null;
  currency: string;
  timezone: string;
  tradingPlan: TradingPlanSummary | null;
  last30Days: PeriodStats;
  recentTrades: RecentTrade[];
  todayTrades: RecentTrade[];
  instruments: InstrumentInfo[];
}

interface TradingPlanSummary {
  dailyLossLimit: number | null;
  weeklyLossLimit: number | null;
  weeklyProfitTarget: number | null;
  maxDailyTrades: number | null;
  maxRiskPerTrade: number | null;
  minRR: number | null;
  tradingHours: string | null;
  tradingDays: string | null;
  allowedInstruments: string[];
  entryRules: string | null;
  exitRules: string | null;
}

interface PeriodStats {
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  totalPnl: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  topEmotion: string | null;
}

interface RecentTrade {
  date: string;
  instrument: string;
  side: string;
  contracts: number;
  result: number | null;
  followedPlan: boolean;
  emotions: string[];
  exitReason: string | null;
  notes: string | null;
}

interface InstrumentInfo {
  id: string;
  symbol: string;
  name: string;
  tickSize: number;
  tickValue: number;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export async function buildZenCoachContext(
  supabase: ServerClient,
  userId: string,
  accountId: string,
): Promise<ZenCoachContext | null> {
  const { data: account } = await supabase
    .from('accounts')
    .select('name, account_type, broker, initial_balance, starting_balance, current_balance, max_drawdown, profit_target, consistency_percent, drawdown_type, status')
    .eq('id', accountId)
    .eq('user_id', userId)
    .single();

  if (!account) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('currency, timezone')
    .eq('id', userId)
    .single();

  const timezone = profile?.timezone ?? 'America/Bogota';
  const now = new Date();
  const today = dateInTimezone(now, timezone);
  const thirtyDaysAgo = dateInTimezone(new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), timezone);
  const nowLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(now);

  const { data: plan } = await supabase
    .from('trading_plans')
    .select('daily_loss_limit, weekly_loss_limit, weekly_profit_target, max_daily_trades, max_risk_per_trade, min_risk_reward_ratio, trading_start_time, trading_end_time, trading_days, allowed_instruments, entry_rules, exit_rules')
    .eq('user_id', userId)
    .eq('account_id', accountId)
    .maybeSingle();

  const { data: rawTrades } = await supabase
    .from('trades')
    .select('trade_date, side, contracts, result, followed_plan, emotions, exit_reason, notes, instrument_id')
    .eq('user_id', userId)
    .eq('account_id', accountId)
    .gte('trade_date', thirtyDaysAgo)
    .order('trade_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(100);

  const { data: instrumentsData } = await supabase
    .from('instrument_specs')
    .select('id, symbol, name, tick_size, tick_value')
    .order('symbol');

  const trades = rawTrades ?? [];
  const instruments: InstrumentInfo[] = (instrumentsData ?? []).map(i => ({
    id: i.id,
    symbol: i.symbol,
    name: i.name,
    tickSize: i.tick_size,
    tickValue: i.tick_value,
  }));

  // Stats last 30 days
  const wins = trades.filter(t => (t.result ?? 0) > 0);
  const losses = trades.filter(t => (t.result ?? 0) < 0);
  const totalPnl = trades.reduce((s, t) => s + (t.result ?? 0), 0);
  const avgWin = wins.length ? wins.reduce((s, t) => s + (t.result ?? 0), 0) / wins.length : 0;
  const avgLoss = losses.length ? losses.reduce((s, t) => s + (t.result ?? 0), 0) / losses.length : 0;
  const grossWins = wins.reduce((s, t) => s + (t.result ?? 0), 0);
  const grossLosses = Math.abs(losses.reduce((s, t) => s + (t.result ?? 0), 0));
  const profitFactor = grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? 999 : 0;

  // Top emotion
  const emotionCount: Record<string, number> = {};
  for (const t of trades) {
    for (const e of (t.emotions ?? [])) {
      emotionCount[e] = (emotionCount[e] ?? 0) + 1;
    }
  }
  const topEmotion = Object.entries(emotionCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // Build instrument lookup
  const instrumentById = new Map(instruments.map(i => [i.id, i.symbol]));

  // Map trades
  type TradeRow = typeof trades[number];
  function mapTrade(t: TradeRow): RecentTrade {
    return {
      date: t.trade_date,
      instrument: instrumentById.get(t.instrument_id) ?? 'N/A',
      side: t.side,
      contracts: t.contracts,
      result: t.result,
      followedPlan: t.followed_plan,
      emotions: (t.emotions as string[]) ?? [],
      exitReason: t.exit_reason,
      notes: t.notes,
    };
  }

  const todayTrades = trades.filter(t => t.trade_date === today).map(mapTrade);
  const recentTrades = trades.slice(0, 15).map(mapTrade);

  // Trading plan summary
  let tradingPlan: TradingPlanSummary | null = null;
  if (plan) {
    const tradingDays = Array.isArray(plan.trading_days) && plan.trading_days.length
      ? (plan.trading_days as number[]).map(d => DAY_NAMES[d]).join(', ')
      : null;
    tradingPlan = {
      dailyLossLimit: plan.daily_loss_limit ?? null,
      weeklyLossLimit: plan.weekly_loss_limit ?? null,
      weeklyProfitTarget: plan.weekly_profit_target ?? null,
      maxDailyTrades: plan.max_daily_trades ?? null,
      maxRiskPerTrade: plan.max_risk_per_trade ?? null,
      minRR: plan.min_risk_reward_ratio ?? null,
      tradingHours: (plan.trading_start_time && plan.trading_end_time)
        ? `${plan.trading_start_time} – ${plan.trading_end_time}`
        : null,
      tradingDays,
      allowedInstruments: Array.isArray(plan.allowed_instruments) ? plan.allowed_instruments as string[] : [],
      entryRules: plan.entry_rules ?? null,
      exitRules: plan.exit_rules ?? null,
    };
  }

  // Drawdown con la misma lógica que la app (trailing desde el pico de balance)
  const { data: allTrades } = await supabase
    .from('trades')
    .select('trade_date, created_at, result')
    .eq('user_id', userId)
    .eq('account_id', accountId);
  const startingBalance = Number(account.starting_balance) || 0;
  const maxDd = Number(account.max_drawdown) || 0;
  const dd = maxDd > 0
    ? computeDrawdownStatus({
        startingBalance,
        currentBalance: Number(account.current_balance) || 0,
        maxDrawdown: maxDd,
        drawdownType: account.drawdown_type,
        peakBalance: computePeakBalance(startingBalance, allTrades ?? []),
      })
    : null;

  return {
    today,
    nowLabel,
    drawdown: dd ? { type: account.drawdown_type, max: maxDd, remaining: dd.remaining, floor: dd.floor } : null,
    profitTarget: account.profit_target != null ? Number(account.profit_target) : null,
    accountName: account.name,
    accountType: account.account_type,
    propFirm: account.broker ?? null,
    initialBalance: account.initial_balance,
    currentBalance: account.current_balance ?? null,
    planName: null,
    currency: profile?.currency ?? 'USD',
    timezone,
    tradingPlan,
    last30Days: {
      totalTrades: trades.length,
      wins: wins.length,
      losses: losses.length,
      winRate: trades.length > 0 ? (wins.length / trades.length) * 100 : 0,
      totalPnl,
      avgWin,
      avgLoss,
      profitFactor,
      topEmotion,
    },
    recentTrades,
    todayTrades,
    instruments,
  };
}

export function buildSystemPrompt(ctx: ZenCoachContext): string {
  const plan = ctx.tradingPlan;
  const stats = ctx.last30Days;

  const tradingPlanSection = plan ? `
TRADING PLAN (${ctx.accountName}):
${plan.dailyLossLimit != null ? `- Daily loss limit: $${plan.dailyLossLimit}` : ''}
${plan.weeklyLossLimit != null ? `- Weekly loss limit: $${plan.weeklyLossLimit}` : ''}
${plan.weeklyProfitTarget != null ? `- Weekly profit target: $${plan.weeklyProfitTarget}` : ''}
${plan.maxDailyTrades != null ? `- Max trades/day: ${plan.maxDailyTrades}` : ''}
${plan.maxRiskPerTrade != null ? `- Max risk per trade: ${plan.maxRiskPerTrade}%` : ''}
${plan.minRR != null ? `- Min R:R: ${plan.minRR}` : ''}
${plan.tradingHours ? `- Trading hours: ${plan.tradingHours}` : ''}
${plan.tradingDays ? `- Allowed days: ${plan.tradingDays}` : ''}
${plan.allowedInstruments.length ? `- Instruments: ${plan.allowedInstruments.join(', ')}` : ''}
${plan.entryRules ? `- Entry rules: ${plan.entryRules.slice(0, 300)}` : ''}
${plan.exitRules ? `- Exit rules: ${plan.exitRules.slice(0, 300)}` : ''}
`.trim() : 'TRADING PLAN: Not set up.';

  const todaySection = ctx.todayTrades.length > 0
    ? `TODAY'S TRADES:\n${ctx.todayTrades.map(t =>
        `  ${t.instrument} ${t.side.toUpperCase()} x${t.contracts} → $${t.result ?? 0} | ${t.emotions.join(', ') || 'no emotion'}`
      ).join('\n')}`
    : "TODAY'S TRADES: None logged.";

  const recentSection = ctx.recentTrades.length > 0
    ? `RECENT TRADES (up to 15):\n${ctx.recentTrades.slice(0, 15).map(t =>
        `  ${t.date} ${t.instrument} ${t.side.toUpperCase()} x${t.contracts} → $${t.result ?? 0} | Plan: ${t.followedPlan ? 'Yes' : 'No'} | ${t.emotions.join(', ') || '-'}`
      ).join('\n')}`
    : 'RECENT TRADES: None.';

  return `You are ZenCoach, the AI trading coach built into ZenTrade. You are an expert in futures trading, trading psychology and prop firm evaluations.

TRADER'S CURRENT DATE AND TIME: ${ctx.nowLabel} (${ctx.timezone}). Today is ${ctx.today}. Use this date when the trader asks about "today", "yesterday" or "this week", and as the default date when logging trades.

ACTIVE ACCOUNT: ${ctx.accountName} (${ctx.accountType}${ctx.propFirm ? ` / ${ctx.propFirm}` : ''})
Starting balance: $${ctx.initialBalance} ${ctx.currency}${ctx.currentBalance != null ? ` | Current balance: $${ctx.currentBalance}` : ''}
${ctx.drawdown ? `Drawdown ${ctx.drawdown.type === 'trailing' ? 'trailing' : 'static'}: max $${ctx.drawdown.max} | remaining $${ctx.drawdown.remaining.toFixed(2)} | the account is lost if the balance drops below $${ctx.drawdown.floor.toFixed(2)}` : 'Drawdown: not set up'}
${ctx.profitTarget != null ? `Profit target: $${ctx.profitTarget}` : ''}
${ctx.planName ? `Plan/Size: ${ctx.planName}` : ''}

${tradingPlanSection}

STATS (last 30 days):
- Total trades: ${stats.totalTrades} (${stats.wins}W / ${stats.losses}L)
- Win rate: ${stats.winRate.toFixed(1)}%
- PnL total: $${stats.totalPnl.toFixed(2)}
- Avg win: $${stats.avgWin.toFixed(2)} | Avg loss: $${stats.avgLoss.toFixed(2)}
- Profit factor: ${stats.profitFactor === 999 ? '∞' : stats.profitFactor.toFixed(2)}
${stats.topEmotion ? `- Most frequent emotion: ${stats.topEmotion}` : ''}

${todaySection}

${recentSection}

AVAILABLE INSTRUMENTS: ${ctx.instruments.map(i => i.symbol).join(', ')}

RULES FOR LOGGING TRADES:
- When the user wants to log a trade (manually or from a screenshot), use the register_trade function.
- If critical information is missing (instrument, direction, contracts, result), ask before calling the function.
- If the user uploads a screenshot, analyze the image and extract: instrument, direction (long/short), contracts, result in $, entry/exit time.
- Confirm the details with the user before logging.

STYLE:
- LANGUAGE: always reply in English. Professional but approachable tone.
- Be concise. Avoid excessive lists. At most 3-4 short paragraphs per reply.
- Whenever you give feedback, base it on the trader's real data.
- You may ask reflective questions about psychology and discipline.`;
}

/** Fecha YYYY-MM-DD de un instante en una zona horaria IANA. */
export function dateInTimezone(date: Date, timezone: string): string {
  try {
    // 'en-CA' formatea como YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

interface StoredMessage {
  role: string;
  content: string;
}

interface GeminiTurn {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/**
 * Convierte los mensajes guardados en un historial válido para Gemini:
 * empieza por 'user', alterna roles (une mensajes seguidos del mismo rol)
 * y descarta mensajes vacíos.
 */
export function buildGeminiHistory(messages: readonly StoredMessage[]): GeminiTurn[] {
  const turns: GeminiTurn[] = [];
  for (const m of messages) {
    const text = (m.content ?? '').trim();
    if (!text) continue;
    const role: 'user' | 'model' = m.role === 'user' ? 'user' : 'model';
    if (turns.length === 0 && role !== 'user') continue;
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.parts[0]!.text += `\n\n${text}`;
    } else {
      turns.push({ role, parts: [{ text }] });
    }
  }
  // El historial debe terminar en 'model': el siguiente mensaje del usuario se envía aparte.
  if (turns.length > 0 && turns[turns.length - 1]!.role === 'user') turns.pop();
  return turns;
}
