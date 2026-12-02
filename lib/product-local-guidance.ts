import { getCityBySlug, type CitySlug } from "./cities";
import { INCLUDED_DELIVERY_ZONES } from "./city-product-overlay";

export function productPreparation(productName: string) {
  const name = productName.toLowerCase();
  if (/fauteuil|béquille|bequille|déambulateur/.test(name))
    return [
      "Mesurez les passages, les portes et l’ascenseur avant de choisir le matériel.",
      "Précisez la taille de l’utilisateur, les transferts et le type de trajet envisagé. Faites confirmer les dimensions et la charge admissible du modèle proposé.",
      "Demandez les dimensions repliées et le poids si le matériel doit entrer dans un coffre ou être porté dans un escalier.",
    ];
  if (/lit |matelas|lève|leve|table d.examen/.test(name))
    return [
      "Mesurez la pièce, les portes et l’ascenseur ; prévoyez la place nécessaire pour circuler et accompagner la personne.",
      "Indiquez l’étage, les marches et les possibilités de stationnement. Faites confirmer les dimensions et les accessoires du modèle proposé.",
      "Précisez si le montage, la démonstration ou la reprise sont nécessaires ; leur inclusion doit figurer au devis.",
    ];
  if (/oxygène|oxygene|cpap|airfit|airsense|vni|lumis|nébul|nebul/.test(name))
    return [
      "Transmettez la référence recherchée et les caractéristiques de la prescription, si elle est requise. Le choix clinique et les réglages relèvent du professionnel de santé.",
      "Faites confirmer les accessoires compatibles, les consommables inclus et les conditions d’entretien du modèle proposé.",
      "Précisez l’usage à domicile ou en déplacement et les contraintes d’alimentation. Demandez la notice et une démonstration avant utilisation.",
    ];
  if (
    /analyse|hémoglob|hemoglob|moniteur|stéril|steril|autoclave|défibrill|defibrill|chirurgical/.test(
      name,
    )
  )
    return [
      "Précisez la référence, l’usage professionnel et les caractéristiques techniques attendues avant de demander un devis.",
      "Demandez la liste des accessoires et consommables compatibles, ainsi que les conditions de formation, d’entretien et de garantie.",
      "Faites valider le choix et l’utilisation par un professionnel qualifié ; une fiche catalogue ne remplace pas les instructions du fabricant.",
    ];
  return [
    "Indiquez la référence souhaitée, l’usage envisagé et les contraintes de place ou de transport.",
    "Faites confirmer les dimensions, les accessoires inclus et les conditions d’entretien du modèle proposé.",
    "Demandez un devis précisant le matériel, les frais éventuels de livraison et les conditions de garantie.",
  ];
}

export function localProductFaqs(
  productName: string,
  citySlug: CitySlug,
  rental = false,
) {
  const city = getCityBySlug(citySlug)!;
  return [
    {
      question: `Que vérifier avant ${rental ? "de louer" : "d’acheter"} ${productName} à ${city.name} ?`,
      answer: productPreparation(productName).join(" "),
    },
    {
      question: `Comment connaître le prix et la disponibilité à ${city.name} ?`,
      answer: `Envoyez la référence, votre quartier à ${city.name}${rental ? ", la date de début et la durée souhaitée" : " et la date souhaitée"}. L’équipe confirme les options disponibles et établit un devis. Le catalogue ne garantit pas un stock immédiat.`,
    },
    {
      question: `Comment préparer la livraison à ${city.name} ?`,
      answer: INCLUDED_DELIVERY_ZONES[citySlug]
        ? `Précisez votre adresse et l’accès au logement, notamment l’étage, l’ascenseur et les marches. La livraison et l’installation sont incluses à ${INCLUDED_DELIVERY_ZONES[citySlug]}. Pour les autres zones, les frais sont confirmés au devis, ainsi que le délai${rental ? " et la récupération en fin de location" : ""}.`
        : `Précisez votre adresse et l’accès au logement, notamment l’étage, l’ascenseur et les marches. Pour ${city.zones.slice(0, 4).join(", ")} et les autres quartiers, le délai, les frais et ${rental ? "la récupération en fin de location" : "le montage éventuel"} sont confirmés avant validation.`,
    },
    {
      question: rental
        ? "Quelles conditions vérifier pour la restitution ?"
        : "Quels documents et services demander avec le matériel ?",
      answer: rental
        ? "Faites préciser la durée, la prolongation, le dépôt de garantie éventuel, l’entretien et les modalités de restitution. La livraison, l’installation et la reprise sont incluses uniquement si le devis le précise."
        : "Demandez une facture, la référence exacte, les accessoires inclus, la notice et les conditions de garantie applicables. Faites préciser l’installation et l’assistance disponibles pour le modèle retenu.",
    },
  ];
}

export function rentalAlternative(slug: string) {
  if (/^fauteuil-roulant-pliable/.test(slug))
    return "fauteuil-roulant-location";
  if (/^lit-electrique|^lit-medicalise/.test(slug))
    return "lit-medicalise-electrique-matelas-location";
  if (/^concentrateur-oxygene-10l/.test(slug))
    return "concentrateur-oxygene-10l-nebuliseur-location";
  if (/^concentrateur-oxygene-5l/.test(slug))
    return "concentrateur-oxygene-5l-nebuliseur-location";
  if (/resmed-airsense-s10/.test(slug)) return "resmed-airsense-s10-autoset";
  return undefined;
}

export const priorityProductSlugs = [
  "fauteuil-roulant-pliable-classique",
  "table-examen",
  "analyse-hemoglobine-glyquee-hba1c",
  "lit-electrique-3-articulations",
  "analyseur-glycohemoglobine-biohermes",
  "moniteur-multiparametrique-op-6500",
  "bequille-s-m-l",
  "masques-cpap-airfit-resmed",
  "fauteuil-roulant-electrique-classique",
  "matelas-anti-escarre-air-compresseur",
  "concentrateur-oxygene-10l-optimium",
] as const;
