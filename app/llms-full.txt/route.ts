import { buildLlmsFullTxt } from "@/lib/seo/llms";

// Se regenera cada hora: posts programados y cambios de precio entran sin redeploy
export const revalidate = 3600;

export function GET() {
  return new Response(buildLlmsFullTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
