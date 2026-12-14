import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Enlaces directos desde la home (la URL con más autoridad) hacia los hubs de
 * prop firms y los artículos pilar. Server Component, sin JS en el cliente.
 * GSC 2026-12-13: 66 URLs "descubiertas sin indexar"; la home no enlazaba a ningún post.
 * Si cambias un slug aquí, verifica que el post exista (data/blog/posts) y que no redirija.
 */
type Locale = "en" | "es";

interface Guide {
  href: string;
  tag: Record<Locale, string>;
  title: Record<Locale, string>;
}

const COPY = {
  en: {
    eyebrow: "Prop firm guides",
    title: "Know the rules before they cost you an account",
    subtitle: "Plain-English breakdowns of the rules that end most evaluations.",
    all: "Browse all guides",
  },
  es: {
    eyebrow: "Guías de prop firms",
    title: "Conoce las reglas antes de que te cuesten una cuenta",
    subtitle: "Las reglas que terminan la mayoría de las evaluaciones, explicadas sin rodeos.",
    all: "Ver todas las guías",
  },
} as const;

const GUIDES: Guide[] = [
  {
    href: "/apex-trader-funding",
    tag: { en: "Apex", es: "Apex" },
    title: { en: "Apex Trader Funding rules: drawdown, consistency and payouts", es: "Reglas de Apex Trader Funding: drawdown, consistencia y payouts" },
  },
  {
    href: "/topstep",
    tag: { en: "Topstep", es: "Topstep" },
    title: { en: "Topstep Combine rules and how to track them", es: "Reglas del Combine de Topstep y cómo seguirlas" },
  },
  {
    href: "/ftmo",
    tag: { en: "FTMO", es: "FTMO" },
    title: { en: "FTMO rules: max daily loss, max loss and profit target", es: "Reglas de FTMO: pérdida diaria, pérdida máxima y objetivo" },
  },
  {
    href: "/blog/consistency-rule-prop-firm-explained",
    tag: { en: "Consistency", es: "Consistencia" },
    title: { en: "The consistency rule explained, with examples", es: "La regla de consistencia explicada con ejemplos" },
  },
  {
    href: "/blog/trailing-drawdown-ftmo-vs-apex-vs-topstep",
    tag: { en: "Drawdown", es: "Drawdown" },
    title: { en: "Trailing drawdown: FTMO vs Apex vs Topstep", es: "Drawdown trailing: FTMO vs Apex vs Topstep" },
  },
  {
    href: "/blog/max-daily-loss-prop-firms",
    tag: { en: "Daily loss", es: "Pérdida diaria" },
    title: { en: "Max daily loss: how to calculate it and never break it", es: "Pérdida diaria máxima: cómo calcularla y no romperla" },
  },
  {
    href: "/blog/how-to-avoid-revenge-trading-prop-firms",
    tag: { en: "Psychology", es: "Psicología" },
    title: { en: "How to avoid revenge trading during an evaluation", es: "Cómo evitar el revenge trading en una evaluación" },
  },
  {
    href: "/blog/best-prop-firms-futures-traders",
    tag: { en: "Comparison", es: "Comparativa" },
    title: { en: "Best prop firms for futures traders, compared", es: "Las mejores prop firms de futuros, comparadas" },
  },
];

export default function GuidesSection({ locale = "en" }: { locale?: Locale }) {
  const l = COPY[locale];

  return (
    <section id="guides" className="relative py-24">
      <div className="relative z-10 max-w-6xl mx-auto px-6 lg:px-8">
        <div className="text-center mb-14">
          <span className="inline-block text-xs font-semibold tracking-widest uppercase text-zen-caribbean-green mb-4">
            {l.eyebrow}
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-zen-anti-flash mb-4">{l.title}</h2>
          <p className="text-zen-text-muted">{l.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {GUIDES.map((guide) => (
            <Link
              key={guide.href}
              href={guide.href}
              className="group flex flex-col justify-between gap-4 rounded-xl border border-zen-border-soft bg-zen-surface p-5 hover:border-zen-caribbean-green/40 transition-colors duration-200"
            >
              <span>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zen-caribbean-green mb-2">
                  {guide.tag[locale]}
                </span>
                <span className="block text-sm font-semibold leading-snug text-zen-anti-flash group-hover:text-zen-caribbean-green transition-colors duration-200">
                  {guide.title[locale]}
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-zen-anti-flash/40 group-hover:text-zen-caribbean-green transition-colors duration-200" />
            </Link>
          ))}
        </div>

        <div className="text-center mt-10">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-sm font-medium text-zen-caribbean-green hover:underline"
          >
            {l.all}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
