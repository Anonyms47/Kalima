import "server-only";
import { createECDH, hkdfSync } from "node:crypto";
import { sendNotification } from "web-push";
import { appUrl } from "../config";
import { LEGAL_FALLBACK } from "../legal";
import { sql } from "./db";

// Notifications sur le téléphone de l'équipe (norme Web Push, sans service payant).
// Le contenu est chiffré pour l'appareil ; il ne contient jamais le nom ni le numéro d'un client,
// car il s'affiche sur un écran verrouillé.

export type PushMessage = { title: string; body: string; url: string; tag: string };

/** Services de notification des navigateurs : le serveur n'écrit jamais à une autre adresse. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^[a-z0-9-]+\.google\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const MAX_DEVICES = 10;

export function isPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && endpoint.length <= 1000 && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

let keys: { publicKey: string; privateKey: string } | null = null;

/**
 * Clés d'identification du site auprès des services de notification, dérivées de SESSION_SECRET :
 * aucune variable à ajouter et aucune clé stockée. Si ce secret change, chaque appareil se réabonne
 * en rouvrant la page « Alertes ».
 */
export function vapidKeys() {
  if (keys) return keys;
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET manquant.");
  for (let i = 0; ; i++) {
    const candidate = Buffer.from(hkdfSync("sha256", secret, "kalima", `web-push-vapid-${i}`, 32));
    const curve = createECDH("prime256v1");
    try {
      curve.setPrivateKey(candidate);
    } catch {
      continue; // Hors de l'intervalle de la courbe : cas presque impossible.
    }
    keys = { publicKey: curve.getPublicKey().toString("base64url"), privateKey: candidate.toString("base64url") };
    return keys;
  }
}

export type SubscriptionInput = { endpoint: string; p256dh: string; auth: string; device: string };

export async function saveSubscription(userId: string, input: SubscriptionInput) {
  await sql`
    insert into push_subscriptions (user_id, endpoint, p256dh, auth, device)
    values (${userId}, ${input.endpoint}, ${input.p256dh}, ${input.auth}, ${input.device})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device`;
  await sql`
    delete from push_subscriptions where user_id = ${userId} and id not in (
      select id from push_subscriptions where user_id = ${userId} order by created_at desc limit ${MAX_DEVICES})`;
}

export async function removeSubscription(userId: string, endpoint: string) {
  await sql`delete from push_subscriptions where user_id = ${userId} and endpoint = ${endpoint}`;
}

/** Envoie aux appareils de l'équipe active (ou d'une seule personne). Un appareil qui n'existe plus est retiré. */
export async function sendPush(message: PushMessage, onlyUserId?: string) {
  const devices = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }[]>`
    select p.id, p.endpoint, p.p256dh, p.auth from push_subscriptions p
    join staff s on s.user_id = p.user_id and s.active
    ${onlyUserId ? sql`where p.user_id = ${onlyUserId}` : sql``}`;
  const { publicKey, privateKey } = vapidKeys();
  const site = appUrl();
  const options = {
    vapidDetails: { subject: site.startsWith("https://") ? site : LEGAL_FALLBACK.site, publicKey, privateKey },
    TTL: 24 * 60 * 60,
    urgency: "high" as const,
    timeout: 10_000,
  };
  const results = await Promise.all(
    devices.map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message), options);
        return { id: d.id, ok: true, gone: false };
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        const gone = status === 404 || status === 410;
        if (!gone) console.error(`Notification refusée (${status ?? (error as Error).message})`);
        return { id: d.id, ok: false, gone };
      }
    }),
  );
  const gone = results.filter((r) => r.gone).map((r) => r.id);
  if (gone.length) await sql`delete from push_subscriptions where id = any(${gone}::uuid[])`;
  return { sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
}
