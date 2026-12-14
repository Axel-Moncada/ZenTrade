import { describe, expect, it } from "vitest";
import { parseGaClientId, parseGaSessionId } from "@/lib/analytics/ga-cookies";
import { defaultDestination, emailLinkSchema, safeNextPath } from "@/lib/auth/email-link";

describe("GA4 cookies", () => {
  it("extrae el client_id de _ga", () => {
    expect(parseGaClientId("GA1.1.1234567890.1700000000")).toBe("1234567890.1700000000");
    expect(parseGaClientId("GA1.2.987.654")).toBe("987.654");
  });

  it("rechaza valores raros", () => {
    expect(parseGaClientId(undefined)).toBeNull();
    expect(parseGaClientId("")).toBeNull();
    expect(parseGaClientId("GA1.1.abc.def")).toBeNull();
    expect(parseGaClientId("GA1.1.1.2; drop table")).toBeNull();
  });

  it("extrae el session_id en formato GS1 y GS2", () => {
    expect(parseGaSessionId("GS1.1.1700000000.3.1.1700000100.0.0.0")).toBe("1700000000");
    expect(parseGaSessionId("GS2.1.s1700000000$o3$g1$t1700000100$j60$l0$h0")).toBe("1700000000");
    expect(parseGaSessionId("nope")).toBeNull();
  });
});

describe("Enlaces de email (token_hash)", () => {
  it("valida tipos conocidos", () => {
    expect(emailLinkSchema.safeParse({ token_hash: "pkce_abcdef123456", type: "email" }).success).toBe(true);
    expect(emailLinkSchema.safeParse({ token_hash: "pkce_abcdef123456", type: "recovery" }).success).toBe(true);
    expect(emailLinkSchema.safeParse({ token_hash: "pkce_abcdef123456", type: "admin" }).success).toBe(false);
    expect(emailLinkSchema.safeParse({ token_hash: "x", type: "email" }).success).toBe(false);
  });

  it("evita open redirects en ?next", () => {
    expect(safeNextPath("/dashboard/billing", "/dashboard")).toBe("/dashboard/billing");
    expect(safeNextPath("https://evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("//evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath(undefined, "/dashboard")).toBe("/dashboard");
  });

  it("manda cada tipo a su destino", () => {
    expect(defaultDestination("email")).toBe("/dashboard");
    expect(defaultDestination("signup")).toBe("/dashboard");
    expect(defaultDestination("recovery")).toBe("/reset-password");
  });
});
