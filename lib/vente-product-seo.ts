import { localProductFaqs } from "./product-local-guidance";
import type { Product } from "@/lib/product-types";
import { frenchDe, normalizePublicDash } from "@/lib/french";
import { getCityBySlug, type CitySlug } from "@/lib/cities";
import {
  formatZonesLine,
  getCityProductOverlay,
} from "@/lib/city-product-overlay";

const SEO_TITLE_SUFFIX = " | SOS Santé";

const SENSITIVE_SLUG_MARKERS = [
  "aspirateur-chirurgical",
  "defibrillateur",
  "sterilisateur",
  "autoclave",
] as const;

export function isSensitiveVenteProduct(product: Product): boolean {
  const slug = product.slug.toLowerCase();
  if (SENSITIVE_SLUG_MARKERS.some((marker) => slug.includes(marker))) {
    return true;
  }
  return product.name.toLowerCase().includes("chirurgical");
}

/** Meta title: product + city + brand. */
export function formatVenteProductMetaTitle(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(
    `${normalizePublicDash(productName)} ${city.name}${SEO_TITLE_SUFFIX}`
  );
}

export function formatVenteProductMetaDescription(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  const product = normalizePublicDash(productName);
  return `SOS Santé Maroc vous aide à trouver ${product} à ${city.name} selon disponibilité (${overlay.zonesLabel}). Demandez un devis et une orientation rapide.`;
}

/** H1 with clear city targeting. */
export function formatVenteProductH1(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(
    `Achat ${frenchDe(normalizePublicDash(productName))} à ${city.name}`
  );
}

export function formatVenteProductIntro(
  productName: string,
  citySlug: CitySlug,
  options?: { sensitive?: boolean }
): string {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  const product = normalizePublicDash(productName);
  const base = `${overlay.venteLead} Pour ${product}, notre équipe vérifie les options auprès de fournisseurs partenaires à ${city.name} et vous accompagne pour le devis, la livraison ou l'orientation adaptée. ${overlay.opsNote} ${overlay.deliveryNote}`;
  if (!options?.sensitive) return base;
  return `${base} Utilisation réservée aux professionnels qualifiés ou selon recommandation médicale.`;
}

export function formatVenteProductCta(citySlug: CitySlug): string {
  const city = getCityBySlug(citySlug)!;
  return `Demander le prix à ${city.name}`;
}

export function formatVenteProductAvailabilityCta(citySlug: CitySlug): string {
  const city = getCityBySlug(citySlug)!;
  return `Vérifier la disponibilité à ${city.name}`;
}

export function formatVenteProductBreadcrumbLabel(
  productName: string,
  citySlug: CitySlug
): string {
  const city = getCityBySlug(citySlug)!;
  return normalizePublicDash(`${normalizePublicDash(productName)} ${city.name}`);
}

export function formatVenteProductZonesLine(citySlug: CitySlug): string {
  return formatZonesLine(citySlug);
}

export function getVenteProductTrustSignals(citySlug: CitySlug) {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  return [
    {
      icon: "local_shipping",
      title: `Livraison à ${city.name}`,
      text: overlay.venteDeliveryDetail,
    },
    {
      icon: "handshake",
      title: "Mise en relation",
      text: overlay.opsNote,
    },
    {
      icon: "support_agent",
      title: "Devis sur demande",
      text: `Un conseiller étudie votre besoin à ${city.name} et vous oriente selon disponibilité.`,
    },
    {
      icon: "verified",
      title: "Orientation prudente",
      text: "SOS Santé n'est pas une pharmacie ni une clinique : service de coordination au Maroc.",
    },
  ];
}

export function getVenteProductFaqs(productName: string, citySlug: CitySlug): { question: string; answer: string }[] {
  return localProductFaqs(productName, citySlug, false);
}
