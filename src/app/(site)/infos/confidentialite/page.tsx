import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info-page";
import { LEGAL_FALLBACK, LEGAL_UPDATED_LABEL, LEGAL_VERSION, legalContact } from "@/lib/legal";
import { RETENTION } from "@/lib/server/retention-rules";
import { getSettings } from "@/lib/server/settings";
import { whatsappUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Confidentialité",
  description: "Comment KALIMA protège vos données personnelles : ce qui est enregistré, pourquoi, pendant combien de temps, et vos droits.",
};

const SECTIONS = [
  { id: "responsable", label: "Qui est responsable de vos données" },
  { id: "donnees", label: "Les données enregistrées" },
  { id: "finalites", label: "Pourquoi nous les utilisons" },
  { id: "acces", label: "Qui peut les voir" },
  { id: "transferts", label: "Hébergement et transferts hors du Sénégal" },
  { id: "durees", label: "Combien de temps nous les gardons" },
  { id: "cookies", label: "Cookies et stockage dans votre navigateur" },
  { id: "droits", label: "Vos droits" },
  { id: "securite", label: "Comment nous les protégeons" },
];

export default async function PrivacyPage() {
  const settings = await getSettings();
  const contact = legalContact(settings);
  const wa = whatsappUrl(contact.whatsappNumber, "Bonjour KALIMA, je vous écris au sujet de mes données personnelles :");
  const publisher = settings.publisher.name.trim();
  return (
    <InfoPage
      eyebrow="Infos"
      title="Confidentialité"
      intro="Ce que le site KALIMA enregistre, pourquoi, pendant combien de temps, qui peut le voir, et comment faire valoir vos droits."
      updated={LEGAL_UPDATED_LABEL}
      toc={SECTIONS}
    >
      <p>
        Cette politique respecte la loi sénégalaise n° 2008-12 du 25 janvier 2008 relative à la protection des données à caractère personnel. Version des textes : <span className="tabular">{LEGAL_VERSION}</span>.
      </p>

      <section>
        <h2 id="responsable">1. Qui est responsable de vos données</h2>
        <p>KALIMA est le responsable du traitement des données collectées sur le site {LEGAL_FALLBACK.site}.{publisher ? ` Responsable : ${publisher}.` : ""}</p>
        <ul>
          <li>E-mail : <a href={`mailto:${contact.email}`}>{contact.email}</a></li>
          <li>Téléphone et WhatsApp : {contact.phone}</li>
          <li>Activité exercée à Dakar (Sénégal) ; retrait convenu à {LEGAL_FALLBACK.pickupArea}.</li>
        </ul>
      </section>

      <section>
        <h2 id="donnees">2. Les données enregistrées</h2>
        <ul>
          <li>Votre nom, votre adresse e-mail et votre numéro de téléphone ou WhatsApp. Si vous commandez sans compte, l&apos;adresse e-mail n&apos;est pas demandée.</li>
          <li>Votre adresse, votre quartier et votre repère de livraison, si vous demandez une livraison.</li>
          <li>Le contenu et l&apos;historique de vos commandes.</li>
          <li>Votre petit mot personnalisé et vos éventuelles précisions.</li>
          <li>Les informations de paiement strictement nécessaires à la vérification (montant, date, référence de la commande).</li>
          <li>Vos demandes de box famille et d&apos;événements.</li>
          <li>Votre compte client.</li>
          <li>Pour les ambassadeurs : votre code et le nombre de filleuls validés.</li>
          <li>Des données techniques de sécurité et de connexion (par exemple l&apos;adresse IP lors d&apos;une demande de code de connexion ou d&apos;une commande sans compte).</li>
          <li>Les cookies strictement nécessaires au fonctionnement du site (voir plus bas).</li>
        </ul>
        <p>
          KALIMA ne stocke ni vos coordonnées bancaires, ni le code secret d&apos;un compte de paiement : le paiement se fait sur le service indiqué par le lien de paiement.
        </p>
      </section>

      <section>
        <h2 id="finalites">3. Pourquoi nous les utilisons</h2>
        <ul>
          <li>créer et sécuriser votre compte ;</li>
          <li>traiter et suivre vos commandes ;</li>
          <li>vérifier le paiement ;</li>
          <li>organiser le retrait ou la livraison ;</li>
          <li>vous envoyer les e-mails liés à votre commande et à votre connexion ;</li>
          <li>traiter vos demandes d&apos;événements et de box famille ;</li>
          <li>gérer le programme ambassadeur ;</li>
          <li>répondre à vos demandes ;</li>
          <li>assurer la sécurité du site, prévenir les abus et conserver les preuves nécessaires.</li>
        </ul>
      </section>

      <section>
        <h2 id="acces">4. Qui peut les voir</h2>
        <p>L&apos;équipe KALIMA n&apos;accède qu&apos;aux informations utiles à ses missions, avec des accès nominatifs.</p>
        <p>Pour faire fonctionner le site, KALIMA s&apos;appuie sur des prestataires techniques :</p>
        <ul>
          <li><strong>Vercel</strong> héberge l&apos;application ;</li>
          <li><strong>Supabase</strong> héberge la base de données et le stockage des photos ;</li>
          <li><strong>Brevo</strong> envoie les e-mails ;</li>
          <li><strong>WhatsApp</strong> transmet nos échanges : si vous commandez sans compte, le récapitulatif de votre commande y est préparé, et c&apos;est vous qui choisissez de l&apos;envoyer ;</li>
          <li>le <strong>service de livraison</strong> (par exemple Yango), quand une livraison est organisée : il reçoit les informations nécessaires au trajet.</li>
        </ul>
        <p>
          Un ambassadeur ne voit jamais le nom ni les coordonnées de ses filleuls : il voit seulement un compteur.
        </p>
      </section>

      <section>
        <h2 id="transferts">5. Hébergement et transferts hors du Sénégal</h2>
        <p>
          Certains de ces prestataires peuvent traiter ou héberger des données en dehors du Sénégal, selon leurs infrastructures. Nous ne prétendons pas offrir à ces transferts une garantie juridique particulière. Les mesures dont nous disposons réellement sont : des échanges chiffrés (HTTPS), des accès réservés et nominatifs, des clés d&apos;accès confidentielles, et le recours aux conditions et engagements que ces prestataires publient pour leurs services.
        </p>
      </section>

      <section>
        <h2 id="durees">6. Combien de temps nous les gardons</h2>
        <ul>
          <li><strong>Compte client :</strong> tant que vous utilisez votre compte. Un compte sans connexion ni commande depuis {RETENTION.yearsLabel}, et sans trace contractuelle, est supprimé.</li>
          <li><strong>Commandes, paiements et preuves contractuelles :</strong> le temps nécessaire aux obligations légales, jusqu&apos;à dix ans lorsque la réglementation l&apos;exige.</li>
          <li><strong>Demandes d&apos;événements ou de box famille non finalisées :</strong> {RETENTION.yearsLabel} au maximum après le dernier échange.</li>
          <li><strong>Codes de connexion à usage unique :</strong> valables 10 minutes, invalidés après usage ou expiration, puis supprimés dans la journée qui suit.</li>
          <li><strong>Sessions et limitation des essais :</strong> supprimées un jour après leur expiration ; les compteurs de limitation sont gardés {RETENTION.rateLimitDays} jours.</li>
          <li><strong>Suivi des e-mails envoyés :</strong> {RETENTION.notificationMonths} mois.</li>
          <li><strong>Journal des actions de l&apos;équipe :</strong> {RETENTION.yearsLabel}.</li>
          <li><strong>Panier et brouillon du petit mot :</strong> dans votre navigateur, jusqu&apos;à leur suppression, leur expiration ou la réinitialisation du navigateur.</li>
          <li><strong>Code ambassadeur mémorisé :</strong> 30 jours.</li>
        </ul>
      </section>

      <section>
        <h2 id="cookies">7. Cookies et stockage dans votre navigateur</h2>
        <p>Le site n&apos;utilise que ce qui est nécessaire à son fonctionnement :</p>
        <ul>
          <li>un cookie de <strong>session</strong>, pour vous garder connecté (30 jours pour un client) ;</li>
          <li>votre <strong>panier</strong> et le brouillon de votre petit mot, conservés dans votre navigateur ;</li>
          <li>si vous commandez sans compte, le récapitulatif de votre dernière commande, jusqu&apos;à la fermeture de l&apos;onglet ;</li>
          <li>si vous arrivez par le lien d&apos;un ambassadeur, un cookie qui mémorise son code pendant <strong>30 jours</strong>.</li>
        </ul>
        <p>
          Aucun cookie publicitaire, aucun outil de mesure d&apos;audience et aucun traceur de réseau social n&apos;est utilisé. Comme il n&apos;y a que des cookies strictement nécessaires, le site n&apos;affiche pas de bandeau de consentement.
        </p>
      </section>

      <section>
        <h2 id="droits">8. Vos droits</h2>
        <ul>
          <li>être informé de l&apos;utilisation de vos données ;</li>
          <li>y accéder ;</li>
          <li>les faire rectifier ;</li>
          <li>demander leur suppression, lorsque c&apos;est applicable ;</li>
          <li>vous opposer à leur utilisation pour un motif légitime ;</li>
          <li>retirer votre consentement, lorsque le traitement repose sur celui-ci.</li>
        </ul>
        <p>
          Pour exercer ces droits, écrivez à <a href={`mailto:${contact.email}`}>{contact.email}</a>, sur WhatsApp{wa ? <> (<a href={wa} target="_blank" rel="noopener noreferrer">message prêt</a>)</> : null} ou depuis la page <Link href="/contact">Contact</Link>. Une preuve d&apos;identité peut vous être demandée, uniquement lorsque c&apos;est nécessaire pour protéger votre compte et vos données.
        </p>
        <p>
          Si une difficulté persiste, vous pouvez contacter la Commission de Protection des Données Personnelles (CDP) du Sénégal.
        </p>
      </section>

      <section>
        <h2 id="securite">9. Comment nous les protégeons</h2>
        <ul>
          <li>Connexion par code à usage unique, valable 10 minutes, avec un nombre d&apos;essais limité.</li>
          <li>Accès nominatifs pour l&apos;équipe, avec des rôles distincts (gérante et gérants).</li>
          <li>Échanges chiffrés (HTTPS) sur tout le site.</li>
          <li>Journal des actions sensibles de l&apos;équipe.</li>
          <li>Base de données protégée table par table, et chaque commande n&apos;est visible que par l&apos;équipe et, avec un compte, par son client.</li>
          <li>Photos réencodées à l&apos;envoi, ce qui supprime aussi les informations cachées qu&apos;elles pourraient contenir.</li>
        </ul>
        <p>Dernière mise à jour : {LEGAL_UPDATED_LABEL}.</p>
      </section>
    </InfoPage>
  );
}
