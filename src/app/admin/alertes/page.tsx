import { requireStaff } from "@/lib/server/auth";
import { vapidKeys } from "@/lib/server/push";
import { AdminHeader, Panel } from "../_components/ui";
import { PushControls } from "./push-controls";

export const metadata = { title: "Alertes" };

export default async function AdminAlerts() {
  const staff = await requireStaff();
  return (
    <>
      <AdminHeader kicker="ne ratez rien" title="Alertes" subtitle="Commandes, box famille, événements et paiements signalés." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Sur ce téléphone">
          <PushControls publicKey={vapidKeys().publicKey} />
        </Panel>
        <Panel title="Par e-mail">
          <p>
            Chaque alerte part aussi à <strong className="break-all">{staff.email}</strong>, et aux autres membres actifs de l&apos;équipe. Il n&apos;y a rien à activer.
          </p>
          <p className="mt-3 text-sm text-muted">
            Une notification peut se perdre si le téléphone est éteint longtemps ou en économie d&apos;énergie : l&apos;e-mail et la page Commandes restent la référence.
          </p>
        </Panel>
      </div>
    </>
  );
}
