import { createECDH } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendNotification, setVapidDetails } from "web-push";
import { sql } from "@/lib/server/db";
import { createFamilyBoxRequest } from "@/lib/server/family-box";
import { createOrder, declarePayment } from "@/lib/server/orders";
import { isPushEndpoint, saveSubscription, sendPush, vapidKeys } from "@/lib/server/push";
import { alertStaff } from "@/lib/server/staff-alerts";
import { baseCheckout, makeStaff, makeUser, product, setPaymentLink } from "./helpers";

vi.mock("web-push", async (original) => ({ ...(await original<typeof import("web-push")>()), sendNotification: vi.fn() }));
const send = vi.mocked(sendNotification);
const endpoint = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;
const device = (n: string) => ({ endpoint: endpoint(n), p256dh: "p", auth: "a", device: "Android" });
const alerts = () => sql<{ recipient: string; subject: string; status: string; payload: { lines: [string, string][] } }[]>`
  select recipient, subject, status, payload from notifications where kind = 'staff_alert' order by created_at`;

async function order(user: { id: string; email: string } | null) {
  const g = await product("gaufres");
  return createOrder(user, { ...baseCheckout, name: "Awa Secret", items: [{ productId: g.id, formatId: g.formats[0].id, units: 3, boxes: 1, supplementIds: [] }] });
}

beforeEach(async () => {
  send.mockReset().mockResolvedValue({ statusCode: 201, body: "", headers: {} });
  await sql`delete from notifications where kind = 'staff_alert'`;
  await sql`delete from push_subscriptions`;
  await sql`update staff set active = false`;
});

describe("alertes de l'équipe", () => {
  it("prévient chaque membre actif, et seulement lui, par e-mail et sur téléphone", async () => {
    const a = await makeStaff();
    const b = await makeStaff();
    const gone = await makeStaff();
    const customer = await makeUser();
    await sql`update staff set active = false where user_id = ${gone.userId}`;
    await saveSubscription(a.userId, device("a"));
    await saveSubscription(gone.userId, device("gone"));
    await saveSubscription(customer.id, device("client"));
    const { id, reference } = await order(null);
    await alertStaff({ type: "order", orderId: id });

    const rows = await alerts();
    const emails = await sql<{ email: string }[]>`select email from users where id = any(${[a.userId, b.userId]}::uuid[])`;
    expect(rows.map((r) => r.recipient).sort()).toEqual(emails.map((e) => e.email).sort());
    expect(rows.every((r) => r.status === "sent" && r.subject === `Nouvelle commande ${reference}`)).toBe(true);
    expect(rows[0].payload.lines).toContainEqual(["Client", "Awa Secret"]);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].endpoint).toBe(endpoint("a"));
    const shown = String(send.mock.calls[0][1]);
    expect(shown).toContain(reference);
    expect(JSON.parse(shown).url).toBe(`/admin/commandes/${id}`);
    // Écran verrouillé : ni nom, ni numéro.
    expect(shown).not.toMatch(/Awa|77 000/);
  });

  it("n'échoue jamais : une panne des notifications laisse partir l'e-mail", async () => {
    const a = await makeStaff();
    await saveSubscription(a.userId, device("a"));
    send.mockRejectedValue(new Error("réseau"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await alertStaff({ type: "order", orderId: (await order(null)).id });
    expect((await alerts()).map((r) => r.status)).toEqual(["sent"]);
    expect((await sql`select 1 from push_subscriptions`).length).toBe(1);
    await expect(alertStaff({ type: "order", orderId: "00000000-0000-4000-8000-000000000000" })).resolves.toBeUndefined();
  });

  it("retire un appareil qui n'existe plus", async () => {
    const a = await makeStaff();
    await saveSubscription(a.userId, device("vieux"));
    send.mockRejectedValue(Object.assign(new Error("gone"), { statusCode: 410 }));
    expect(await sendPush({ title: "t", body: "b", url: "/admin", tag: "t" })).toEqual({ sent: 0, failed: 1 });
    expect((await sql`select 1 from push_subscriptions`).length).toBe(0);
  });

  it("un paiement signalé deux fois ne compte qu'une fois", async () => {
    await setPaymentLink("https://paiement.exemple.test");
    const user = await makeUser();
    const o = await order(user);
    expect(await declarePayment(user.id, o.reference)).toEqual({ changed: true, orderId: o.id });
    expect(await declarePayment(user.id, o.reference)).toEqual({ changed: false, orderId: o.id });
    await setPaymentLink("");
  });

  it("décrit une box famille", async () => {
    await makeStaff();
    const box = await createFamilyBoxRequest(null, { name: "Awa", phone: "770000000", guests: "", wantedDate: "", note: "", quantities: { Gaufres: 4 } });
    if (!box.ok) throw new Error("box refusée");
    await alertStaff({ type: "family_box", id: box.id });
    expect((await alerts())[0].payload.lines).toContainEqual(["Composition", "4 × Gaufres"]);
  });

  it("n'écrit qu'aux services de notification connus", () => {
    for (const ok of [endpoint("x"), "https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/x"]) expect(isPushEndpoint(ok)).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.test/x", "https://evilpush.apple.com.test/x", "https://fcm.googleapis.com:8443/x", "x"]) expect(isPushEndpoint(bad)).toBe(false);
  });

  it("dérive une paire de clés stable et valide", () => {
    const keys = vapidKeys();
    const curve = createECDH("prime256v1");
    curve.setPrivateKey(Buffer.from(keys.privateKey, "base64url"));
    expect(curve.getPublicKey().toString("base64url")).toBe(keys.publicKey);
    expect(() => setVapidDetails("https://kalimasn.com", keys.publicKey, keys.privateKey)).not.toThrow();
  });
});
