import { describe, expect, it } from "vitest";
import {
  externalReferrerHost,
  nextAttribution,
  parseAttribution,
  primaryLanguage,
  serializeAttribution,
  type VisitContext,
} from "@/lib/analytics/attribution";

const q = (s: string) => new URLSearchParams(s);
const v = (pathname: string, country: string | null, extra: Partial<VisitContext> = {}): VisitContext => ({
  pathname,
  country,
  referer: null,
  acceptLanguage: null,
  host: "www.zen-trader.com",
  ...extra,
});

describe("nextAttribution (first-touch)", () => {
  it("guarda UTM, gclid, página y país en la primera visita pagada", () => {
    const a = nextAttribution(null, q("utm_source=google&utm_medium=cpc&utm_term=prop%20firm%20trading%20journal&gclid=TEST123"), v("/", "US"));
    expect(a).toMatchObject({ utm_source: "google", utm_medium: "cpc", utm_term: "prop firm trading journal", gclid: "TEST123", landing_path: "/", country: "US" });
  });

  it("no pisa la atribución existente con otra visita orgánica o con UTM sin click ID", () => {
    const first = nextAttribution(null, q("utm_source=google&gclid=A"), v("/", "US"));
    expect(nextAttribution(first, q(""), v("/pricing", "US"))).toBeNull();
    expect(nextAttribution(first, q("utm_source=newsletter"), v("/blog", "US"))).toBeNull();
  });

  it("un gclid o fbclid nuevo reemplaza la atribución (nuevo clic pagado)", () => {
    const first = nextAttribution(null, q("utm_source=google&gclid=A"), v("/", "US"));
    const next = nextAttribution(first, q("utm_source=facebook&fbclid=F1"), v("/vs/tradezella", "US"));
    expect(next).toMatchObject({ utm_source: "facebook", fbclid: "F1", landing_path: "/vs/tradezella" });
    expect(next?.gclid).toBeUndefined();
    expect(nextAttribution(first, q("gclid=A"), v("/", "US"))).toBeNull();
  });

  it("guarda país y página de entrada en tráfico directo; ignora países inválidos", () => {
    expect(nextAttribution(null, q(""), v("/", "CO"))).toMatchObject({ country: "CO", landing_path: "/" });
    expect(nextAttribution(null, q(""), v("/", null))).toBeNull();
    expect(nextAttribution(null, q("utm_source=x"), v("/", "XX1"))?.country).toBeUndefined();
  });

  it("serializa y parsea la cookie; descarta basura", () => {
    const a = nextAttribution(null, q("utm_campaign=launch"), v("/", "US"))!;
    expect(parseAttribution(serializeAttribution(a))).toEqual(a);
    expect(parseAttribution("not-json")).toBeNull();
    expect(parseAttribution(encodeURIComponent(JSON.stringify({ utm_source: "x".repeat(500) })))).toBeNull();
  });

  it("guarda el host del referrer externo y el idioma del navegador (T2.5)", () => {
    const a = nextAttribution(null, q(""), v("/blog/x", "US", {
      referer: "https://www.google.com/search?q=prop+firm+journal",
      acceptLanguage: "en-US,en;q=0.9",
    }));
    expect(a).toMatchObject({ referrer: "google.com", browser_language: "en-US", landing_path: "/blog/x" });
  });

  it("ignora referrers internos e inválidos; el referrer solo basta para guardar la visita", () => {
    expect(externalReferrerHost("https://www.zen-trader.com/pricing", "www.zen-trader.com")).toBeNull();
    expect(externalReferrerHost("https://zen-trader.com/", "www.zen-trader.com")).toBeNull();
    expect(externalReferrerHost("not a url", "www.zen-trader.com")).toBeNull();
    expect(nextAttribution(null, q(""), v("/", null, { referer: "https://reddit.com/r/FuturesTrading" }))?.referrer).toBe("reddit.com");
  });

  it("el referrer es first-touch; el idioma se completa si faltaba", () => {
    const first = nextAttribution(null, q("utm_source=google&gclid=A"), v("/", "US"))!;
    const later = nextAttribution(first, q(""), v("/pricing", "US", { referer: "https://bing.com/", acceptLanguage: "es-CO,es;q=0.9" }));
    expect(later).toMatchObject({ browser_language: "es-CO", gclid: "A" });
    expect(later?.referrer).toBeUndefined();
    expect(primaryLanguage("*")).toBeNull();
  });
});
