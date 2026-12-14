import type { PlanKey, BillingInterval } from '@/lib/lemonsqueezy/client';

/** Precios de lista en USD. Sin secretos ni llamadas: se puede importar desde el cliente. */
export const PAYPAL_PRICES_USD: Record<PlanKey, Record<BillingInterval, string>> = {
  starter: { monthly: '9.00',   annual: '84.00'  },
  pro:     { monthly: '29.00',  annual: '249.00' },
  zenmode: { monthly: '59.00',  annual: '499.00' },
};
