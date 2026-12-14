/** User-facing billing labels shared by the honoraires report and payment confirmation. */
export const COMMISSION_BILLING = {
  flat: {label: "Forfait", rule: "Une seule fois", description: "Un honoraire unique pour toute la prestation, sans renouvellement."},
  monthly: {label: "Mensuel", rule: "Périodique — chaque mois", description: "Un honoraire par commande et par mois, à sa date anniversaire."},
  hourly: {label: "Horaire", rule: "Total de la période", description: "Tarif horaire × heures confirmées : un règlement pour toute la période, sans renouvellement mensuel."},
  daily: {label: "Journalier", rule: "Total de la période", description: "Tarif journalier × jours confirmés : un règlement pour toute la période, sans renouvellement mensuel."},
  once: {label: "Vente", rule: "Une seule fois", description: "Une commission ponctuelle par vente confirmée."},
} as const;

export type CommissionBillingFrequency = keyof typeof COMMISSION_BILLING;
