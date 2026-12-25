import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info-page";
import { LEGAL_FALLBACK, LEGAL_UPDATED_LABEL, legalContact } from "@/lib/legal";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Mentions légales du site kalimasn.com : éditeur, contact, hébergement, conception et propriété intellectuelle.",
};

const SECTIONS = [
  { id: "editeur", label: "L'activité et le site" },
  { id: "realisation", label: "Conception et hébergement" },
  { id: "propriete", label: "Propriété intellectuelle" },
  { id: "liens", label: "Liens vers d'autres services" },
];

export default async function LegalNoticePage() {
  const settings = await getSettings();
  const contact = legalContact(settings);
  const publisher = settings.publisher.name.trim();
  return (
    <InfoPage
      eyebrow="Infos"
      title="Mentions légales"
      intro="Qui édite le site kalimasn.com, qui l'a conçu et où il est hébergé."
      updated={LEGAL_UPDATED_LABEL}
      toc={SECTIONS}
    >
      <section>
        <h2 id="editeur">1. L&apos;activité et le site</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-[13rem_1fr]">
          <dt className="font-semibold">Nom commercial</dt>
          <dd>KALIMA</dd>
          <dt className="font-semibold">Activité</dt>
          <dd>Pâtisserie artisanale vendue en ligne</dd>
          <dt className="font-semibold">Site</dt>
          <dd>kalimasn.com</dd>
          <dt className="font-semibold">E-mail</dt>
          <dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd>
          <dt className="font-semibold">Téléphone</dt>
          <dd>{contact.phone}</dd>
          <dt className="font-semibold">Zone d&apos;activité</dt>
          <dd>Dakar, Sénégal</dd>
          <dt className="font-semibold">Retrait convenu</dt>
          <dd>{LEGAL_FALLBACK.pickupArea}</dd>
          <dt className="font-semibold">Boutique</dt>
          <dd>Il n&apos;y a pas de boutique ouverte au public : tout se commande en ligne.</dd>
          <dt className="font-semibold">Responsable de publication</dt>
          <dd>{publisher ? `${publisher} (KALIMA)` : "KALIMA"}</dd>
        </dl>
        <p>
          Pour toute question, utilisez la page <Link href="/contact">Contact</Link>.
        </p>
      </section>

      <section>
        <h2 id="realisation">2. Conception et hébergement</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-[13rem_1fr]">
          <dt className="font-semibold">Conception et réalisation</dt>
          <dd>Drifty</dd>
          <dt className="font-semibold">Hébergement de l&apos;application</dt>
          <dd>Vercel</dd>
          <dt className="font-semibold">Base de données et stockage</dt>
          <dd>Supabase</dd>
          <dt className="font-semibold">Envoi des e-mails</dt>
          <dd>Brevo</dd>
          <dt className="font-semibold">Nom de domaine</dt>
          <dd>kalimasn.com</dd>
        </dl>
        <p>
          Ces prestataires traitent des données pour le compte de KALIMA : voir la <Link href="/infos/confidentialite">politique de confidentialité</Link>.
        </p>
      </section>

      <section>
        <h2 id="propriete">3. Propriété intellectuelle</h2>
        <p>
          Le logo, l&apos;identité visuelle, les photographies, les textes et les autres éléments de la marque KALIMA ne peuvent pas être copiés, modifiés ou réutilisés sans l&apos;autorisation de KALIMA, sauf pour les droits qui appartiennent à leurs titulaires respectifs (par exemple les marques des produits ou des services cités).
        </p>
      </section>

      <section>
        <h2 id="liens">4. Liens vers d&apos;autres services</h2>
        <p>
          Le site peut contenir des liens vers des services tiers (WhatsApp, Instagram, Snapchat, Google Maps, service de paiement, service de livraison…). KALIMA ne contrôle ni leur contenu, ni leurs conditions d&apos;utilisation, ni leur politique de confidentialité.
        </p>
      </section>
    </InfoPage>
  );
}
