/** @type {import('next').NextConfig} */
const nextConfig = {
  // Los posts del blog se leen con fs en runtime (ISR / posts programados): incluirlos en el bundle
  outputFileTracingIncludes: {
    "/blog": ["./data/blog/posts/**/*"],
    "/blog/[slug]": ["./data/blog/posts/**/*"],
    "/blog/og/[slug]": ["./data/blog/posts/**/*"],
    "/sitemap.xml": ["./data/blog/posts/**/*"],
    "/llms.txt": ["./data/blog/posts/**/*"],
    "/llms-full.txt": ["./data/blog/posts/**/*"],
    "/api/cron/indexnow": ["./data/blog/posts/**/*"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "rsunvtanukainhbtnmlu.supabase.co" },
    ],
  },
  async redirects() {
    // 301 explícito (permanent: true de Next devuelve 308). Sin cadenas: cada origen apunta al destino final.
    const r = (source, destination) => ({ source, destination, statusCode: 301 });
    return [
      // non-www → www (autoridad canónica: www.zen-trader.com)
      {
        source: "/:path*",
        has: [{ type: "host", value: "zen-trader.com" }],
        destination: "https://www.zen-trader.com/:path*",
        statusCode: 301,
      },

      // Comparativas del blog consolidadas en /vs/*
      r("/blog/zentrade-vs-tradezella", "/vs/tradezella"),
      r("/blog/zentrade-vs-tradezella-comparison", "/vs/tradezella"),
      r("/blog/zentrade-vs-tradezella-es", "/vs/tradezella"),
      r("/blog/zentrade-vs-edgewonk-comparison", "/vs/edgewonk"),
      r("/blog/zentrade-vs-edgewonk", "/vs/edgewonk"),

      // Slugs con año → slugs estables
      r("/blog/best-trading-journal-prop-firms-2025", "/blog/best-trading-journal-prop-firms"),
      r("/blog/best-futures-trading-journal-2025", "/blog/best-futures-trading-journal"),
      r("/blog/best-prop-firms-futures-traders-2025", "/blog/best-prop-firms-futures-traders"),
      r("/blog/mejor-journal-trading-futuros-2025", "/blog/best-trading-journal-prop-firms"),
      r("/blog/mejores-empresas-fondeo-futuros-2025", "/blog/best-prop-firms-futures-traders"),

      // Duplicados consolidados (2026-12-13, GSC: 66 "descubiertas sin indexar")
      r("/blog/trailing-vs-static-drawdown-prop-firms", "/blog/trailing-drawdown-ftmo-vs-apex-vs-topstep"),
      r("/blog/pasos-evaluacion-ftmo", "/blog/how-to-pass-ftmo-evaluation"),
      r("/blog/regla-consistencia-ftmo-explicada", "/blog/consistency-rule-prop-firm-explained"),
      r("/blog/reglas-riesgo-ftmo-futuros-drawdown-consistency", "/blog/how-to-pass-ftmo-evaluation"),
      r("/blog/reglas-riesgo-diario-fondeo", "/blog/max-daily-loss-prop-firms"),
      r("/blog/max-daily-loss-fondeo-how-to-manage", "/blog/max-daily-loss-prop-firms"),

      // Sitio 100 % en inglés (2026-12-14): cada post en español → su equivalente en inglés
      r("/blog/apex-trader-funding-trailing-drawdown-guia", "/blog/apex-trailing-drawdown-explained"),
      r("/blog/como-llevar-journal-trading-futuros", "/blog/futures-trading-journal-template"),
      r("/blog/como-operar-nq-maximos-historicos-volatilidad", "/blog/how-to-trade-nq-at-all-time-highs"),
      r("/blog/como-operar-tradovate-prop-firm", "/blog/how-to-use-tradovate-for-prop-firm-evaluations"),
      r("/blog/como-pasar-apex-trader-funding", "/blog/how-to-pass-apex-trader-funding"),
      r("/blog/como-pasar-evaluacion-ftmo-journal-trading", "/blog/how-to-pass-ftmo-evaluation"),
      r("/blog/como-pasar-topstep-evaluacion", "/blog/how-to-pass-topstep-evaluation"),
      r("/blog/como-pasar-uprofit-evaluacion", "/blog/how-to-pass-uprofit-evaluation"),
      r("/blog/consistency-rule-fondeo-explicada", "/blog/consistency-rule-prop-firm-explained"),
      r("/blog/drawdown-trailing-vs-estatico-prop-firms", "/blog/trailing-drawdown-ftmo-vs-apex-vs-topstep"),
      r("/blog/errores-comunes-evaluaciones-fondeo", "/blog/prop-firm-evaluation-mistakes"),
      r("/blog/ftmo-payout-reparto-ganancias", "/blog/ftmo-payout-profit-split"),
      r("/blog/ftmo-swing-account-vs-regular-cuando-elegir", "/blog/how-to-pass-ftmo-evaluation"),
      r("/blog/max-daily-loss-como-respetar", "/blog/max-daily-loss-prop-firms"),
      r("/blog/mejor-journal-trading-futuros", "/blog/best-trading-journal-prop-firms"),
      r("/blog/mejores-empresas-fondeo-futuros", "/blog/best-prop-firms-futures-traders"),
      r("/blog/mejores-instrumentos-futuros-principiantes", "/blog/best-futures-contracts-for-beginners"),
      r("/blog/ninjatrader-journal-trading-futuros", "/blog/ninjatrader-trading-journal"),
      r("/blog/profit-factor-trading-que-es", "/blog/profit-factor-trading-explained"),
      r("/blog/psicologia-trading-futuros", "/blog/trading-psychology-futures-traders"),
      r("/blog/que-es-drawdown-trading", "/blog/what-is-drawdown-trading"),
      r("/blog/que-es-revenge-trading", "/blog/how-to-avoid-revenge-trading-prop-firms"),
      r("/blog/que-es-un-trading-journal", "/blog/what-is-a-trading-journal"),
      r("/blog/que-es-una-empresa-de-fondeo", "/blog/what-is-a-prop-firm"),
      r("/blog/uprofit-colombia-empresa-fondeo", "/blog/how-to-pass-uprofit-evaluation"),

      // Páginas /es/* → su versión en inglés
      r("/es", "/"),
      r("/es/blog", "/blog"),
      r("/es/:path*", "/:path*"),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options",        value: "DENY" },
          { key: "X-Content-Type-Options",  value: "nosniff" },
          { key: "Referrer-Policy",         value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy",      value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
