import { timingSafeEqual } from "node:crypto";
import { processNotificationQueue } from "@/lib/server/notifications";
import { purgeExpiredData } from "@/lib/server/retention";
import { expireStaleOrders } from "@/lib/server/orders";

// Tâche planifiée (Vercel Cron) : libère les réservations expirées et relance les e-mails.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response("Non autorisé", { status: 401 });
  }
  // Durées de conservation de la politique de confidentialité.
  const purged = await purgeExpiredData();
  const expired = await expireStaleOrders();
  const outcomes = await processNotificationQueue(50);
  return Response.json({
    purged,
    expired,
    sent: outcomes.filter((o) => o.status === "sent").length,
    failed: outcomes.filter((o) => o.status === "failed").length,
  });
}
