import { NextResponse } from "next/server";
import { z } from "zod";
import { getUrlsToSubmit, submitToIndexNow } from "@/lib/seo/indexnow";

const querySchema = z.object({
  // all=1 → todas las URLs del sitemap; si no, solo las modificadas en los últimos `days` días
  all: z.enum(["1"]).optional(),
  days: z.coerce.number().int().min(1).max(365).default(2),
});

/**
 * Avisa a IndexNow de las URLs nuevas o modificadas.
 * Cron diario (vercel.json) o a mano:
 *   GET /api/cron/indexnow            → modificadas en los últimos 2 días
 *   GET /api/cron/indexnow?all=1      → todo el sitemap
 * Header: Authorization: Bearer <CRON_SECRET>
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({
    all: searchParams.get("all") ?? undefined,
    days: searchParams.get("days") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }

  const urls = getUrlsToSubmit(parsed.data.all ? null : parsed.data.days);
  const result = await submitToIndexNow(urls);

  return NextResponse.json({
    status: result.status,
    urls_submitted: result.submitted.length,
    urls: result.submitted,
  });
}
