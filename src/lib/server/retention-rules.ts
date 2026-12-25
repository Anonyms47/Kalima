// Durées de conservation (valeurs affichées dans la politique de confidentialité et appliquées par retention.ts).
export const RETENTION = {
  /** Sessions, codes et liens de connexion : supprimés un jour après leur expiration. */
  connectionDataDays: 1,
  /** Compteurs de limitation (adresse e-mail ou IP dans la clé) : deux jours. */
  rateLimitDays: 2,
  /** Suivi des e-mails envoyés : douze mois. */
  notificationMonths: 12,
  /** Journal d'administration, demandes non finalisées et comptes inactifs : trois ans. */
  years: 3,
  /** Même durée, en toutes lettres pour la politique de confidentialité. */
  yearsLabel: "trois ans",
} as const;
