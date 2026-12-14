import type { Metadata } from "next";
import { getAllPosts, getBlogPostLang } from "@/lib/blog";
import PostCard from "@/components/blog/post-card";
import PublicNavbar from "@/components/landing/public-navbar";
import PublicFooter from "@/components/landing/public-footer";
import { createClient } from "@/lib/supabase/server";

// Revalida cada hora — posts programados aparecen sin redeploy
export const revalidate = 3600;

const SITE_URL = "https://www.zen-trader.com";

export const metadata: Metadata = {
  title: "Blog de Trading en Español — Guías de Fondeo y Futuros",
  description:
    "Guías en español sobre trading de futuros, cómo pasar evaluaciones de Apex, TopStep, FTMO y Uprofit, y cómo llevar un journal de trading.",
  alternates: {
    canonical: `${SITE_URL}/es/blog`,
    languages: {
      en: `${SITE_URL}/blog`,
      es: `${SITE_URL}/es/blog`,
      "x-default": `${SITE_URL}/blog`,
    },
  },
  openGraph: {
    title: "Blog de Trading en Español | Zentrade",
    description: "Guías prácticas sobre futuros, empresas de fondeo y journals de trading.",
    type: "website",
    url: `${SITE_URL}/es/blog`,
    locale: "es_ES",
  },
};

export default async function SpanishBlogPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const posts = getAllPosts().filter((p) => getBlogPostLang(p) === "es");

  return (
    <div className="min-h-screen bg-zen-rich-black">
      <PublicNavbar isAuthenticated={!!user} />
      <main lang="es" className="max-w-7xl mx-auto px-6 lg:px-8 pt-32 pb-24">
        <div className="mb-14 max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zen-caribbean-green">
            Blog de Zentrade
          </span>
          <h1 className="mt-4 text-4xl lg:text-5xl font-bold text-zen-anti-flash leading-tight mb-4">
            Recursos para <span className="text-zen-caribbean-green">traders de futuros</span>
          </h1>
          <p className="text-zen-anti-flash/60 text-lg leading-relaxed">
            Guías prácticas para pasar evaluaciones de fondeo (Apex, TopStep, FTMO, Uprofit) y llevar
            un journal de trading que de verdad mejore tus resultados.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
