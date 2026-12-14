import { SITE_URL, getIndexableUrls } from "@/lib/seo/site-urls";

/**
 * IndexNow (Bing, Yandex, Seznam…; ChatGPT Search y Copilot usan el índice de Bing).
 * La clave se sirve en public/<KEY>.txt. Solo se envían URLs del sitemap:
 * nunca URLs con redirección ni noindex.
 */
export const INDEXNOW_KEY = "2d613df4c8ef3a57663c043917582bd0";
const HOST = new URL(SITE_URL).host;

export interface IndexNowResult {
  status: number;
  submitted: string[];
}

/** URLs del sitemap modificadas en los últimos `days` días (o todas si days es null). */
export function getUrlsToSubmit(days: number | null): string[] {
  const all = getIndexableUrls();
  if (days === null) return all.map((u) => u.url);
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  const cutoff = since.toISOString().slice(0, 10);
  return all.filter((u) => u.lastModified >= cutoff).map((u) => u.url);
}

export async function submitToIndexNow(urls: string[]): Promise<IndexNowResult> {
  if (urls.length === 0) return { status: 204, submitted: [] };

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
      urlList: urls,
    }),
  });
  return { status: res.status, submitted: urls };
}
