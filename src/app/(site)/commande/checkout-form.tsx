"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CheckoutSteps } from "@/components/checkout-steps";
import { Receipt, ReceiptLine, ReceiptTotal } from "@/components/receipt";
import { TermsConsent } from "@/components/terms-consent";
import { useCart } from "@/components/cart/cart-context";
import { lineDetail } from "@/components/cart/cart-line-summary";
import { useQuote } from "@/components/cart/use-quote";
import { readPetitMot, savePetitMot } from "@/lib/petit-mot";
import { GiftIcon, PinIcon, WhatsappIcon } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { placeOrderAction } from "./actions";

/** Dernière commande sans compte, gardée jusqu'à la fermeture de l'onglet : au retour de WhatsApp, la confirmation est toujours là. */
const SENT_KEY = "kalima_commande_envoyee";
const LOGIN_HREF = "/connexion?suite=/commande";

type Props = {
  /** Commande sans compte : enregistrée puis envoyée sur WhatsApp. */
  guest: boolean;
  defaults: { name: string; phone: string; email: string; referralCode: string };
  pickupArea: string;
  ordersOpen: boolean;
  /** Faux tant que la gérante n'a pas enregistré de lien de paiement. */
  paymentAvailable: boolean;
  whatsappHref: string | null;
};

