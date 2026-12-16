import { getAllPosts } from "@/lib/blog";

export const SITE_URL = "https://www.zen-trader.com";

/**
 * Fechas reales de última modificación de cada página estática.
 * Actualízalas cuando cambie el contenido (no usar new Date(): Google deja de confiar en lastmod).
 * /login y /register son noindex y las URLs con redirección (next.config.mjs) no van aquí.
 */
const STATIC_PAGES: Array<{ path: string; lastModified: string }> = [
  { path: "", lastModified: "2026-12-14" },
  { path: "/pricing", lastModified: "2026-11-22" },
  { path: "/partners", lastModified: "2026-12-16" },
  { path: "/about", lastModified: "2026-11-22" },
  { path: "/vs/tradezella", lastModified: "2026-11-22" },
  { path: "/vs/edgewonk", lastModified: "2026-11-22" },
  { path: "/vs/tradersync", lastModified: "2026-11-22" },
  { path: "/vs/tradervue", lastModified: "2026-11-22" },
  { path: "/tools", lastModified: "2026-11-22" },
  { path: "/tools/consistency-rule-calculator", lastModified: "2026-11-22" },
  { path: "/tools/trailing-drawdown-calculator", lastModified: "2026-11-22" },
  { path: "/trading-journal-template", lastModified: "2026-11-22" },
  { path: "/ftmo", lastModified: "2026-05-28" },
  { path: "/apex-trader-funding", lastModified: "2026-05-28" },
  { path: "/topstep", lastModified: "2026-05-28" },
];

export interface IndexableUrl {
  url: string;
  /** YYYY-MM-DD */
  lastModified: string;
}

/** Todas las URLs indexables del sitio (sitemap.xml e IndexNow usan esta misma lista). */
export function getIndexableUrls(): IndexableUrl[] {
  const posts = getAllPosts();
  const latestPost = posts.reduce<string>(
    (max, p) => (p.updatedAt > max ? p.updatedAt : max),
    "2026-01-01"
  );

  return [
    ...STATIC_PAGES.map((p) => ({ url: `${SITE_URL}${p.path}`, lastModified: p.lastModified })),
    { url: `${SITE_URL}/blog`, lastModified: latestPost },
    ...posts.map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
