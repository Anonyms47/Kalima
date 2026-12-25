// Applique les migrations en attente lors de la construction du site en production (Vercel).
// - ne fait rien hors production (les déploiements de test n'ont pas accès à la base) ;
// - ne touche qu'aux migrations 010 et suivantes : les précédentes sont déjà dans la base ;
// - chaque migration est une transaction : en cas d'erreur, la construction échoue et la version
//   précédente du site reste en ligne ;
// - un verrou empêche deux constructions simultanées de migrer en même temps.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const FIRST_MANAGED = "010";

if (process.env.VERCEL_ENV !== "production") {
  console.log("[migrations] Hors production : rien à appliquer.");
  process.exit(0);
}
const raw = process.env.DATABASE_URL;
if (!raw) {
  console.warn("[migrations] DATABASE_URL absente : migrations non appliquées.");
  process.exit(0);
}

// Même règle que src/lib/server/db.ts : le mode « session » du pooler Supabase utilise le port 5432.
function resolveUrl(url: string) {
  if (process.env.DATABASE_POOL_MODE !== "session") return url;
  try {
    const u = new URL(url);
    if (u.hostname.endsWith(".pooler.supabase.com") && u.port === "6543") u.port = "5432";
    return u.toString();
  } catch {
    return url;
  }
}

const sql = postgres(resolveUrl(raw), { max: 1, prepare: false, connect_timeout: 20, onnotice: () => {} });
try {
  await sql`select pg_advisory_lock(827361)`;
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  // Table interne : protégée comme les autres (aucun accès par l'API publique de Supabase).
  await sql`alter table schema_migrations enable row level security`;
  const applied = new Set((await sql<{ name: string }[]>`select name from schema_migrations`).map((r) => r.name));
  const dir = path.join(import.meta.dirname, "..", "db", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql") && f.slice(0, 3) >= FIRST_MANAGED).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const content = await readFile(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(content);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`[migrations] Appliquée : ${file}`);
    count++;
  }
  console.log(count ? `[migrations] ${count} migration(s) appliquée(s).` : "[migrations] Base à jour.");
} finally {
  await sql`select pg_advisory_unlock(827361)`.catch(() => {});
  await sql.end();
}
