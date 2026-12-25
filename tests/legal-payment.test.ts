import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { LEGAL_VERSION } from "@/lib/legal";
import { sql } from "@/lib/server/db";
import { cancelByCustomer, createOrder, declarePayment, OrderError, transitionOrder } from "@/lib/server/orders";
import { quoteCart } from "@/lib/server/quote";
import { purgeExpiredData } from "@/lib/server/retention";
import { baseCheckout, makeStaff, makeUser, product, setPaymentLink, setStock } from "./helpers";

afterAll(async () => {
  await sql.end();
});

beforeEach(async () => {
  await setStock("gaufres", null);
  await setPaymentLink("");
  await sql`update products set allergens = '' where slug = 'gaufres'`;
});

async function simpleOrder(user: { id: string; email: string }, extra = {}) {
  const g = await product("gaufres");
  return createOrder(user, {
    ...baseCheckout,
    ...extra,
    items: [{ productId: g.id, formatId: g.formats[0].id, units: 2, boxes: 1, supplementIds: [] }],
  });
}

describe("acceptation des conditions", () => {
  it("refuse la commande si la case n'est pas cochée, et n'en crée aucune", async () => {
    const user = await makeUser();
    await expect(simpleOrder(user, { acceptedTerms: false })).rejects.toThrow(/acceptez les conditions de vente/);
    const [count] = await sql`select count(*)::int as n from orders where user_id = ${user.id}`;
    expect(count.n).toBe(0);
  });

  it("enregistre la version et la date des conditions acceptées", async () => {
    const user = await makeUser();
    const order = await simpleOrder(user);
    const [row] = await sql`select terms_version, terms_accepted_at from orders where id = ${order.id}`;
    expect(row.terms_version).toBe(LEGAL_VERSION);
    expect(Date.now() - new Date(row.terms_accepted_at).getTime()).toBeLessThan(60_000);
  });
});

describe("paiement", () => {
  it("sans lien de paiement : impossible de signaler un paiement, la commande reste en attente", async () => {
    const user = await makeUser();
    const order = await simpleOrder(user);
    await expect(declarePayment(user.id, order.reference)).rejects.toThrow(/momentanément indisponible/);
    const [row] = await sql`select status, payment_declared_at, paid_at from orders where id = ${order.id}`;
    expect(row.status).toBe("awaiting_payment");
    expect(row.payment_declared_at).toBeNull();
    expect(row.paid_at).toBeNull();
  });

  it("avec un lien : le client signale son paiement, mais la commande n'est jamais payée ni confirmée automatiquement", async () => {
    await setPaymentLink("https://paiement.exemple.test/kalima");
    const user = await makeUser();
    const order = await simpleOrder(user);
    await declarePayment(user.id, order.reference);
    const [row] = await sql`select status, payment_declared_at, paid_at, paid_amount from orders where id = ${order.id}`;
    expect(row.status).toBe("awaiting_payment");
    expect(row.payment_declared_at).not.toBeNull();
    expect(row.paid_at).toBeNull();
    expect(row.paid_amount).toBeNull();
  });

  it("une commande confirmée ne peut plus être annulée par le client", async () => {
    const user = await makeUser();
    const staff = await makeStaff();
    const order = await simpleOrder(user);
    await transitionOrder(order.id, "confirmed", staff, { paidAmount: 1000 });
    await expect(cancelByCustomer(user.id, order.reference)).rejects.toBeInstanceOf(OrderError);
    const [row] = await sql`select status from orders where id = ${order.id}`;
    expect(row.status).toBe("confirmed");
  });
});

describe("allergènes", () => {
  it("le devis du panier renvoie les allergènes du produit, et la commande en garde une copie", async () => {
    await sql`update products set allergens = 'gluten, œufs, lait' where slug = 'gaufres'`;
    const g = await product("gaufres");
    const quote = await quoteCart([{ productId: g.id, formatId: g.formats[0].id, units: 2, boxes: 1, supplementIds: [] }]);
    expect(quote.lines[0].allergens).toBe("gluten, œufs, lait");

    const user = await makeUser();
    const order = await simpleOrder(user);
    await sql`update products set allergens = 'autre texte' where slug = 'gaufres'`;
    const [item] = await sql`select allergens from order_items where order_id = ${order.id}`;
    expect(item.allergens).toBe("gluten, œufs, lait");
  });
});

describe("durées de conservation", () => {
  it("supprime les données techniques périmées et garde les données récentes et contractuelles", async () => {
    const old = await makeUser("ancien");
    const recent = await makeUser("recent");
    await sql`update users set updated_at = now() - interval '4 years' where id = ${old.id}`;

    await sql`insert into sessions (token_hash, user_id, expires_at) values ('purge-old', ${recent.id}, now() - interval '3 days'), ('purge-new', ${recent.id}, now() + interval '3 days')`;
    await sql`insert into login_codes (email, code_hash, expires_at) values ('purge@exemple.test', 'x', now() - interval '3 days'), ('purge2@exemple.test', 'x', now() + interval '5 minutes')`;
    await sql`insert into rate_limits (bucket, window_start, count) values ('purge:old', now() - interval '5 days', 1), ('purge:new', now(), 1)`;
    await sql`insert into audit_log (actor_label, action, entity_type, created_at) values ('test', 'purge.old', 'test', now() - interval '4 years'), ('test', 'purge.new', 'test', now())`;
    await sql`insert into event_requests (reference, name, phone, email, occasion, event_date, location, products_wanted, status, updated_at)
      values ('KAL-00-EV901', 'Vieux', '1', 'v@exemple.test', 'x', current_date, 'x', 'x', 'new', now() - interval '4 years'),
             ('KAL-00-EV902', 'Vieux confirmé', '1', 'v@exemple.test', 'x', current_date, 'x', 'x', 'confirmed', now() - interval '4 years')`;

    // un compte ancien mais avec une commande est conservé
    const withOrder = await makeUser("avec-commande");
    await simpleOrder(withOrder);
    await sql`update users set updated_at = now() - interval '4 years' where id = ${withOrder.id}`;

    const counts = await purgeExpiredData();
    expect(counts.sessions).toBeGreaterThanOrEqual(1);

    const exists = async (query: PromiseLike<ArrayLike<unknown>>) => (await query).length > 0;
    expect(await exists(sql`select 1 from sessions where token_hash = 'purge-old'`)).toBe(false);
    expect(await exists(sql`select 1 from sessions where token_hash = 'purge-new'`)).toBe(true);
    expect(await exists(sql`select 1 from login_codes where email = 'purge@exemple.test'`)).toBe(false);
    expect(await exists(sql`select 1 from login_codes where email = 'purge2@exemple.test'`)).toBe(true);
    expect(await exists(sql`select 1 from rate_limits where bucket = 'purge:old'`)).toBe(false);
    expect(await exists(sql`select 1 from rate_limits where bucket = 'purge:new'`)).toBe(true);
    expect(await exists(sql`select 1 from audit_log where action = 'purge.old'`)).toBe(false);
    expect(await exists(sql`select 1 from audit_log where action = 'purge.new'`)).toBe(true);
    expect(await exists(sql`select 1 from event_requests where reference = 'KAL-00-EV901'`)).toBe(false);
    expect(await exists(sql`select 1 from event_requests where reference = 'KAL-00-EV902'`)).toBe(true);
    expect(await exists(sql`select 1 from users where id = ${old.id}`)).toBe(false);
    expect(await exists(sql`select 1 from users where id = ${withOrder.id}`)).toBe(true);
    expect(await exists(sql`select 1 from users where id = ${recent.id}`)).toBe(true);
  });
});
