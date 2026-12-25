// Sauvegarde des données de KALIMA : base de données (format PostgreSQL) et photos des produits.
//
//   npm run backup                          → base seulement
//   npm run backup -- --photos              → base + photos (clé de stockage requise)
//   BACKUP_PASSPHRASE=… npm run backup      → fichier chiffré (AES-256-GCM), recommandé : il contient des données personnelles
//   npm run backup -- --decrypt fichier.enc → déchiffre un fichier produit par la commande ci-dessus
//
// Variables : DATABASE_URL (obligatoire), SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + STORAGE_BUCKET (pour --photos).
// Le dossier « backups/ » est ignoré par Git. Aucun secret n'est écrit dans les fichiers produits : les sessions, codes et liens
// de connexion (données temporaires) sont exclus de la sauvegarde.
import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const args = process.argv.slice(2);
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const outDir = path.join(process.cwd(), "backups");
const MAGIC = Buffer.from("KALIMA-BACKUP-1");

function encrypt(data: Buffer, passphrase: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

function decrypt(data: Buffer, passphrase: string) {
  if (!data.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Ce fichier n'est pas une sauvegarde KALIMA chiffrée.");
  let offset = MAGIC.length;
  const salt = data.subarray(offset, (offset += 16));
  const iv = data.subarray(offset, (offset += 12));
  const tag = data.subarray(offset, (offset += 16));
  const decipher = createDecipheriv("aes-256-gcm", scryptSync(passphrase, salt, 32), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(offset)), decipher.final()]);
}

function run(command: string, commandArgs: string[], env: Record<string, string | undefined>) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, commandArgs, { env: env as NodeJS.ProcessEnv, stdio: ["ignore", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} a échoué (code ${code}).`))));
  });
}

async function main() {
  const decryptIndex = args.indexOf("--decrypt");
  if (decryptIndex !== -1) {
    const file = args[decryptIndex + 1];
    const passphrase = process.env.BACKUP_PASSPHRASE;
    if (!file || !passphrase) throw new Error("Usage : BACKUP_PASSPHRASE=… npm run backup -- --decrypt backups/fichier.dump.enc");
    const target = file.replace(/\.enc$/, "");
    await writeFile(target, decrypt(await readFile(file), passphrase), { mode: 0o600 });
    console.log(`Fichier déchiffré : ${target}`);
    return;
  }

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant.");
  await mkdir(outDir, { recursive: true, mode: 0o700 });

  // 1. Base de données : schéma et données, sans les données temporaires de connexion.
  // L'adresse est transmise par variables d'environnement (jamais en argument visible dans la liste des processus).
  const parsed = new URL(url);
  const local = /^(localhost|127\.0\.0\.1)$/.test(parsed.hostname);
  // pg_dump a besoin d'une connexion « session » : sur le pooler Supabase, le port 5432 (et non 6543).
  const port = parsed.hostname.endsWith(".pooler.supabase.com") && parsed.port === "6543" ? "5432" : parsed.port || "5432";
  const dump = path.join(outDir, `kalima-${stamp}.dump`);
  await run(
    "pg_dump",
    [
      "--format=custom", "--no-owner", "--no-privileges", "--schema=public",
      "--exclude-table-data=public.sessions", "--exclude-table-data=public.login_codes",
      "--exclude-table-data=public.login_links", "--exclude-table-data=public.rate_limits", "--exclude-table-data=public.push_subscriptions",
      `--file=${dump}`,
    ],
    {
      PATH: process.env.PATH,
      PGHOST: parsed.hostname,
      PGPORT: port,
      PGUSER: decodeURIComponent(parsed.username),
      PGPASSWORD: decodeURIComponent(parsed.password),
      PGDATABASE: parsed.pathname.slice(1),
      PGSSLMODE: local ? "prefer" : "require",
      PGCONNECT_TIMEOUT: "20",
    },
  );
  console.log(`Base sauvegardée : ${dump}`);

  // 2. Photos (facultatif).
  if (args.includes("--photos")) {
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.STORAGE_BUCKET ?? "produits";
    if (!supabaseUrl || !key) throw new Error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont nécessaires pour sauvegarder les photos.");
    const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
    try {
      const rows = await sql<{ storage_path: string }[]>`select distinct storage_path from product_images where storage_path is not null`;
      const photosDir = path.join(outDir, `photos-${stamp}`);
      let saved = 0;
      for (const { storage_path } of rows) {
        const response = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${storage_path}`, { headers: { Authorization: `Bearer ${key}` } });
        if (!response.ok) {
          console.warn(`Photo ignorée (${response.status}) : ${storage_path}`);
          continue;
        }
        const target = path.join(photosDir, storage_path);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, Buffer.from(await response.arrayBuffer()));
        saved++;
      }
      console.log(`${saved} photo(s) sauvegardée(s) dans ${photosDir}`);
    } finally {
      await sql.end();
    }
  }

  // 3. Chiffrement du fichier de base (recommandé).
  const passphrase = process.env.BACKUP_PASSPHRASE;
  if (passphrase) {
    await writeFile(`${dump}.enc`, encrypt(await readFile(dump), passphrase), { mode: 0o600 });
    await rm(dump);
    console.log(`Fichier chiffré : ${dump}.enc (le fichier non chiffré a été supprimé)`);
  } else {
    console.warn("Attention : sauvegarde non chiffrée. Elle contient des données personnelles : définissez BACKUP_PASSPHRASE.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
