import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cancelPlanForUser } from '@/lib/paypal/cancel-plan';

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const result = await cancelPlanForUser(user.id);
  if (result.ok) return NextResponse.json({ success: true, ends_at: result.endsAt });

  if (result.reason === 'NO_SUBSCRIPTION') {
    return NextResponse.json({ error: 'No active subscription' }, { status: 404 });
  }
  return NextResponse.json(
    { error: "We couldn't confirm the cancellation. Please try again, or email support@zen-trader.com and we'll cancel it for you." },
    { status: result.reason === 'PAYPAL_ERROR' ? 502 : 500 }
  );
}
