// Mesure raisonnable de la charge et des connexions à la base (à lancer en local, jamais sur la production).
// Usage : BASE_URL=http://localhost:3200 DATABASE_URL=... tsx scripts/load-check.mts [concurrence] [requêtes par page]
// Relève, pour chaque page publique : requêtes SQL par visite, durée, erreurs ; et le pic de connexions ouvertes sur la base.
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const url = process.env.DATABASE_URL;
if (!url || !/localhost|127\.0\.0\.1/.test(url)) {
  console.error("DATABASE_URL local requise : cet outil ne se lance jamais sur la production.");
  process.exit(1);
}
// Pour compter les requêtes SQL : lancer le serveur avec DATABASE_QUERY_LOG=1 et rediriger sa sortie vers SERVER_LOG.
const SERVER_LOG = process.env.SERVER_LOG;
const concurrency = Number(process.argv[2] ?? 20);
const perPage = Number(process.argv[3] ?? 60);
const PAGES = ["/", "/gourmandises", "/gourmandises/gaufres", "/panier", "/box-famille", "/evenements", "/contact", "/infos/conditions-de-vente", "/infos/informations-alimentaires", "/sitemap.xml"];

const monitor = postgres(url, { max: 1, onnotice: () => {} });
const db = (await monitor<{ current_database: string }[]>`select current_database()`)[0].current_database;
const statements = async () => {
  if (!SERVER_LOG) return 0;
  const log = await readFile(SERVER_LOG, "utf8").catch(() => "");
  return log.split("[sql]").length - 1;
};
const connections = async () =>
  Number((await monitor<{ n: string }[]>`select count(*)::text as n from pg_stat_activity where datname = ${db} and pid <> pg_backend_pid() and state is not null`)[0].n);

let peak = 0;
const sampler = setInterval(async () => (peak = Math.max(peak, await connections())), 50);

console.log(`Concurrence ${concurrency}, ${perPage} visites par page, base ${db}`);
console.log("page".padEnd(36), "SQL/visite".padStart(11), "médiane".padStart(9), "p95".padStart(8), "erreurs".padStart(8));

let totalErrors = 0;
for (const path of PAGES) {
  await fetch(BASE + path).then((r) => r.arrayBuffer()); // chauffe
  await new Promise((r) => setTimeout(r, 300));
  const before = await statements();
  const times: number[] = [];
  let errors = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < perPage) {
        next++;
        const start = performance.now();
        try {
          const response = await fetch(BASE + path);
          await response.arrayBuffer();
          if (response.status !== 200) errors++;
        } catch {
          errors++;
        }
        times.push(performance.now() - start);
      }
    }),
  );
  await new Promise((r) => setTimeout(r, 300));
  const perVisit = (await statements()) - before;
  times.sort((a, b) => a - b);
  totalErrors += errors;
  console.log(
    path.padEnd(36),
    (perVisit / perPage).toFixed(1).padStart(11),
    `${times[Math.floor(times.length / 2)].toFixed(0)} ms`.padStart(9),
    `${times[Math.floor(times.length * 0.95)].toFixed(0)} ms`.padStart(8),
    String(errors).padStart(8),
  );
}
clearInterval(sampler);
peak = Math.max(peak, await connections());
console.log(`\nPic de connexions ouvertes sur la base : ${peak}`);
console.log(`Erreurs au total : ${totalErrors}`);
await monitor.end();
process.exit(totalErrors ? 1 : 0);
