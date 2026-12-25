import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { orderWhatsappMessage } from "@/lib/order-message";
import { sql } from "@/lib/server/db";
import { getOrderById, getOrderForUser } from "@/lib/server/order-queries";
import { createOrder, expireStaleOrders, OrderError, transitionOrder } from "@/lib/server/orders";
import { activateAmbassador } from "@/lib/server/referrals";
import { baseCheckout, makeStaff, makeUser, product, setStock } from "./helpers";

async function guestOrder(over: Partial<Parameters<typeof createOrder>[1]> = {}) {
  const g = await product("gaufres");
  return createOrder(null, {
    ...baseCheckout,
    items: [{ productId: g.id, formatId: g.formats[0].id, units: 3, boxes: 2, supplementIds: [g.supplements[0].id] }],
    ...over,
  });
}

beforeEach(() => setStock("gaufres", null));
afterAll(() => setStock("gaufres", null));

describe("commande sans compte", () => {
  it("est enregistrée au prix du serveur, sans utilisateur ni e-mail, conditions acceptées", async () => {
    const { id } = await guestOrder();
    const order = (await getOrderById(id))!;
    expect(order).toMatchObject({ user_id: null, customer_email: null, status: "awaiting_payment", total: 4000, paid_at: null });
    expect(order.terms_version).toBeTruthy();
    const other = await makeUser();
    expect(await getOrderForUser(other.id, order.reference)).toBeNull();
  });

  it("refuse sans conditions acceptées, sans nom ou sans numéro valable", async () => {
    await expect(guestOrder({ acceptedTerms: false })).rejects.toThrow(OrderError);
    await expect(guestOrder({ name: " " })).rejects.toThrow(OrderError);
    await expect(guestOrder({ phone: "12" })).rejects.toThrow(OrderError);
  });

  it("ne crédite aucun ambassadeur, même après livraison", async () => {
    const amb = await makeUser("amb");
    const code = await activateAmbassador(amb.id);
    const { id } = await guestOrder({ referralCode: String(code) });
    const staff = await makeStaff();
    for (const to of ["confirmed", "in_production", "out_for_delivery", "delivered"] as const) {
      const result = await transitionOrder(id, to, staff, { paidAmount: 4000 });
      expect(result).toMatchObject({ changed: true, notificationId: null });
    }
    expect((await sql`select 1 from referrals where ambassador_user_id = ${amb.id}`).length).toBe(0);
    expect((await sql`select 1 from notifications where order_id = ${id}`).length).toBe(0);
  });

  it("garde le stock 24 h puis le libère", async () => {
    await setStock("gaufres", 5);
    const { id } = await guestOrder();
    const [row] = await sql<{ hours: number }[]>`select round(extract(epoch from reservation_expires_at - now()) / 3600)::int as hours from orders where id = ${id}`;
    expect(row.hours).toBe(24);
    await sql`update orders set reservation_expires_at = now() - interval '1 minute' where id = ${id}`;
    await expireStaleOrders();
    const [p] = await sql<{ stock_quantity: number }[]>`select stock_quantity from products where slug = 'gaufres'`;
    expect(p.stock_quantity).toBe(5);
  });

  it("prépare un message WhatsApp fidèle, sans jamais parler de paiement effectué", async () => {
    const order = (await getOrderById((await guestOrder()).id))!;
    const text = orderWhatsappMessage(order).replace(/\s/g, " ");
    expect(text).toContain(order.reference);
    expect(text).toContain("2 × Gaufres");
    expect(text).toContain("Total : 4 000 FCFA");
    expect(text).not.toMatch(/payé|confirmée/i);
  });
});
