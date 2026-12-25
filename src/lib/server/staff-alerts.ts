import "server-only";
import { formatPrice } from "../format";
import type { StaffAlertEmail } from "../emails/templates";
import { sql } from "./db";
import { deliverMany } from "./notifications";
import { getOrderById } from "./order-queries";
import { sendPush } from "./push";

export type StaffEvent =
  | { type: "order" | "reward" | "payment_declared"; orderId: string }
  | { type: "event_request"; id: string }
  | { type: "family_box"; id: string };

type Alert = StaffAlertEmail & { /** Texte court affiché sur l'écran verrouillé : aucune donnée personnelle. */ short: string };

async function describe(event: StaffEvent): Promise<Alert | null> {
  if (event.type === "event_request") {
    const [r] = await sql<{ reference: string; name: string; phone: string; occasion: string; event_date: string; location: string; products_wanted: string }[]>`
      select reference, name, phone, occasion, to_char(event_date, 'DD/MM/YYYY') as event_date, location, products_wanted from event_requests where id = ${event.id}`;
    return r && {
      title: `Demande d'événement ${r.reference}`,
      short: `Pour le ${r.event_date}. À lire et à chiffrer.`,
      path: `/admin/evenements/${event.id}`,
      lines: [["Client", r.name], ["WhatsApp", r.phone], ["Occasion", r.occasion], ["Date", r.event_date], ["Lieu", r.location], ["Souhaits", r.products_wanted]],
    };
  }
  if (event.type === "family_box") {
    const [r] = await sql<{ reference: string; name: string; phone: string; items: { item: string; quantity: number }[]; wanted_date: string | null; note: string | null }[]>`
      select reference, name, phone, items, to_char(wanted_date, 'DD/MM/YYYY') as wanted_date, note from family_box_requests where id = ${event.id}`;
    return r && {
      title: `Box famille ${r.reference}`,
      short: "Nouvelle composition à chiffrer.",
      path: `/admin/box-famille/${event.id}`,
      lines: [
        ["Client", r.name],
        ["WhatsApp", r.phone],
        ["Composition", r.items.map((i) => `${i.quantity} × ${i.item}`).join(", ") || "à définir"],
        ["Date souhaitée", r.wanted_date ?? "non précisée"],
        ...(r.note ? [["Message", r.note] as [string, string]] : []),
      ],
    };
  }
  const order = await getOrderById(event.orderId);
  if (!order) return null;
  const reception = order.fulfillment === "delivery" ? "Livraison" : "Retrait";
  const title = { order: "Nouvelle commande", reward: "Box offerte demandée", payment_declared: "Paiement signalé" }[event.type];
  const todo = {
    order: order.user_id ? "En attente du paiement." : "Sans compte : à régler sur WhatsApp.",
    reward: "À valider.",
    payment_declared: "À vérifier avant de confirmer.",
  }[event.type];
  return {
    title: `${title} ${order.reference}`,
    short: `${event.type === "reward" ? "" : `${formatPrice(order.total)} · `}${reception}. ${todo}`,
    path: `/admin/commandes/${order.id}`,
    lines: [
      ["Client", order.customer_name],
      ["WhatsApp", order.customer_phone],
      ["Produits", order.items.map((i) => `${i.boxes} × ${i.product_name}`).join(", ")],
      ["Total", event.type === "reward" ? "Offerte" : formatPrice(order.total)],
      ["Réception", order.delivery_area ? `${reception} : ${order.delivery_area}` : reception],
      ["À faire", todo],
    ],
  };
}

/**
 * Prévient toute l'équipe active, par e-mail et sur téléphone. À appeler après la réponse au client
 * (`after`) : une alerte en panne ne doit jamais empêcher une commande. L'e-mail passe par la file
 * habituelle (relances automatiques, échecs visibles dans l'administration).
 */
export async function alertStaff(event: StaffEvent) {
  try {
    const alert = await describe(event);
    if (!alert) return;
    const { short, ...email } = alert;
    const rows = await sql<{ id: string }[]>`
      insert into notifications (kind, recipient, subject, payload)
      select 'staff_alert', u.email, ${email.title}, ${sql.json(email as never)}
      from staff s join users u on u.id = s.user_id where s.active
      returning id`;
    await Promise.all([
      sendPush({ title: email.title, body: short, url: email.path, tag: `${event.type}-${email.path}` }).catch((error) => console.error("Notifications de l'équipe impossibles", error)),
      deliverMany(rows.map((r) => r.id)),
    ]);
  } catch (error) {
    console.error("Alerte de l'équipe impossible", error);
  }
}
