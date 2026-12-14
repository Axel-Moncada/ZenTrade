/**
 * Lectura de las cookies de GA4 para el Measurement Protocol.
 * - `_ga`            → "GA1.1.1234567890.1700000000"  → client_id "1234567890.1700000000"
 * - `_ga_<STREAM>`   → "GS1.1.1700000000.3.1..."      → session_id "1700000000"
 *                      "GS2.1.s1700000000$o3$g1..."   → session_id "1700000000"
 */

export const GA_MEASUREMENT_ID = "G-DD0ZL0XYVT";
export const GA_SESSION_COOKIE = `_ga_${GA_MEASUREMENT_ID.replace(/^G-/, "")}`;

export function parseGaClientId(value: string | undefined | null): string | null {
  if (!value) return null;
  const match = value.match(/^GA\d+\.\d+\.(\d+\.\d+)$/);
  return match ? match[1] : null;
}

export function parseGaSessionId(value: string | undefined | null): string | null {
  if (!value) return null;
  const v2 = value.match(/^GS2\.\d+\.s(\d+)/);
  if (v2) return v2[1];
  const v1 = value.match(/^GS1\.\d+\.(\d+)\./);
  return v1 ? v1[1] : null;
}
