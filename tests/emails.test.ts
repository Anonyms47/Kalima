import { describe, expect, it } from "vitest";
import { renderOrderEmail, type OrderEmailData, type OrderEmailKind } from "@/lib/emails/templates";

const ctx = { appUrl: "https://kalimasn.com", contactPhone: "+221 70 926 22 07", instagram: "kalimaaa_0", snapchat: "kalimaaa_00", whatsappUrl: "https://wa.me/221709262207" };
const data: OrderEmailData = {
  firstName: "Awa",
  reference: "KA-26-0042",
  trackingUrl: "https://kalimasn.com/compte/commandes/KA-26-0042",
  fulfillment: "delivery",
  kind: "standard",
  total: 7000,
  paidAmount: 7000,
  items: [{ product_name: "Gaufres", format_label: "Boîte", units: 3, unit_label: "gaufre", supplements: [], allergens: "gluten, œufs, lait", box_price: 2000, boxes: 2, line_total: 4000 }],
  pickupArea: "Dalifort",
  pickupDetails: "",
  giftMessage: null,
};

const KINDS: OrderEmailKind[] = ["payment_confirmed", "production_started", "out_for_delivery", "delivered", "ready_for_pickup", "picked_up"];

describe("e-mails de commande", () => {
  for (const kind of KINDS) {
    it(`${kind} : numéro, lien de suivi, pas de script, lisible sur téléphone`, () => {
      const mail = renderOrderEmail(kind, kind === "ready_for_pickup" || kind === "picked_up" ? { ...data, fulfillment: "pickup" } : data, ctx);
      expect(mail.subject).toContain("KA-26-0042");
      expect(mail.html).toContain("KA-26-0042");
      expect(mail.html).toContain(data.trackingUrl);
      expect(mail.text).toContain(data.trackingUrl);
      expect(mail.html).not.toMatch(/<script/i);
      expect(mail.html).toContain('name="viewport"');
    });
  }

  it("seule la confirmation affirme qu'un paiement est reçu", () => {
    for (const kind of KINDS) {
      const mail = renderOrderEmail(kind, data, ctx);
      const claimsPayment = /paiement reçu|montant payé/i.test(`${mail.subject} ${mail.text}`);
      expect(claimsPayment, kind).toBe(kind === "payment_confirmed");
    }
  });

  it("le récapitulatif reprend les allergènes du produit", () => {
    expect(renderOrderEmail("payment_confirmed", data, ctx).html).toContain("Allergènes : gluten, œufs, lait");
  });

  it("échappe le nom saisi par le client", () => {
    const mail = renderOrderEmail("payment_confirmed", { ...data, firstName: '<img src=x onerror="alert(1)">' }, ctx);
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img");
  });
});
