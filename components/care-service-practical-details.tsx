import Link from "next/link";
import { getCityBySlug, type CitySlug } from "@/lib/cities";

export function CareServicePracticalDetails({
  citySlug,
  medicalVisit,
}: {
  citySlug: CitySlug;
  medicalVisit: boolean;
}) {
  const city = getCityBySlug(citySlug)!;
  const hasOffice = Boolean(city.streetAddress);
  return (
    <section
      className="border-y border-surface-container-high bg-surface-container-low px-4 py-10 sm:px-6 lg:px-8"
      aria-labelledby="practical-details-heading"
    >
      <div className="mx-auto max-w-6xl">
        <h2
          id="practical-details-heading"
          className="font-heading mb-5 text-xl font-semibold text-primary"
        >
          Avant de confirmer{" "}
          {medicalVisit ? "une visite médicale" : "une intervention"} à{" "}
          {city.name}
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <h3 className="mb-2 font-semibold text-secondary">
              Horaires et disponibilité
            </h3>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Indiquez le jour et le créneau souhaités. Les nuits, week-ends et
              jours fériés nécessitent une confirmation du professionnel.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-secondary">
              Tarif et déplacement
            </h3>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Demandez les honoraires, les éventuels frais de déplacement et les
              modalités de règlement avant votre accord.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-secondary">Votre secteur</h3>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Précisez votre adresse :{" "}
              {city.zones
                .filter((zone) => !zone.includes("autres"))
                .slice(0, 5)
                .join(", ")}
              . Le professionnel confirme sa zone de déplacement.
            </p>
          </div>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-on-surface-variant">
          {hasOffice
            ? `La coordination de la demande se fait depuis notre local à ${city.name}. Le local n’est pas un cabinet de consultation.`
            : `La demande pour ${city.name} est coordonnée par le numéro national de Casablanca, sans agence physique annoncée dans cette ville.`}
        </p>
        <p className="mt-4 rounded-xl border border-primary/20 bg-white p-4 text-sm leading-relaxed text-secondary">
          <strong>Urgence vitale :</strong> contactez les services d’urgence
          officiels. Ce formulaire et WhatsApp servent à organiser une demande ;
          ils ne remplacent pas un service d’urgence.
        </p>
        <div className="mt-5 flex flex-wrap gap-5 text-sm font-semibold text-primary">
          <Link href={`/${city.slug}`}>
            Matériel et accompagnement à {city.name}
          </Link>
          <Link href="/contact">Contacter l’équipe</Link>
        </div>
      </div>
    </section>
  );
}
