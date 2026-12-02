import Link from "next/link";
import { OfficeContactCards } from "@/components/office-contact-cards";
import { getCityBySlug, type CitySlug } from "@/lib/cities";
import {
  getCityProductOverlay,
  INCLUDED_DELIVERY_ZONES,
} from "@/lib/city-product-overlay";
import { priorityProductSlugs } from "@/lib/product-local-guidance";
import { products } from "@/lib/products";
import { venteProductPath, locationRentalProductPath } from "@/lib/routes";

export default function CityPracticalDetails({
  citySlug,
}: {
  citySlug: CitySlug;
}) {
  const city = getCityBySlug(citySlug)!;
  const priorities = priorityProductSlugs
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p) => !!p);
  return (
    <section className="px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-7xl space-y-6">
        <h2 className="font-heading text-2xl font-semibold text-secondary">
          Organiser votre demande à {city.name}
        </h2>
        <p className="max-w-3xl text-on-surface-variant">
          {getCityProductOverlay(citySlug).opsNote} Précisez la référence, votre
          quartier et la date souhaitée.{" "}
          {INCLUDED_DELIVERY_ZONES[citySlug]
            ? `La livraison et l’installation sont incluses à ${INCLUDED_DELIVERY_ZONES[citySlug]}. La disponibilité et les conditions pour les autres zones sont confirmées avant votre accord.`
            : "La disponibilité, le transport, les frais et l’installation sont confirmés avant votre accord."}
        </p>
        {citySlug === "agadir" || citySlug === "casablanca" ? (
          <OfficeContactCards citySlugs={[citySlug]} />
        ) : (
          <p className="text-on-surface-variant">
            La couverture de {city.name} se coordonne à distance selon
            disponibilité ; nous n’y annonçons pas de bureau d’accueil. Contact
            national :{" "}
            <a
              className="font-semibold text-primary"
              href={`tel:${city.phone}`}
            >
              {city.phoneDisplay}
            </a>
            .
          </p>
        )}
        <div className="rounded-3xl bg-surface-container-low p-5 sm:p-7">
          <h3 className="font-heading text-lg font-semibold text-secondary">
            Comparer le matériel et préparer un devis
          </h3>
          <ul className="mt-4 grid gap-3 text-sm text-primary sm:grid-cols-2 lg:grid-cols-3">
            {priorities.map((product) => (
              <li key={product.slug}>
                <Link
                  className="hover:underline"
                  href={venteProductPath(product.slug, citySlug)}
                >
                  {product.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                className="hover:underline"
                href={locationRentalProductPath(
                  "fauteuil-roulant-location",
                  citySlug,
                )}
              >
                Fauteuil roulant en location
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
