"use client";

import { useEffect, useState, useTransition } from "react";
import { subscribePushAction, testPushAction, unsubscribePushAction } from "@/lib/actions/admin/push";

type Status = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

function toBytes(base64url: string) {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function sameKey(subscription: PushSubscription, key: Uint8Array) {
  const current = subscription.options.applicationServerKey;
  if (!current) return true;
  const bytes = new Uint8Array(current);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return "iPhone ou iPad";
  if (/Android/.test(ua)) return "Android";
  return "Ordinateur";
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  return subscribePushAction({ endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "", device: deviceName() });
}

export function PushControls({ publicKey }: { publicKey: string }) {
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    async function detect(): Promise<Status> {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // Sur iPhone, les notifications n'existent qu'une fois le site ajouté à l'écran d'accueil.
        return /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "install" : "unsupported";
      }
      if (Notification.permission === "denied") return "blocked";
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription || Notification.permission !== "granted") return "off";
      if (!sameKey(subscription, toBytes(publicKey))) {
        await subscription.unsubscribe();
        return "off";
      }
      // Réenregistré à chaque visite : l'appareil suit la personne connectée.
      return (await save(subscription)).ok ? "on" : "off";
    }
    detect()
      .catch(() => "unsupported" as const)
      .then((s) => active && setStatus(s));
    return () => {
      active = false;
    };
  }, [publicKey]);

  function run(task: () => Promise<{ text: string; error?: boolean } | null>) {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await task();
        setMessage(result ? { text: result.text, error: Boolean(result.error) } : null);
      } catch {
        setMessage({ text: "L'activation a échoué. Vérifiez votre connexion internet, puis réessayez.", error: true });
      }
    });
  }

  const enable = () =>
    run(async () => {
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setStatus("blocked");
        return null;
      }
      if (permission !== "granted") return { text: "Pour être prévenu, acceptez les notifications.", error: true };
      await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
      const result = await save(subscription);
      if (!result.ok) {
        await subscription.unsubscribe();
        return { text: result.error ?? "L'activation a échoué.", error: true };
      }
      setStatus("on");
      return { text: "C'est activé. Envoyez un test pour vérifier." };
    });

  const disable = () =>
    run(async () => {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await unsubscribePushAction(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("off");
      return { text: "Les notifications sont désactivées sur cet appareil." };
    });

  const test = () =>
    run(async () => {
      const result = await testPushAction();
      return { text: result.error ?? result.message ?? "", error: Boolean(result.error) };
    });

  return (
    <div className="space-y-4">
      {status === "loading" ? <p className="text-muted">Vérification de cet appareil…</p> : null}
      {status === "unsupported" ? <p>Ce navigateur ne permet pas les notifications. Sur Android, ouvrez cette page dans Chrome.</p> : null}
      {status === "blocked" ? (
        <p>Les notifications sont bloquées pour KALIMA sur cet appareil. Autorisez-les dans les réglages du navigateur ou du téléphone, puis revenez ici.</p>
      ) : null}
      {status === "install" ? (
        <div>
          <p className="font-semibold">Sur iPhone, ajoutez d&apos;abord l&apos;atelier à l&apos;écran d&apos;accueil :</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Ouvrez cette page dans Safari.</li>
            <li>Touchez le bouton Partager, puis « Sur l&apos;écran d&apos;accueil ».</li>
            <li>Ouvrez KALIMA depuis cette nouvelle icône et connectez-vous.</li>
            <li>Revenez dans Plus, puis Alertes, pour activer les notifications.</li>
          </ol>
          <p className="mt-3 text-sm text-muted">Il faut iOS 16.4 ou plus récent.</p>
        </div>
      ) : null}
      {status === "off" ? (
        <>
          <p>Recevez une notification dès qu&apos;une commande arrive, même quand le site est fermé.</p>
          <button type="button" onClick={enable} disabled={pending} className="btn-primary w-full text-base">
            {pending ? "Activation…" : "Activer les notifications"}
          </button>
        </>
      ) : null}
      {status === "on" ? (
        <>
          <p className="font-semibold text-success">Les notifications sont actives sur cet appareil.</p>
          <button type="button" onClick={test} disabled={pending} className="btn-primary w-full text-base">
            {pending ? "Un instant…" : "Envoyer une notification de test"}
          </button>
          <button type="button" onClick={disable} disabled={pending} className="btn-ghost w-full">
            Désactiver sur cet appareil
          </button>
        </>
      ) : null}
      {message ? (
        <p role={message.error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-medium ${message.error ? "bg-danger-soft text-danger" : "bg-success-soft text-success"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
