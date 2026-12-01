import Link from "next/link";
import { getCityBySlug, type CitySlug } from "@/lib/cities";
import { BUSINESS_PROFILES } from "@/lib/business-profiles";

export function OfficeContactCards({
  citySlugs = ["agadir", "casablanca"],
}: {
  citySlugs?: ("agadir" | "casablanca")[];
}) {
  return (
    <div
      className={
        citySlugs.length > 1
          ? "grid gap-5 sm:grid-cols-2"
          : "grid max-w-2xl gap-5"
      }
    >
      {citySlugs.map((slug) => {
        const city = getCityBySlug(slug as CitySlug)!;
        const profile = BUSINESS_PROFILES[slug];
        return (
          <article
            key={slug}
            className="rounded-2xl border border-surface-container-high bg-white p-5"
          >
            <h3 className="font-heading mb-2 text-lg font-semibold text-primary">
              Notre local à {city.name}
            </h3>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              {city.address}
            </p>
            <p className="mt-2 text-sm text-on-surface-variant">
              Contactez l’équipe avant de vous déplacer pour confirmer les
              horaires et le matériel disponible.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-primary">
              <a href={`tel:${city.phone}`}>{city.phoneDisplay}</a>
              <a href={profile.url} target="_blank" rel="noopener noreferrer">
                Adresse et avis sur Google Maps
              </a>
              <Link href={`/${slug}`}>Services à {city.name}</Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
