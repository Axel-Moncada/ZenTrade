import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createSubscription } from '@/lib/paypal/client';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GA_SESSION_COOKIE, parseGaClientId, parseGaSessionId } from '@/lib/analytics/ga-cookies';

const CheckoutSchema = z.object({
  plan:     z.enum(['starter', 'pro', 'zenmode']),
  interval: z.enum(['monthly', 'annual']),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const body = await req.json() as unknown;
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid data' }, { status: 400 });

  const { plan, interval } = parsed.data;

  const allowedOrigins = ['https://www.zen-trader.com', 'https://zen-trader.com'];
  const rawOrigin = req.headers.get('origin') ?? '';
  const origin = allowedOrigins.includes(rawOrigin)
    ? rawOrigin
    : (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.zen-trader.com');

  // client_id y session_id de GA4: el purchase del servidor (webhook) se atribuye a esta sesión
  const gaClientId = parseGaClientId(req.cookies.get('_ga')?.value);
  if (gaClientId) {
    const { error: gaError } = await supabaseAdmin
      .from('profiles')
      .update({
        ga_client_id: gaClientId,
        ga_session_id: parseGaSessionId(req.cookies.get(GA_SESSION_COOKIE)?.value),
      })
      .eq('id', user.id);
    if (gaError) console.error('[checkout] no se pudo guardar el client_id de GA:', gaError.message);
  }

  try {
    const { approvalUrl } = await createSubscription({
      plan,
      interval,
      userId:    user.id,
      userEmail: user.email!,
      userName:  user.user_metadata?.full_name as string | undefined,
      returnUrl: `${origin}/dashboard/billing?success=true`,
      cancelUrl: `${origin}/dashboard/billing?canceled=true`,
    });

    return NextResponse.json({ url: approvalUrl });
  } catch (err) {
    console.error('[checkout]', err);
    return NextResponse.json({ error: 'Could not create the subscription' }, { status: 500 });
  }
}
