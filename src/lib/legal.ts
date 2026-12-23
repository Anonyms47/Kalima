// Informations légales communes aux pages, à la case d'acceptation et à la commande.
// Les coordonnées ci-dessous sont celles vérifiées par KALIMA ; les réglages de l'administration les remplacent quand ils sont renseignés.

/** Version des conditions de vente et de la politique de confidentialité acceptées à la commande. À changer à chaque modification de fond de ces textes. */
export const LEGAL_VERSION = "2026-12-23";
export const LEGAL_UPDATED_LABEL = "23 décembre 2026";

/** À partir de ce montant (FCFA), le contrat électronique est conservé et mis à disposition du client. */
export const CONTRACT_THRESHOLD = 20_000;

export const LEGAL_FALLBACK = {
  email: "contact@kalimasn.com",
  phone: "+221 70 926 22 07",
  whatsappNumber: "221709262207",
  site: "https://kalimasn.com",
  pickupArea: "Dalifort",
} as const;

type ContactSettings = { contact: { email: string; phone: string; whatsapp_number: string } };

export function legalContact(settings: ContactSettings) {
  return {
    email: settings.contact.email || LEGAL_FALLBACK.email,
    phone: settings.contact.phone || LEGAL_FALLBACK.phone,
    whatsappNumber: settings.contact.whatsapp_number || LEGAL_FALLBACK.whatsappNumber,
  };
}
