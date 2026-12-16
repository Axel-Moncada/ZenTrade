/**
 * T10.2: da 7 días de ZenMode a usuarios reales anteriores al 14 dic 2026 y exporta la lista para escribirles.
 * No envía correos. Requiere supabase/034_trial_source.sql.
 *
 *   npm run reactivate                         solo muestra el conteo y exporta una vista previa
 *   npm run reactivate -- --apply --limit 10   activa a los 10 primeros de la lista
 *   npm run reactivate -- --apply --all        activa a todos
 *
 * Correr con --apply el mismo día en que se mandan los correos: los 7 días empiezan ahí.
 * Quien ya recibió la prueba no vuelve a salir, así que se puede repetir por tandas.
 */
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import type { User } from "@supabase/supabase-js";

const OUT_DIR = path.join(process.cwd(), "PROYECTO GENERAL", "REPORTES");

async function main() {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean" },
      apply: { type: "boolean" },
      all: { type: "boolean" },
      limit: { type: "string" },
    },
  });
  const apply = values.apply === true && !values["dry-run"];
  const limit = values.limit === undefined ? null : Number(values.limit);
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) throw new Error("--limit debe ser un número entero mayor que 0");
  if (apply && (limit === null) !== (values.all === true)) throw new Error("Con --apply indica --limit N o --all (solo uno)");

  process.loadEnvFile(".env.local");
  // Después de cargar las variables: estos módulos las leen al importarse
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { emailHashForTrial, grantTrial, TRIAL_DAYS } = await import("@/lib/trial/signup-trial");
  const { exclusionReason, sortForOutreach, toCsv } = await import("@/lib/trial/reactivation");

  const must = <T>(result: { data: T | null; error: { message: string } | null }, what: string): T => {
    if (result.error || result.data === null) throw new Error(`${what}: ${result.error?.message ?? "sin datos"}`);
    return result.data;
  };
  /** Supabase devuelve máximo 1000 filas por consulta. */
  async function readAll<T>(table: string, columns: string, order: string): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += 1000) {
      const page = must(await supabaseAdmin.from(table).select(columns).order(order).range(from, from + 999), table) as T[];
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }
  const countBy = (rows: { user_id: string }[]) => {
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
    return counts;
  };

  const authUsers: User[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`usuarios: ${error.message}`);
    authUsers.push(...data.users);
    if (data.users.length < 1000) break;
  }

  interface Profile { id: string; full_name: string | null; is_suspected_bot: boolean | null; utm_source: string | null; country: string | null }
  interface Sub { user_id: string; status: string; current_period_end: string | null }
  const profiles = new Map((await readAll<Profile>("profiles", "id, full_name, is_suspected_bot, utm_source, country", "id")).map((p) => [p.id, p]));
  const subs = await readAll<Sub>("subscriptions", "user_id, status, current_period_end", "id");
  const grants = new Set((await readAll<{ email_hash: string }>("trial_grants", "email_hash", "email_hash")).map((g) => g.email_hash));
  const unsubscribed = new Set((await readAll<{ email: string }>("email_unsubscribes", "email", "email")).map((u) => u.email));
  const accounts = countBy(await readAll<{ user_id: string }>("accounts", "user_id", "id"));
  const trades = countBy(await readAll<{ user_id: string }>("trades", "user_id", "id"));
  const admins = new Set((process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean));

  const excluded: Record<string, number> = {};
  const candidates = sortForOutreach(
    authUsers.flatMap((u) => {
      const profile = profiles.get(u.id);
      if (!u.email || !profile) return [];
      const user = {
        id: u.id,
        email: u.email,
        name: profile.full_name,
        createdAt: u.created_at,
        confirmed: !!u.email_confirmed_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        isBot: profile.is_suspected_bot === true,
        isAdmin: admins.has(u.email.toLowerCase()),
        hadTrial: grants.has(emailHashForTrial(u.email)),
        unsubscribed: unsubscribed.has(u.email.toLowerCase()),
        subscriptions: subs.filter((s) => s.user_id === u.id),
        accounts: accounts.get(u.id) ?? 0,
        trades: trades.get(u.id) ?? 0,
        utmSource: profile.utm_source,
        country: profile.country,
      };
      const reason = exclusionReason(user);
      if (reason) {
        excluded[reason] = (excluded[reason] ?? 0) + 1;
        return [];
      }
      return [user];
    })
  );

  console.log(`Usuarios: ${authUsers.length}. Excluidos:`, excluded);
  console.log(`Pueden recibir ${TRIAL_DAYS} días de ZenMode: ${candidates.length}`);
  console.log(`  con trades: ${candidates.filter((c) => c.trades > 0).length}`);
  console.log(`  nunca iniciaron sesión: ${candidates.filter((c) => !c.lastSignInAt).length}`);

  if (!apply) {
    const file = path.join(OUT_DIR, "reactivacion-vista-previa.csv");
    writeFileSync(file, toCsv(candidates));
    console.log(`\nSimulación: no se cambió nada en la base.\nVista previa: ${file}`);
    return;
  }

  const granted = new Map<string, string>();
  for (const user of candidates.slice(0, limit ?? undefined)) {
    const result = await grantTrial(user, TRIAL_DAYS, "reactivation");
    if (result.granted) granted.set(user.id, result.endsAt);
    else console.error(`  ${user.email}: ${result.reason}`);
  }
  console.log(`\nActivados: ${granted.size}`);
  if (granted.size === 0) return;

  // Axel anota a mano en este archivo: nunca se sobrescribe
  const base = path.join(OUT_DIR, "reactivacion-usuarios");
  let file = `${base}.csv`;
  for (let n = 2; existsSync(file); n += 1) file = `${base}-${n}.csv`;
  writeFileSync(file, toCsv(candidates.filter((c) => granted.has(c.id)), granted));
  console.log(`Lista para los correos: ${file}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
