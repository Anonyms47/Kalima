"use server";

import { z } from "zod";
import { requireStaff } from "@/lib/server/auth";
import { isPushEndpoint, removeSubscription, saveSubscription, sendPush } from "@/lib/server/push";
import { rateLimit } from "@/lib/server/rate-limit";
import type { ActionResult } from "./types";

const schema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint),
  p256dh: z.string().regex(/^[\w-]{80,100}={0,2}$/),
  auth: z.string().regex(/^[\w-]{16,40}={0,2}$/),
  device: z.string().max(40),
});

export async function subscribePushAction(input: z.infer<typeof schema>): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Ce navigateur n'est pas pris en charge pour les notifications." };
  await saveSubscription(staff.id, parsed.data);
  return { ok: true };
}

export async function unsubscribePushAction(endpoint: string): Promise<ActionResult> {
  const staff = await requireStaff();
  await removeSubscription(staff.id, String(endpoint).slice(0, 1000));
  return { ok: true };
}

export async function testPushAction(): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!(await rateLimit(`push-test:${staff.id}`, 10, 60 * 60))) return { error: "Assez de tests pour l'instant. Réessayez dans une heure." };
  const { sent, failed } = await sendPush({ title: "Test KALIMA", body: "Tout marche : vous serez prévenu ici à chaque commande.", url: "/admin/commandes", tag: "test" }, staff.id);
  if (sent) return { ok: true, message: "Notification envoyée. Elle arrive en quelques secondes." };
  return { error: failed ? "Le service de notification a refusé l'envoi. Désactivez puis réactivez les notifications sur ce téléphone." : "Aucun appareil activé pour votre compte." };
}
