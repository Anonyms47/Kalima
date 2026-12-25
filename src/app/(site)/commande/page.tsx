import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { legalContact } from "@/lib/legal";
import { whatsappUrl } from "@/lib/whatsapp";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Ma commande" };

export default async function CheckoutPage() {
  const [user, settings, jar] = await Promise.all([getCurrentUser(), getSettings(), cookies()]);

  return (
    <CheckoutForm
      guest={!user}
      defaults={{
        name: [user?.firstName, user?.lastName].filter(Boolean).join(" "),
        phone: user?.phone ?? "",
        email: user?.email ?? "",
        referralCode: jar.get("kalima_ref")?.value ?? "",
      }}
      pickupArea={settings.pickup.area}
      ordersOpen={settings.orders_open}
      paymentAvailable={Boolean(settings.payment.link)}
      whatsappHref={whatsappUrl(legalContact(settings).whatsappNumber, "Bonjour KALIMA, j'ai une question avant de commander :")}
    />
  );
}
