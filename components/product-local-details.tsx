import Link from "next/link";
import { getCityBySlug, type CitySlug } from "@/lib/cities";
import {
  productPreparation,
  rentalAlternative,
} from "@/lib/product-local-guidance";
import {
  getCityProductOverlay,
  INCLUDED_DELIVERY_ZONES,
} from "@/lib/city-product-overlay";
import { hubCityPath, locationRentalProductPath } from "@/lib/routes";
import { careServiceCityPath } from "@/lib/care-services";
import type { Product } from "@/lib/product-types";

export default function ProductLocalDetails({
  product,
  citySlug,
  rental = false,
}: {
  product: Product;
  citySlug: CitySlug;
  rental?: boolean;
}) {
  const city = getCityBySlug(citySlug)!;
  const overlay = getCityProductOverlay(citySlug);
  const alternative = rental ? undefined : rentalAlternative(product.slug);
  return (
    <section
      className="mt-12 rounded-3xl bg-surface-container-low p-5 sm:p-8"
      aria-labelledby="prepare-product-request"
    >
      <h2
        id="prepare-product-request"
        className="font-heading text-xl font-semibold text-secondary sm:text-2xl"
      >
        Préparer votre {rental ? "location" : "achat"} à {city.name}
      </h2>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-heading font-semibold">
            Les points à vérifier pour ce matériel
          </h3>
          <ul className="mt-3 list-disc space-y-3 pl-5 text-sm leading-relaxed text-on-surface-variant">
            {productPreparation(product.name).map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-3 text-sm leading-relaxed text-on-surface-variant">
          <h3 className="font-heading font-semibold text-on-surface">
            Votre interlocuteur et la livraison
          </h3>
          <p>{overlay.opsNote}</p>
          <p>
            {rental
              ? overlay.locationDeliveryDetail
              : overlay.venteDeliveryDetail}{" "}
            Indiquez votre quartier, l’étage et l’accès au logement.{" "}
            {INCLUDED_DELIVERY_ZONES[citySlug]
              ? "Le délai et l’installation éventuelle sont confirmés au devis."
              : "Le délai, les frais et l’installation éventuelle sont à confirmer au devis."}
          </p>
          {city.streetAddress ? (
            <p>
              Adresse : {city.address}. Appelez avant de vous déplacer pour
              confirmer les horaires et le matériel disponible.
            </p>
          ) : (
            <p>
              Les demandes pour {city.name} passent par la coordination
              nationale. SOS Santé n’y présente pas de local d’accueil.
            </p>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-3 pt-2 font-medium text-primary">
            <a href={`tel:${city.phone}`}>{city.phoneDisplay}</a>
            <Link href={hubCityPath(citySlug)}>
              Matériel et contacts à {city.name}
            </Link>
            <Link
              href={careServiceCityPath(
                "soins-infirmiers-a-domicile",
                citySlug,
              )}
            >
              Demander des soins à domicile
            </Link>
            {alternative && (
              <Link href={locationRentalProductPath(alternative, citySlug)}>
                Étudier une option en location
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
