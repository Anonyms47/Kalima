"use server";

import { after } from "next/server";
import { z } from "zod";
import { LEGAL_FALLBACK, legalContact } from "@/lib/legal";
import { orderWhatsappMessage } from "@/lib/order-message";
import { clientIp, getCurrentUser } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { getOrderById } from "@/lib/server/order-queries";
import { createOrder, OrderError } from "@/lib/server/orders";
import { getSettings } from "@/lib/server/settings";
import { alertStaff } from "@/lib/server/staff-alerts";
import { toWhatsappNumber, whatsappUrl } from "@/lib/whatsapp";

const schema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().max(64),
        formatId: z.string().max(64),
        units: z.number().int().nullable(),
        boxes: z.number().int(),
        supplementIds: z.array(z.string().max(64)).max(20),
      }),
    )
    .min(1)
    .max(20),
  fulfillment: z.enum(["delivery", "pickup"]),
  name: z.string().max(200),
  phone: z.string().max(60),
  deliveryArea: z.string().max(300).nullable(),
  note: z.string().max(2000).nullable(),
  giftMessage: z.string().max(1000).nullable(),
  referralCode: z.string().max(40).nullable(),
  acceptedTerms: z.boolean(),
});

export type PlaceOrderResult = { ok: true; reference: string; /** Commande sans compte : la suite se passe sur WhatsApp. */ whatsappHref: string | null } | { ok: false; error: string };

const TOO_MANY = "Vous avez passé beaucoup de commandes en peu de temps. Réessayez dans une heure ou écrivez-nous sur WhatsApp.";

export async function placeOrderAction(input: z.infer<typeof schema>, asGuest: boolean): Promise<PlaceOrderResult> {
  const user = await getCurrentUser();
  // Session expirée pendant la saisie : on ne transforme pas en silence la commande d'un compte en commande sans compte.
  if (!user && asGuest !== true) return { ok: false, error: "Votre session a expiré. Rechargez la page pour continuer." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Certaines informations sont invalides. Vérifiez le formulaire." };
  try {
    // Une commande réserve du stock : on empêche qu'une seule personne en crée des dizaines.
    // Par adresse IP, la limite est plus large : les réseaux mobiles la partagent entre clients.
    const allowed = user
      ? await rateLimit(`order:user:${user.id}`, 8, 60 * 60)
      : (await rateLimit(`order:ip:${await clientIp()}`, 15, 60 * 60)) &&
        (await rateLimit(`order:phone:${toWhatsappNumber(parsed.data.phone)}`, 4, 60 * 60));
    if (!allowed) return { ok: false, error: TOO_MANY };
    const order = await createOrder(user, parsed.data);
    after(() => alertStaff({ type: "order", orderId: order.id }));
    if (user) return { ok: true, reference: order.reference, whatsappHref: null };
    // La commande est enregistrée : un souci ici ne doit pas inviter le client à la passer une deuxième fois.
    const number = await getSettings().then((s) => legalContact(s).whatsappNumber, () => LEGAL_FALLBACK.whatsappNumber);
    const saved = await getOrderById(order.id).catch(() => null);
    const message = saved ? orderWhatsappMessage(saved) : `Bonjour KALIMA, je viens de passer la commande ${order.reference} sur kalimasn.com.`;
    return { ok: true, reference: order.reference, whatsappHref: whatsappUrl(number, message) };
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message };
    console.error("Création de commande impossible", error);
    return { ok: false, error: "Un problème technique empêche d'enregistrer la commande. Réessayez dans un instant." };
  }
}
