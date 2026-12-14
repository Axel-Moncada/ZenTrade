import type { BlogPost } from "@/lib/blog";

/**
 * Enlaces internos desde cada post hacia los hubs de prop firms, las calculadoras
 * y las comparativas. Refuerzan el enlazado interno (GSC 2026-12-13: 66 URLs
 * "descubiertas sin indexar") y llevan al lector a páginas de conversión.
 * Solo enlaza a páginas que existen hoy.
 */
export interface TopicLink {
  href: string;
  label: string;
  description: string;
}

type Lang = "en" | "es";

interface TopicRule {
  /** Palabras que se buscan en slug, tags, keywords y categoría del post */
  match: RegExp;
  links: Record<Lang, TopicLink>;
}

const RULES: TopicRule[] = [
  {
    match: /apex/i,
    links: {
      en: { href: "/apex-trader-funding", label: "Apex Trader Funding rules & tracker", description: "Trailing drawdown, consistency and payout rules in one place." },
      es: { href: "/es/apex-trader-funding", label: "Reglas de Apex Trader Funding", description: "Drawdown trailing, consistencia y payouts en un solo lugar." },
    },
  },
  {
    match: /topstep/i,
    links: {
      en: { href: "/topstep", label: "Topstep Combine rules & tracker", description: "Daily loss limit, maximum loss limit and consistency for the Combine." },
      es: { href: "/es/topstep", label: "Reglas del Combine de Topstep", description: "Límite de pérdida diaria, pérdida máxima y consistencia del Combine." },
    },
  },
  {
    match: /ftmo/i,
    links: {
      en: { href: "/ftmo", label: "FTMO rules & tracker", description: "Max daily loss, max loss and profit target, tracked per account." },
      es: { href: "/es/ftmo", label: "Reglas de FTMO", description: "Pérdida diaria, pérdida máxima y objetivo de ganancia por cuenta." },
    },
  },
  {
    match: /consisten/i,
    links: {
      en: { href: "/tools/consistency-rule-calculator", label: "Free consistency rule calculator", description: "Check whether your best day breaks the rule before you request a payout." },
      es: { href: "/tools/consistency-rule-calculator", label: "Calculadora de la regla de consistencia (gratis)", description: "Revisa si tu mejor día rompe la regla antes de pedir el payout." },
    },
  },
  {
    match: /drawdown|daily-loss|max-daily|position-sizing|loss limit/i,
    links: {
      en: { href: "/tools/trailing-drawdown-calculator", label: "Free trailing drawdown calculator", description: "See where your liquidation floor sits after every trade." },
      es: { href: "/tools/trailing-drawdown-calculator", label: "Calculadora de drawdown trailing (gratis)", description: "Mira dónde queda tu piso de liquidación después de cada trade." },
    },
  },
  {
    match: /journal|template|plantilla|review/i,
    links: {
      en: { href: "/trading-journal-template", label: "Free trading journal template", description: "The fields prop firm traders should log on every trade." },
      es: { href: "/trading-journal-template", label: "Plantilla de trading journal (gratis)", description: "Los campos que conviene registrar en cada trade." },
    },
  },
  {
    match: /tradezella/i,
    links: {
      en: { href: "/vs/tradezella", label: "Zentrade vs TradeZella", description: "Feature-by-feature comparison for prop firm traders." },
      es: { href: "/es/vs/tradezella", label: "Zentrade vs TradeZella", description: "Comparativa función por función para traders de fondeo." },
    },
  },
  {
    match: /edgewonk/i,
    links: {
      en: { href: "/vs/edgewonk", label: "Zentrade vs Edgewonk", description: "Feature-by-feature comparison for prop firm traders." },
      es: { href: "/es/vs/edgewonk", label: "Zentrade vs Edgewonk", description: "Comparativa función por función para traders de fondeo." },
    },
  },
];

/** Hubs por defecto cuando el post no coincide con suficientes temas */
const FALLBACK: Record<Lang, TopicLink[]> = {
  en: [RULES[0].links.en, RULES[1].links.en, RULES[2].links.en],
  es: [RULES[0].links.es, RULES[1].links.es, RULES[2].links.es],
};

const MAX_LINKS = 4;

export function getTopicLinks(post: BlogPost, lang: Lang): TopicLink[] {
  const haystack = [post.slug, post.category, ...post.tags, ...post.keywords].join(" ");
  const links: TopicLink[] = [];
  const add = (link: TopicLink) => {
    if (links.length < MAX_LINKS && !links.some((l) => l.href === link.href)) links.push(link);
  };

  for (const rule of RULES) {
    if (rule.match.test(haystack)) add(rule.links[lang]);
  }
  if (links.length < 2) FALLBACK[lang].forEach(add);
  return links;
}
