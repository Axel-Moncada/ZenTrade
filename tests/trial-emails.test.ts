import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSyncDb, fakeSupabase } from "./helpers/sync-db";

interface Sent {
  from: string;
  replyTo: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
}
const h = vi.hoisted(() => ({ db: null as PGlite | null, fail: false, sent: [] as unknown[] }));
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (email: unknown) => {
        if (h.fail) return { error: { message: "down" } };
        h.sent.push(email);
        return { error: null };
      },
    };
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: fakeSupabase(() => h.db!) }));

import { dueTrialEmail, firstName, trialEmailCopy, type TrialEmailKind } from "@/lib/trial/trial-email-copy";
import { renderTrialEmail } from "@/lib/trial/trial-email-html";
import { sendDueTrialEmails, sendTrialWelcome } from "@/lib/trial/trial-emails";

const USER = "00000000-0000-4000-8000-000000000001";
const DAY = 86_400_000;
const START = new Date("2027-01-04T18:00:00Z"); // 1 p. m. ET
const END = new Date(START.getTime() + 7 * DAY);
/** Ejecución del cron (14:00 UTC) n días después del registro */
const cron = (n: number) => new Date(Date.parse("2027-01-04T14:00:00Z") + n * DAY);
const sent = () => h.sent as Sent[];
const run = (sql: string) => h.db!.exec(sql);

beforeAll(async () => {
  process.env.EMAIL_UNSUBSCRIBE_SECRET = "test-secret";
  h.db = await createSyncDb();
  await run(`
    alter table profiles add column full_name text, add column is_suspected_bot boolean default false;
    alter table subscriptions add column processor_subscription_id text;
    create table trial_grants (user_id uuid, granted_at timestamptz, ends_at timestamptz, source text default 'signup');`);
  const migration = readFileSync("supabase/035_trial_emails.sql", "utf8");
  await run(migration);
  await run(migration); // debe poder ejecutarse dos veces
}, 60_000);

beforeEach(async () => {
  h.sent.length = 0;
  h.fail = false;
  process.env.COMPANY_POSTAL_ADDRESS = "1 Test St, Cali";
  await run(`
    delete from trial_emails; delete from trial_grants; delete from subscriptions; delete from email_unsubscribes; delete from profiles;
    insert into profiles (id, email, full_name) values ('${USER}', 'ann@example.com', 'Ann Lee');
    insert into trial_grants (user_id, granted_at, ends_at) values ('${USER}', '${START.toISOString()}', '${END.toISOString()}');
    insert into subscriptions (user_id, plan_key, status, processor_subscription_id)
      values ('${USER}', 'zenmode', 'on_trial', 'trial-zenmode-${USER}');`);
});

describe("calendario", () => {
  it("un cron diario cubre cada correo, sin importar la hora del registro", () => {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const days of [7, 30]) {
        const start = new Date(Date.UTC(2027, 0, 4, hour, 30));
        const end = new Date(start.getTime() + days * DAY);
        const kinds = new Set<TrialEmailKind>();
        for (let d = 0; d < days + 5; d += 1) {
          const now = cron(d);
          const kind = now > start ? dueTrialEmail(start.toISOString(), end.toISOString(), now) : null;
          if (kind) kinds.add(kind);
        }
        expect([...kinds], `${hour}h ${days}d`).toEqual(["e0", "e3", "e5", "e7", "e8"]);
      }
    }
  });
});

describe("textos", () => {
  const data = { name: "Ann Lee", endsAt: END.toISOString(), trades: 0, now: cron(7) };
  it("no usa las frases prohibidas ni deja variables sin llenar", () => {
    for (const kind of ["e0", "e3", "e5", "e7", "e8"] as const) {
      const { subject, body } = trialEmailCopy(kind, data);
      expect(`${subject} ${body}`).not.toMatch(/free trial|money-back|no questions|undefined|NaN|[{}]/i);
      expect(body.startsWith("Hi Ann,")).toBe(true);
    }
  });
  it("el diseño conserva el texto completo y pone un solo botón donde toca", () => {
    const plain = (html: string) =>
      html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    for (const [kind, trades] of [["e0", 0], ["e3", 0], ["e3", 2], ["e5", 0], ["e7", 0], ["e8", 0]] as const) {
      const copy = trialEmailCopy(kind, { ...data, trades });
      const { html, text, subject } = renderTrialEmail(kind, { ...data, trades }, null);
      for (const paragraph of copy.body.split("\n\n")) expect(plain(html)).toContain(paragraph.replace(/https:\/\/www\./g, ""));
      expect(text.startsWith(copy.body)).toBe(true);
      expect(subject.endsWith(copy.highlight)).toBe(true);
      expect(html.match(/&rarr;/g)?.length ?? 0).toBe(kind === "e8" ? 0 : 1);
    }
  });
  it("e7 dice hoy o mañana según la fecha del Este", () => {
    expect(trialEmailCopy("e7", data).subject).toBe("ZenMode ends today");
    expect(trialEmailCopy("e7", { ...data, now: cron(6) }).subject).toBe("ZenMode ends tomorrow");
  });
  it("un nombre raro no llega al saludo", () => {
    expect(firstName("https://spam.example buy")).toBe("there");
    expect(firstName(null)).toBe("there");
    expect(firstName("José Pérez")).toBe("José");
  });
});

describe("envíos", () => {
  it("e0 sale una sola vez, desde info@ y sin pie promocional", async () => {
    await sendTrialWelcome(USER, "ann@example.com", END.toISOString());
    await sendTrialWelcome(USER, "ann@example.com", END.toISOString());
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ from: "Axel from ZenTrade <info@zen-trader.com>", replyTo: "info@zen-trader.com", to: "ann@example.com" });
    expect(sent()[0].headers).toBeUndefined();
    expect(sent()[0].text).not.toContain("Unsubscribe");
  });
  it("e3 cambia si ya hay trades", async () => {
    await sendDueTrialEmails(cron(4));
    expect(sent()[0].subject).toBe("Your journal is still empty");
  });
  it("e5 lleva dirección, baja y encabezado de un clic, y no se repite", async () => {
    expect((await sendDueTrialEmails(cron(5))).e5).toBe(1);
    expect((await sendDueTrialEmails(cron(5))).e5).toBe(0);
    expect(sent()).toHaveLength(1);
    expect(sent()[0].text).toContain("1 Test St, Cali");
    expect(sent()[0].html).toMatch(/href="https:[^"]*\/api\/email\/unsubscribe\?[^"]*"[^>]*>Unsubscribe</);
    expect(sent()[0].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });
  it("sin dirección postal no salen los promocionales", async () => {
    delete process.env.COMPANY_POSTAL_ADDRESS;
    await sendDueTrialEmails(cron(5));
    expect(sent()).toHaveLength(0);
  });
  it.each([
    ["pagó", `update subscriptions set processor_subscription_id = 'I-ABC', status = 'active'`],
    ["es una reactivación", `update trial_grants set source = 'reactivation'`],
    ["se dio de baja", `insert into email_unsubscribes values ('ann@example.com')`],
    ["está marcada como bot", `update profiles set is_suspected_bot = true`],
  ])("no escribe a quien %s", async (_case, sql) => {
    await run(sql);
    for (const day of [5, 7, 8]) await sendDueTrialEmails(cron(day));
    expect(sent()).toHaveLength(0);
  });
  it("si Resend falla, se reintenta en la siguiente ejecución", async () => {
    h.fail = true;
    await sendDueTrialEmails(cron(8));
    h.fail = false;
    expect((await sendDueTrialEmails(cron(9))).e8).toBe(1);
  });
});