export function CheckoutForm({ guest, defaults, pickupArea, ordersOpen, paymentAvailable, whatsappHref }: Props) {
  const router = useRouter();
  const { lines, ready, clear } = useCart();
  const { quote, loading } = useQuote(lines, ready);
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ reference: string; href: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!guest) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (typeof saved?.reference === "string" && String(saved.href).startsWith("https://wa.me/")) setSent(saved);
    } catch {
      // Stockage indisponible : la page reste utilisable.
    }
  }, [guest]);

  if (sent && ready && lines.length === 0) return <GuestOrderSent {...sent} />;

  if (ready && lines.length === 0) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-20 text-center sm:px-6">
        <h1 className="display text-4xl">Votre panier est vide</h1>
        <Link href="/gourmandises" className="btn-primary mt-8">Voir les gourmandises</Link>
      </div>
    );
  }

  function submit(formData: FormData) {
    setError(null);
    const text = (key: string) => {
      const value = String(formData.get(key) ?? "").trim();
      return value || null;
    };
    startTransition(async () => {
      const result = await placeOrderAction({
        items: lines.map((l) => ({ productId: l.productId, formatId: l.formatId, units: l.units, boxes: l.boxes, supplementIds: l.supplementIds })),
        fulfillment,
        name: text("name") ?? "",
        phone: text("phone") ?? "",
        deliveryArea: fulfillment === "delivery" ? text("deliveryArea") : null,
        note: text("note"),
        giftMessage: formData.get("wantsNote") === "custom" ? text("giftMessage") : null,
        referralCode: text("referralCode"),
        acceptedTerms: formData.get("acceptTerms") === "on",
      }, guest);
      if (result.ok) {
        clear();
        savePetitMot("");
        if (result.whatsappHref) {
          // Si WhatsApp ne s'ouvre pas tout seul, le bouton de la confirmation reste affiché.
          const order = { reference: result.reference, href: result.whatsappHref };
          setSent(order);
          try {
            sessionStorage.setItem(SENT_KEY, JSON.stringify(order));
          } catch {
            // Navigation privée : sans conséquence pour la commande.
          }
          window.scrollTo({ top: 0 });
          window.location.assign(result.whatsappHref);
          return;
        }
        router.push(`/compte/commandes/${result.reference}?nouvelle=1`);
      } else {
        setError(result.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  const canSubmit = ordersOpen && quote?.ok && !loading && !pending;

  return (
    <div data-hide-footer-cta className="mx-auto w-full max-w-5xl px-4 pt-10 pb-20 sm:px-6">
      <CheckoutSteps current={2} />
      <h1 className="display mt-5 text-4xl sm:text-5xl">Vos informations</h1>
      {guest ? (
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Pas besoin de compte : votre commande est enregistrée, puis WhatsApp s&apos;ouvre avec le récapitulatif à nous envoyer.{" "}
          <Link href={LOGIN_HREF} className="font-semibold text-violet underline decoration-lilac decoration-2 underline-offset-4">
            J&apos;ai déjà un compte
          </Link>
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-6 rounded-2xl bg-danger-soft px-5 py-4 font-medium text-danger">
          {error}
        </p>
      ) : null}
      {!ordersOpen ? (
        <p className="mt-6 rounded-2xl bg-warning-soft px-5 py-4 font-medium text-warning">Les commandes en ligne sont momentanément fermées.</p>
      ) : null}
      {ordersOpen && !paymentAvailable ? (
        <div role="note" className="mt-6 rounded-2xl border-2 border-dashed border-kraft bg-paper px-5 py-4">
          <p className="display text-xl text-kraft-deep">Le paiement en ligne est momentanément indisponible</p>
          <p className="mt-1.5 text-night/80">
            Vous pouvez envoyer votre demande de commande, mais elle ne sera ni payée ni confirmée tant que KALIMA n&apos;aura pas vérifié un paiement intégral. {guest ? "Le message WhatsApp transmet votre commande : il ne vaut pas confirmation de paiement." : "Écrire à KALIMA sur WhatsApp permet de poser une question : cela ne vaut pas confirmation de paiement."}
          </p>
          {whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="btn-whatsapp btn-sm mt-3">
              Poser une question sur WhatsApp
            </a>
          ) : null}
        </div>
      ) : null}

      <form action={submit} className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-8">
          <section className="card space-y-5 p-6 sm:p-7">
            <h2 className="display text-2xl">Vos coordonnées</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="field-label">Nom</label>
                <input id="name" name="name" required autoComplete="name" defaultValue={defaults.name} className="field" />
              </div>
              <div>
                <label htmlFor="phone" className="field-label">Numéro WhatsApp</label>
                <input id="phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={defaults.phone} placeholder="77 123 45 67" className="field" />
              </div>
            </div>
            <p className="text-sm text-muted">
              {guest ? (
                "KALIMA vous répond sur ce numéro : vérifiez-le bien."
              ) : (
                <>Notifications envoyées à <strong className="text-night">{defaults.email}</strong>.</>
              )}
            </p>
          </section>

          <fieldset className="card space-y-4 p-6 sm:p-7">
            <legend className="sr-only">Mode de réception</legend>
            <h2 className="display text-2xl" aria-hidden>Livraison ou retrait ?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { value: "delivery", title: "Livraison", text: "Organisée avec vous sur WhatsApp après la commande." },
                  { value: "pickup", title: "Retrait", text: pickupArea ? `À ${pickupArea}. L'adresse exacte vous est communiquée.` : "Le lieu de retrait vous est communiqué." },
                ] as const
              ).map((option) => (
                <label key={option.value} className="cursor-pointer rounded-2xl border-2 border-line p-4 transition hover:border-violet/50 has-[:checked]:border-violet has-[:checked]:bg-lilac-soft/60 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-lilac">
                  <input type="radio" name="fulfillment" value={option.value} checked={fulfillment === option.value} onChange={() => setFulfillment(option.value)} className="sr-only" />
                  <span className="display block text-xl">{option.title}</span>
                  <span className="mt-1 block text-sm text-muted">{option.text}</span>
                </label>
              ))}
            </div>
            {fulfillment === "delivery" ? (
              <div>
                <label htmlFor="deliveryArea" className="field-label">Quartier ou zone de livraison <span className="font-normal text-muted">(facultatif)</span></label>
                <input id="deliveryArea" name="deliveryArea" className="field" placeholder="Pour préparer l'échange sur WhatsApp" />
              </div>
            ) : (
              <p className="flex items-start gap-2 rounded-xl bg-mist px-4 py-3 text-sm">
                <PinIcon className="mt-0.5 size-4 shrink-0 text-violet" /> Le moment du retrait se convient ensemble sur WhatsApp.
              </p>
            )}
          </fieldset>

          <fieldset className="card space-y-4 p-6 sm:p-7">
            <legend className="sr-only">Petit mot</legend>
            <h2 className="display flex items-center gap-2 text-2xl" aria-hidden>
              <GiftIcon className="size-6 text-violet" /> Le petit mot
            </h2>
            <GiftNoteChoice />
          </fieldset>

          <section className="card space-y-5 p-6 sm:p-7">
            <div>
              <label htmlFor="note" className="field-label">Une précision pour KALIMA ? <span className="font-normal text-muted">(facultatif)</span></label>
              <textarea id="note" name="note" rows={3} maxLength={600} className="field" />
            </div>
            {guest ? (
              <p className="rounded-xl bg-mist px-4 py-3 text-sm">
                {defaults.referralCode ? "Un proche vous a envoyé ici avec son code ambassadeur ? " : "Vous avez un code ambassadeur ? "}
                <Link href={LOGIN_HREF} className="font-semibold text-violet underline decoration-lilac decoration-2 underline-offset-4">
                  Connectez-vous
                </Link>{" "}
                avant de commander : sans compte, la commande ne compte pas pour lui.
              </p>
            ) : (
            <div>
              <label htmlFor="referralCode" className="field-label">Code ambassadeur <span className="font-normal text-muted">(facultatif)</span></label>
              <input id="referralCode" name="referralCode" defaultValue={defaults.referralCode} autoCapitalize="characters" className="field tabular uppercase" placeholder="Ex. KAB12CD" />
              <p className="field-hint">Le code d&apos;un proche qui vous a fait découvrir KALIMA. Il ne donne pas de réduction.</p>
            </div>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Receipt title="Votre commande" thanks={false}>
            <dl className="space-y-3 text-[0.95rem]">
              {lines.map((line, index) => {
                const q = quote?.lines[index];
                return (
                  <ReceiptLine
                    key={line.key}
                    label={`${line.boxes} × ${line.name}`}
                    value={q?.ok ? formatPrice(q.lineTotal) : "…"}
                    detail={
                      <>
                        {lineDetail(line)}
                        {q?.allergens ? <span className="block">Allergènes : {q.allergens}</span> : null}
                        {q && !q.ok ? <span className="block text-danger">{q.error}</span> : null}
                      </>
                    }
                  />
                );
              })}
              <ReceiptLine label="Livraison" value="à convenir" muted />
              <ReceiptTotal label="Total à payer" value={quote ? formatPrice(quote.total) : "…"} />
            </dl>
            <p className="mt-4 text-sm leading-relaxed text-kraft-deep">
              Livraison non comprise. Les modalités seront convenues sur WhatsApp après votre commande.
            </p>
            <p className="mt-3 border-t border-dashed border-night/25 pt-3 text-sm text-muted">
              {guest
                ? "Paiement intégral, organisé avec vous sur WhatsApp. La commande est confirmée seulement quand KALIMA a vérifié sa réception."
                : paymentAvailable
                ? "Paiement intégral. Après validation, vous recevez les instructions de paiement ; la commande est confirmée dès que KALIMA a vérifié sa réception."
                : "Aucun paiement n'est demandé pour l'instant. Votre demande sera enregistrée mais ne sera pas confirmée tant qu'un paiement intégral n'aura pas été vérifié."}
            </p>
            <TermsConsent className="mt-4" />
            <button type="submit" disabled={!canSubmit} className="btn-primary mt-5 w-full text-base">
              {pending ? "Enregistrement…" : guest ? "Commander sur WhatsApp" : paymentAvailable ? "Valider ma commande" : "Envoyer ma demande de commande"}
            </button>
            <Link href="/panier" className="hand mt-3 block text-center text-xl text-violet hover:underline">
              ← modifier le panier
            </Link>
          </Receipt>
        </aside>
      </form>
    </div>
  );
}

/** Commande sans compte enregistrée : WhatsApp s'ouvre seul, ce bouton prend le relais sinon. */
function GuestOrderSent({ reference, href }: { reference: string; href: string }) {
  return (
    <div data-hide-footer-cta className="mx-auto w-full max-w-xl px-4 py-14 sm:px-6">
      <p className="hand -rotate-2 text-3xl text-violet">c&apos;est noté !</p>
      <h1 className="display mt-1 text-4xl sm:text-5xl">Plus qu&apos;un message à envoyer</h1>
      <div className="card mt-8 p-6 sm:p-7">
        <p className="text-lg">
          Votre commande <strong className="tabular">{reference}</strong> est enregistrée. Envoyez-nous le récapitulatif sur WhatsApp : nous vous répondons pour le paiement et la remise.
        </p>
        <a href={href} className="btn-whatsapp mt-6 w-full text-base">
          <WhatsappIcon /> Envoyer sur WhatsApp
        </a>
        <p className="mt-4 text-sm text-muted">
          Elle n&apos;est pas encore payée ni confirmée : KALIMA la confirme après avoir vérifié le paiement intégral. Gardez bien votre numéro de commande.
        </p>
      </div>
    </div>
  );
}

function GiftNoteChoice() {
  const [mode, setMode] = useState<"kalima" | "custom">("kalima");
  // Un mot écrit sur l'accueil est repris ici.
  const [draft, setDraft] = useState("");
  useEffect(() => {
    const saved = readPetitMot();
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(saved);
    setMode("custom");
  }, []);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            { value: "kalima", title: "KALIMA choisit le mot", text: "On s'en occupe avec plaisir." },
            { value: "custom", title: "J'écris mon message", text: "Pour souhaiter, remercier, surprendre…" },
          ] as const
        ).map((option) => (
          <label key={option.value} className="cursor-pointer rounded-2xl border-2 border-line p-4 transition hover:border-violet/50 has-[:checked]:border-violet has-[:checked]:bg-lilac-soft/60 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-lilac">
            <input type="radio" name="wantsNote" value={option.value} checked={mode === option.value} onChange={() => setMode(option.value)} className="sr-only" />
            <span className="block font-semibold">{option.title}</span>
            <span className="mt-1 block text-sm text-muted">{option.text}</span>
          </label>
        ))}
      </div>
      {mode === "custom" ? (
        <div className="note-card rotate-[-0.6deg]">
          <label htmlFor="giftMessage" className="sr-only">Votre petit mot</label>
          <textarea
            id="giftMessage"
            name="giftMessage"
            rows={3}
            maxLength={300}
            required
            defaultValue={draft}
            className="hand w-full resize-none bg-transparent text-[1.55rem] leading-[2rem] text-violet placeholder:text-violet/45 focus:outline-none"
            placeholder="Joyeux anniversaire Fatou !"
          />
        </div>
      ) : null}
    </>
  );
}
