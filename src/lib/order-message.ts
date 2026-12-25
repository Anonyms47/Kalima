import { formatPrice } from "./format";
import type { Fulfillment } from "./order-status";

type MessageOrder = {
  reference: string;
  customer_name: string;
  fulfillment: Fulfillment;
  delivery_area: string | null;
  total: number;
  items: { product_name: string; format_label: string; units: number | null; unit_label: string | null; supplements: { name: string }[]; boxes: number; line_total: number }[];
};

/**
 * Récapitulatif prérempli d'une commande sans compte, à envoyer à KALIMA sur WhatsApp.
 * Construit à partir de la commande enregistrée : les prix sont ceux calculés par le serveur.
 */
export function orderWhatsappMessage(order: MessageOrder) {
  const lines = order.items.map((i) => {
    const details = [
      i.format_label,
      i.units ? `${i.units} ${i.unit_label}${i.units > 1 ? "s" : ""} par boîte` : "",
      i.supplements.length ? `+ ${i.supplements.map((s) => s.name).join(", ")}` : "",
    ].filter(Boolean);
    return `• ${i.boxes} × ${i.product_name} (${details.join(", ")}) : ${formatPrice(i.line_total)}`;
  });
  return [
    `Bonjour KALIMA, je viens de passer la commande *${order.reference}* sur kalimasn.com.`,
    "",
    ...lines,
    `*Total : ${formatPrice(order.total)}* (livraison non comprise)`,
    "",
    order.fulfillment === "delivery" ? `Livraison${order.delivery_area ? ` : ${order.delivery_area}` : ""}` : "Retrait",
    `Nom : ${order.customer_name}`,
    "",
    "Comment puis-je régler ?",
  ].join("\n");
}
