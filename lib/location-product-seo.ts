import { localProductFaqs } from "./product-local-guidance";
import type { Product } from "@/lib/product-types";
import { frenchDe, normalizePublicDash } from "@/lib/french";
import { getCityBySlug, type CitySlug } from "@/lib/cities";
import {
  formatZonesLine,
  getCityProductOverlay,
} from "@/lib/city-product-overlay";

const SEO_TITLE_SUFFIX = " | SOS Santé";

function rentalProductName(name: string) {
  return normalizePublicDash(name).replace(/\s*\(\s*location\s*\)/gi, "").replace(/\s+/g, " ").trim();
}

/** Meta title: product + city + brand. */
export function formatLocationProductMetaTitle(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(
    `${rentalProductName(productName)} en location à ${city.name}${SEO_TITLE_SUFFIX}`
  );
}

export function formatLocationProductMetaDescription(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  const product = rentalProductName(productName);
  return `SOS Santé Maroc vous aide à louer ${product} à ${city.name} selon disponibilité (${overlay.zonesLabel}). Demandez un devis et une orientation rapide.`;
}

export function formatLocationProductH1(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(
    `Location ${frenchDe(rentalProductName(productName))} à ${city.name}`
  );
}

export function formatLocationProductIntro(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  const product = normalizePublicDash(productName);
  return `${overlay.locationLead} Pour ${product}, nous vérifions les options disponibles auprès de fournisseurs partenaires à ${city.name} et vous accompagnons pour le devis, la durée et la livraison selon disponibilité. ${overlay.opsNote} ${overlay.deliveryNote}`;
}

export function formatLocationProductCta(citySlug: CitySlug): string {
  const city = getCityBySlug(citySlug)!;
  return `Demander une location à ${city.name}`;
}

export function formatLocationProductAvailabilityCta(citySlug: CitySlug): string {
  const city = getCityBySlug(citySlug)!;
  return `Vérifier la disponibilité à ${city.name}`;
}

export function formatLocationProductBreadcrumbLabel(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(
    `${normalizePublicDash(productName)} location ${city.name}`
  );
}

export function formatLocationProductZonesLine(citySlug: CitySlug): string {
  return formatZonesLine(citySlug);
}

export function getLocationProductTrustSignals(citySlug: CitySlug) {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  return [
    {
      icon: "local_shipping",
      title: `Livraison à ${city.name}`,
      text: overlay.locationDeliveryDetail,
    },
    {
      icon: "handshake",
      title: "Coordination location",
      text: overlay.opsNote,
    },
    {
      icon: "support_agent",
      title: "Devis sur demande",
      text: `Un conseiller étudie votre besoin de location à ${city.name} et vous oriente selon disponibilité.`,
    },
    {
      icon: "event_repeat",
      title: "Durée adaptable",
      text: `La durée de location à ${city.name} est précisée selon votre besoin et la disponibilité du matériel.`,
    },
  ];
}

export function getLocationProductFaqs(productName: string, citySlug: CitySlug): { question: string; answer: string }[] {
  return localProductFaqs(productName, citySlug, true);
}

export function isSensitiveLocationProduct(product: Product): boolean {
  const slug = product.slug.toLowerCase();
  return slug.includes("oxygene") || slug.includes("concentrateur") || product.name.toLowerCase().includes("oxygène");
}
