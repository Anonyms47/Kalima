import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info-page";
import { CONTRACT_THRESHOLD, LEGAL_FALLBACK, LEGAL_UPDATED_LABEL, LEGAL_VERSION, legalContact } from "@/lib/legal";
import { formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = {
  title: "Conditions de vente",
  description: "Les conditions de vente de KALIMA : produits, prix, commande, paiement, livraison, retrait et réclamations.",
};

const SECTIONS = [
  { id: "identite", label: "Qui nous sommes et à quoi s'appliquent ces conditions" },
  { id: "produits", label: "Les produits" },
  { id: "prix", label: "Les prix" },
  { id: "commande", label: "Passer une commande" },
  { id: "paiement", label: "Le paiement" },
  { id: "preparation", label: "Préparation et annulation" },
  { id: "livraison", label: "Livraison et retrait" },
  { id: "suivi", label: "Le suivi de votre commande" },
  { id: "reclamations", label: "Réclamations" },
  { id: "sur-mesure", label: "Box famille et événements" },
  { id: "droit", label: "Droit applicable" },
  { id: "version", label: "Acceptation et version" },
];

export default async function TermsPage() {
  const settings = await getSettings();
  const contact = legalContact(settings);
  return (
    <InfoPage
      eyebrow="Infos"
      title="Conditions de vente"
      intro="Ce que vous devez savoir avant de commander chez KALIMA, dit simplement."
      updated={LEGAL_UPDATED_LABEL}
      toc={SECTIONS}
    >
      <section>
        <h2 id="identite">1. Qui nous sommes et à quoi s&apos;appliquent ces conditions</h2>
        <p>
          KALIMA est une activité artisanale de pâtisserie en ligne, située à Dakar (Sénégal). Tout est préparé à la commande. Il n&apos;y a pas de boutique ouverte au public : le retrait convenu s&apos;effectue à {LEGAL_FALLBACK.pickupArea}.
        </p>
        <p>
          Ces conditions s&apos;appliquent à toutes les commandes passées sur kalimasn.com. Vous pouvez les consulter à tout moment, et avant de valider une commande vous confirmez les avoir lues et acceptées.
        </p>
      </section>

      <section>
        <h2 id="produits">2. Les produits</h2>
        <ul>
          <li>Les photographies montrent les produits au plus près de la réalité. Comme tout est fait à la main, de légères différences de forme, de couleur ou de présentation sont possibles.</li>
          <li>Les produits, formats, prix et suppléments proposés sont ceux affichés au moment de votre commande.</li>
          <li>La sauce chocolat est comprise dans les prix affichés. Chaque supplément choisi coûte 500 FCFA par boîte, sauf indication différente clairement affichée sur la fiche du produit.</li>
          <li>KALIMA peut retirer un produit du site, ne pas le publier ou le signaler en rupture de stock. Un produit signalé en rupture ne peut pas être commandé.</li>
          <li>
            Les allergènes sont présentés sur la page <Link href="/infos/informations-alimentaires">Informations alimentaires</Link> et sur les fiches des produits.
          </li>
        </ul>
      </section>

      <section>
        <h2 id="prix">3. Les prix</h2>
        <p>Tous les prix sont indiqués en francs CFA (FCFA). Les prix, formats et suppléments sont figés au moment de la commande.</p>
        <p>
          Les frais de livraison ne sont pas compris dans le prix des produits. Ils sont fixés par le service de livraison utilisé, notamment Yango, selon l&apos;adresse et les conditions du trajet. KALIMA ne fixe pas les tarifs d&apos;un service indépendant comme Yango.
        </p>
        <p>Le récapitulatif de votre commande présente séparément :</p>
        <ul>
          <li>les produits et leurs formats ;</li>
          <li>les suppléments ;</li>
          <li>les quantités ;</li>
          <li>le total des produits ;</li>
          <li>les informations relatives à la livraison.</li>
        </ul>
      </section>

      <section>
        <h2 id="commande">4. Passer une commande</h2>
        <p>
          Vous choisissez les produits, les formats, les suppléments et le nombre de boîtes, puis vous vérifiez le récapitulatif avant de continuer. Le montant est toujours recalculé par le site au moment de la commande : seul ce montant fait foi.
        </p>
        <p>
          Vous pouvez commander avec un compte, ou sans compte en laissant votre nom et votre numéro. Sans compte, votre commande est enregistrée, puis WhatsApp s&apos;ouvre avec un récapitulatif à envoyer à KALIMA : la suite s&apos;organise dans cette conversation. Si le message envoyé diffère de la commande enregistrée sur le site, c&apos;est la commande enregistrée qui fait foi.
        </p>
        <p>
          Recevoir votre demande de commande ne signifie pas que la commande est payée ou confirmée. <strong>La commande est confirmée seulement après la vérification, par KALIMA, du paiement intégral.</strong> Vous recevez alors un e-mail de confirmation ou, si vous avez commandé sans compte, un message de KALIMA sur WhatsApp.
        </p>
      </section>

      <section>
        <h2 id="paiement">5. Le paiement</h2>
        <ul>
          <li>Les commandes ordinaires du site se paient en totalité, en une seule fois.</li>
          <li>
            Le paiement se fait avec le lien de paiement enregistré par KALIMA, affiché dans votre compte ou transmis sur WhatsApp si vous avez commandé sans compte. Tant que ce lien n&apos;est pas disponible, le site vous indique que le paiement en ligne est momentanément indisponible : aucune commande n&apos;est alors considérée comme payée.
          </li>
          <li>KALIMA peut vérifier le paiement à la main avant de lancer la préparation.</li>
          <li>Échanger avec KALIMA sur WhatsApp ne vaut ni paiement, ni confirmation de commande.</li>
          <li>
            Pour toute commande d&apos;un montant égal ou supérieur à {formatPrice(CONTRACT_THRESHOLD)}, KALIMA conserve les éléments du contrat électronique : le récapitulatif de la commande, les conditions acceptées, leur version et la date d&apos;acceptation. Vous y avez accès à tout moment depuis la page de suivi de votre commande, dans votre compte ; si vous avez commandé sans compte, demandez-les à KALIMA en indiquant votre numéro de commande.
          </li>
        </ul>
      </section>

      <section>
        <h2 id="preparation">6. Préparation et annulation</h2>
        <p>Les produits sont fabriqués à la demande. Après la vérification du paiement, la commande est confirmée puis préparée.</p>
        <p>
          Tant que vous n&apos;avez pas payé, vous pouvez annuler votre commande depuis votre compte ou, si vous avez commandé sans compte, en écrivant à KALIMA sur WhatsApp. Dès que le paiement a été signalé ou vérifié, l&apos;annulation ou la modification ne peut plus se faire automatiquement : contactez KALIMA rapidement, notamment en cas d&apos;erreur. Une fois la préparation commencée, aucune annulation ni modification n&apos;est possible depuis le compte.
        </p>
        <p>Toute demande exceptionnelle est étudiée directement par KALIMA, selon l&apos;état réel de la préparation.</p>
      </section>

      <section>
        <h2 id="livraison">7. Livraison et retrait</h2>
        <p>La livraison ou le retrait est organisé après la commande.</p>
        <ul>
          <li>
            <strong>Livraison :</strong> KALIMA réserve actuellement le trajet. Le prix et les conditions du trajet sont fixés par Yango ou par le service de livraison concerné.
          </li>
          <li>Pour que tout se passe bien, indiquez un numéro joignable, une adresse correcte, le quartier et un repère assez précis.</li>
          <li>Une erreur dans l&apos;adresse ou l&apos;indisponibilité du client peut entraîner un retard ou de nouveaux frais de livraison.</li>
          <li>
            <strong>Retrait :</strong> le retrait convenu s&apos;effectue à {LEGAL_FALLBACK.pickupArea}. Ce n&apos;est pas une boutique ouverte au public : le moment du retrait se convient à l&apos;avance avec KALIMA.
          </li>
        </ul>
      </section>

      <section>
        <h2 id="suivi">8. Le suivi de votre commande</h2>
        <p>Vous êtes prévenu à chacune de ces étapes, par e-mail à l&apos;adresse de votre compte ou, si vous avez commandé sans compte, par KALIMA sur WhatsApp :</p>
        <ol>
          <li>le paiement est vérifié et la commande est confirmée ;</li>
          <li>la préparation a commencé ;</li>
          <li>la commande est prête, ou en cours de livraison ;</li>
          <li>la commande est remise ou livrée.</li>
        </ol>
        <p>Chaque changement d&apos;étape est enregistré dans le journal de KALIMA. Avec un compte, vous pouvez aussi suivre votre commande à tout moment sur le site.</p>
      </section>

      <section>
        <h2 id="reclamations">9. Réclamations</h2>
        <p>
          Un produit manque, ne correspond pas à votre commande ou est visiblement abîmé ? Contactez KALIMA le plus vite possible sur WhatsApp au {contact.phone}, en indiquant votre numéro de commande et, si possible, en joignant des photographies.
        </p>
        <p>KALIMA examine chaque situation et propose une solution adaptée aux faits constatés. Ces conditions ne retirent aucun des droits que la loi vous reconnaît.</p>
      </section>

      <section>
        <h2 id="sur-mesure">10. Box famille et événements</h2>
        <ul>
          <li>Une box famille personnalisée commence par une demande de composition. KALIMA fixe ensuite le prix, avant toute confirmation.</li>
          <li>Un événement fait l&apos;objet d&apos;un devis. L&apos;acompte convenu pour un événement est de 45 %.</li>
          <li>Ces demandes sont distinctes des commandes ordinaires du catalogue, qui se paient intégralement en ligne.</li>
        </ul>
      </section>

      <section>
        <h2 id="droit">11. Droit applicable</h2>
        <p>
          Les commandes sont soumises aux règles applicables au Sénégal, notamment à la législation sur les transactions électroniques et à celle sur la protection des données personnelles (voir la <Link href="/infos/confidentialite">politique de confidentialité</Link>).
        </p>
        <p>En cas de désaccord, nous cherchons d&apos;abord ensemble une solution à l&apos;amiable.</p>
      </section>

      <section>
        <h2 id="version">12. Acceptation et version</h2>
        <p>
          Avant de valider une commande, une case à cocher, non cochée au départ, vous permet de confirmer que vous avez lu et accepté ces conditions de vente et la <Link href="/infos/confidentialite">politique de confidentialité</Link>. KALIMA enregistre avec la commande la version acceptée et la date d&apos;acceptation.
        </p>
        <p>
          Version des textes : <strong className="tabular">{LEGAL_VERSION}</strong>. Dernière mise à jour : {LEGAL_UPDATED_LABEL}. Une question ? Écrivez à <a href={`mailto:${contact.email}`}>{contact.email}</a>.
        </p>
      </section>
    </InfoPage>
  );
}
