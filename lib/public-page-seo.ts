import { getCityBySlug, type CitySlug } from "./cities";

export const HOME_SEO = {
  title: "Location et vente de matériel médical au Maroc | SOS Santé",
  description:
    "Lits médicalisés, fauteuils roulants et matériel respiratoire au Maroc. Disponibilité, livraison et installation à confirmer. Devis WhatsApp.",
};

export const SERVICES_SEO = {
  title: "Infirmier, kiné et médecin à domicile au Maroc | SOS Santé",
  description:
    "Demandez un infirmier, un kiné, un médecin ou une aide à domicile au Maroc. Créneaux et tarifs confirmés avec le partenaire. Contact WhatsApp.",
};

const CITY_DESCRIPTIONS: Record<CitySlug, string> = {
  agadir:
    "Matériel médical à Agadir : location, vente et livraison depuis notre local. Lits, fauteuils et oxygène selon disponibilité. Devis WhatsApp.",
  casablanca:
    "Location et vente de matériel médical à Casablanca. Contact Boulevard Anoual, livraison selon votre quartier et disponibilité. Devis WhatsApp.",
  rabat:
    "Matériel médical à Rabat, Salé et Témara : location, vente et livraison selon disponibilité. Coordination depuis Casablanca. Devis WhatsApp.",
  marrakech:
    "Location et vente de matériel médical à Marrakech : Guéliz, Hivernage, Médina et environs. Livraison selon disponibilité. Devis WhatsApp.",
  tanger:
    "Matériel médical à Tanger : location, vente et livraison vers Malabata, Boukhalef et environs, selon disponibilité. Devis WhatsApp.",
};

export function cityHubSeo(citySlug: CitySlug) {
  const city = getCityBySlug(citySlug)!;
  return {
    title: `Matériel médical à ${city.name} : location et vente | SOS Santé`,
    description: CITY_DESCRIPTIONS[citySlug],
  };
}

export function careServiceMeta(serviceSlug: string, citySlug: CitySlug) {
  const city = getCityBySlug(citySlug)!;
  const labels: Record<string, string> = {
    "medecin-a-domicile": "Médecin à domicile",
    "soins-infirmiers-a-domicile": "Infirmier à domicile",
    "kinesitherapie-a-domicile": "Kinésithérapie à domicile",
    "aide-soignant-a-domicile": "Aide-soignant à domicile",
    "ambulance-maroc": "Transport sanitaire",
  };
  const descriptions: Record<string, string> = {
    "medecin-a-domicile": `Besoin d’un médecin à domicile à ${city.name} ? Demandez un créneau et les honoraires d’un médecin partenaire disponible. Appel ou WhatsApp.`,
    "soins-infirmiers-a-domicile": `Infirmier à domicile à ${city.name} : pansements, injections et suivi selon prescription. Tarif et créneau à confirmer. Demande WhatsApp.`,
    "kinesitherapie-a-domicile": `Kinésithérapie à domicile à ${city.name} avec un professionnel partenaire. Indiquez votre besoin pour vérifier créneau et tarif. Contact WhatsApp.`,
    "aide-soignant-a-domicile": `Aide-soignant à domicile à ${city.name} : toilette, repas et accompagnement quotidien. Missions et disponibilité à confirmer. Demande WhatsApp.`,
    "ambulance-maroc": `Transport sanitaire programmé à ${city.name} : trajet, véhicule et accompagnement à préciser avec un partenaire disponible. Demande de devis.`,
  };
  return {
    title: `${serviceSlug === "soins-infirmiers-a-domicile" && citySlug === "agadir" ? "Infirmier à domicile à Agadir : injections, pansements" : `${labels[serviceSlug] ?? "Services à domicile"} à ${city.name}`} | SOS Santé`,
    description: descriptions[serviceSlug] ?? SERVICES_SEO.description,
  };
}
