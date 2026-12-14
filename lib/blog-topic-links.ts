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

interface TopicRule {
  /** Palabras que se buscan en slug, tags, keywords y categoría del post */
  match: RegExp;
  link: TopicLink;
}

const RULES: TopicRule[] = [
  {
    match: /apex/i,
    link: { href: "/apex-trader-funding", label: "Apex Trader Funding rules & tracker", description: "Trailing drawdown, consistency and payout rules in one place." },
  },
  {
    match: /topstep/i,
    link: { href: "/topstep", label: "Topstep Combine rules & tracker", description: "Daily loss limit, maximum loss limit and consistency for the Combine." },
  },
  {
    match: /ftmo/i,
    link: { href: "/ftmo", label: "FTMO rules & tracker", description: "Max daily loss, max loss and profit target, tracked per account." },
  },
  {
    match: /consisten/i,
    link: { href: "/tools/consistency-rule-calculator", label: "Free consistency rule calculator", description: "Check whether your best day breaks the rule before you request a payout." },
  },
  {
    match: /drawdown|daily-loss|max-daily|position-sizing|loss limit/i,
    link: { href: "/tools/trailing-drawdown-calculator", label: "Free trailing drawdown calculator", description: "See where your liquidation floor sits after every trade." },
  },
  {
    match: /journal|template|plantilla|review/i,
    link: { href: "/trading-journal-template", label: "Free trading journal template", description: "The fields prop firm traders should log on every trade." },
  },
  {
    match: /tradezella/i,
    link: { href: "/vs/tradezella", label: "ZenTrade vs TradeZella", description: "Feature-by-feature comparison for prop firm traders." },
  },
  {
    match: /edgewonk/i,
    link: { href: "/vs/edgewonk", label: "ZenTrade vs Edgewonk", description: "Feature-by-feature comparison for prop firm traders." },
  },
];

/** Hubs por defecto cuando el post no coincide con suficientes temas */
const FALLBACK: TopicLink[] = [RULES[0].link, RULES[1].link, RULES[2].link];

const MAX_LINKS = 4;

export function getTopicLinks(post: BlogPost): TopicLink[] {
  const haystack = [post.slug, post.category, ...post.tags, ...post.keywords].join(" ");
  const links: TopicLink[] = [];
  const add = (link: TopicLink) => {
    if (links.length < MAX_LINKS && !links.some((l) => l.href === link.href)) links.push(link);
  };

  for (const rule of RULES) {
    if (rule.match.test(haystack)) add(rule.link);
  }
  if (links.length < 2) FALLBACK.forEach(add);
  return links;
}
