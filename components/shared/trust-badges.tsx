'use client';

import Image from 'next/image';
import { ShieldCheck, Lock } from 'lucide-react';

/**
 * Firmas que se muestran como texto (sin logos: no hay logos oficiales en el repo).
 * ZenTrade no tiene plantillas por firma: el usuario configura drawdown, consistencia
 * y objetivo de cada cuenta, así que el copy dice "track your rules", no "built for".
 */
const PROP_FIRMS = ['Apex', 'Topstep', 'Lucid', 'Tradeify', 'MyFundedFutures', 'FTMO'] as const;

function PayPalBadge({ height = 28 }: { height?: number }) {
  return (
    <Image
      src="/assets/paypal-badge.webp"
      alt="PayPal"
      width={Math.round((height * 212) / 76)}
      height={height}
      className="rounded-md"
    />
  );
}

interface TrustBadgesProps {
  className?: string;
}

export function TrustBadges({ className = '' }: TrustBadgesProps) {
  const copy = {
    en: {
      guarantee: '7-day refund window',
      guaranteeSub: 'Request it by email',
      payment: 'Secure payment',
      paymentSub: 'Powered by PayPal',
      compatible: 'Track your evaluation rules at firms like',
      disclaimer: 'Trademarks belong to their owners. ZenTrade is not affiliated with or endorsed by these firms.',
    },
  }.en;

  return (
    <div className={`flex flex-wrap items-center justify-center gap-x-8 gap-y-5 ${className}`}>
      {/* Guarantee */}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ background: 'rgba(0,193,124,0.12)', border: '1px solid rgba(0,193,124,0.28)' }}
        >
          <ShieldCheck className="w-4 h-4 text-zen-caribbean-green" />
        </div>
        <div>
          <p className="text-xs font-semibold text-zen-anti-flash leading-tight">{copy.guarantee}</p>
          <p className="text-xs leading-tight" style={{ color: 'rgba(255,255,255,0.45)' }}>{copy.guaranteeSub}</p>
        </div>
      </div>

      <div className="hidden md:block w-px h-7" style={{ background: 'rgba(255,255,255,0.07)' }} />

      {/* PayPal */}
      <div className="flex items-center gap-2.5">
        <PayPalBadge />
        <div>
          <p className="text-xs font-semibold text-zen-anti-flash leading-tight">{copy.payment}</p>
          <p className="text-xs leading-tight" style={{ color: 'rgba(255,255,255,0.45)' }}>{copy.paymentSub}</p>
        </div>
      </div>

      <div className="hidden md:block w-px h-7" style={{ background: 'rgba(255,255,255,0.07)' }} />

      {/* Prop firms */}
      <div className="flex flex-col items-center gap-1.5">
        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.38)' }}>{copy.compatible}</p>
        <p className="text-sm font-semibold tracking-wide text-zen-anti-flash/70">
          {PROP_FIRMS.join(" · ")}
        </p>
        <p className="max-w-[400px] text-center text-[10px] leading-tight" style={{ color: 'rgba(255,255,255,0.3)' }}>
          {copy.disclaimer}
        </p>
      </div>
    </div>
  );
}

export function TrustBadgesCompact({ className = '' }: TrustBadgesProps) {
  const copy = {
    en: { guarantee: '7-day refund window', compatible: 'Track rules at' },
  }.en;

  return (
    <div className={`flex flex-wrap items-center justify-center gap-4 ${className}`}>
      {/* Guarantee */}
      <div className="flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-zen-caribbean-green shrink-0" />
        <span className="text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}>{copy.guarantee}</span>
      </div>

      <div className="w-px h-3.5" style={{ background: 'rgba(255,255,255,0.1)' }} />

      {/* PayPal inline */}
      <div className="flex items-center gap-1.5">
        <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: '#009CDE' }} />
        <PayPalBadge height={20} />
      </div>

      <div className="w-px h-3.5" style={{ background: 'rgba(255,255,255,0.1)' }} />

      {/* Prop firms */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-xs mr-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{copy.compatible}:</span>
        {PROP_FIRMS.map((firm) => (
          <span
            key={firm}
            className="text-xs font-bold px-1.5 py-0.5 rounded text-zen-anti-flash/70"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            {firm}
          </span>
        ))}
      </div>
    </div>
  );
}
