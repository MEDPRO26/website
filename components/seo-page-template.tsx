"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import Breadcrumb from "@/components/breadcrumb";
import JsonLd from "@/components/json-ld";
import CityLinks from "@/components/city-links";
import LocationCatalogGrid from "@/components/location-catalog-grid";
import LocationCityEnrichmentSections from "@/components/location-city-enrichment";
import Navbar from "@/components/navbar";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import SiteFooter from "@/components/site-footer";
import { DEFAULT_CITY_SLUG, cities } from "@/lib/cities";
import { HERO_IMAGE } from "@/lib/brand";
import { getLocationCityEnrichment } from "@/lib/location-city-enrichment";
import {
  PHONE_DISPLAY,
  PHONE_NUMBER,
  whatsAppHref,
  type Product,
} from "@/lib/products";
import {
  hubCityPath,
  locationRentalProductPath,
  venteProductPath,
} from "@/lib/routes";
import type { SeoCategory, SeoCity } from "@/lib/seo-data";
import { cityWhatsAppHref, cityWhatsAppText } from "@/lib/whatsapp-lines";
import {
  breadcrumbSchema,
  buildGraph,
  faqSchema,
  itemListSchema,
  localBusinessSchema,
  webPageSchema,
} from "@/lib/schema";


function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

function FaqAccordion({
  faqs,
}: {
  faqs: { question: string; answer: string }[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {faqs.map((faq, index) => {
        const isOpen = openIndex === index;
        return (
          <div
            key={faq.question}
            className={`overflow-hidden rounded-2xl border transition-all duration-300 ${
              isOpen
                ? "border-primary/20 bg-white shadow-md"
                : "border-surface-container bg-white"
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : index)}
              aria-expanded={isOpen}
              className="flex w-full cursor-pointer items-center justify-between p-4 text-left sm:p-5"
            >
              <span className="font-heading pr-4 text-base font-semibold text-primary sm:text-lg">
                {faq.question}
              </span>
              <span
                className={`shrink-0 rounded-full bg-primary-container/15 p-1 text-primary transition-transform duration-300 ${
                  isOpen ? "rotate-180" : ""
                }`}
              >
                <MaterialIcon name="expand_more" />
              </span>
            </button>
            <div
              className="grid transition-all duration-300 ease-in-out"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <p className="border-t border-surface-container p-4 pt-3 font-body text-sm leading-relaxed text-on-surface-variant sm:p-5 sm:pt-4 sm:text-base">
                  {faq.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProductCard({
  product,
  citySlug = DEFAULT_CITY_SLUG,
  linkMode = "vente",
}: {
  product: Product;
  citySlug?: string;
  linkMode?: "vente" | "location";
}) {
  const productPath =
    linkMode === "location"
      ? locationRentalProductPath(product.slug, citySlug)
      : venteProductPath(product.slug, citySlug);
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-surface-container-high bg-white shadow-sm transition-all duration-300 hover:-translate-y-2 hover:shadow-xl">
      <Link
        href={productPath}
        className="relative aspect-[4/3] overflow-hidden"
      >
        <Image
          src={product.image}
          alt={product.alt}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${product.categoryStyle}`}
        >
          {product.category}
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link href={productPath}>
          <h3 className="font-heading mb-2 text-lg font-semibold text-primary transition-colors hover:text-primary-container sm:text-xl">
            {product.name}
          </h3>
        </Link>
        <p className="font-body mb-5 flex-1 text-sm leading-relaxed text-on-surface-variant sm:text-base">
          {product.description}
        </p>
        <div className="flex items-center justify-between border-t border-surface-container pt-4">
          <span className="font-heading text-sm font-bold text-secondary sm:text-base">
            Tarif sur demande
          </span>
          <Link
            href={productPath}
            aria-label={`Voir ${product.name}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary transition-all hover:scale-110 hover:bg-primary-container"
          >
            <MaterialIcon name="arrow_forward" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function CtaSection({
  title,
  whatsappHref,
  phoneNumber,
  phoneDisplay,
}: {
  title: string;
  whatsappHref?: string;
  phoneNumber?: string;
  phoneDisplay?: string;
}) {
  const wa =
    whatsappHref ??
    whatsAppHref(
      "Bonjour SOS Santé, je souhaite louer du matériel médical.",
      "materiel"
    );
  const tel = phoneNumber || PHONE_NUMBER;
  const telLabel = phoneDisplay || PHONE_DISPLAY;

  return (
    <section className="px-4 pb-14 sm:px-6 sm:pb-20">
      <div className="mx-auto max-w-5xl rounded-[32px] bg-primary px-6 py-12 text-center text-on-primary shadow-2xl shadow-primary/25 sm:px-10 sm:py-16">
        <h2 className="font-heading mb-4 text-2xl font-bold sm:text-3xl md:text-4xl">
          {title}
        </h2>
        <p className="font-body mx-auto mb-8 max-w-xl text-base text-white/90 sm:text-lg">
          Demandez un devis : la disponibilité et les conditions sont confirmées après vérification.
          Notre équipe vous accompagne dans le choix du matériel adapté.
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <TrackedWhatsAppLink
            href={wa}
            placement="catalog"
            line="materiel"
            label="SEO page — CTA"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-8 py-4 text-base font-semibold text-primary shadow-lg transition-all hover:-translate-y-0.5 hover:bg-surface-container-low"
          >
            <WhatsAppIcon className="h-5 w-5" />
            WhatsApp
          </TrackedWhatsAppLink>
          <a
            href={`tel:${tel}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white px-8 py-4 text-base font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-white/10"
          >
            <MaterialIcon name="call" />
            {telLabel}
          </a>
        </div>
      </div>
    </section>
  );
}

export function SeoCategoryPage({
  category,
  products,
}: {
  category: SeoCategory;
  products: Product[];
}) {
  const hubPath = hubCityPath(DEFAULT_CITY_SLUG);
  const path = `/${category.slug}`;
  const categorySchema = buildGraph(
    webPageSchema(path, category.metaTitle, category.metaDescription, "CollectionPage"),
    breadcrumbSchema([
      { name: "Accueil", item: "/" },
      { name: "Matériel médical", item: hubPath },
      { name: category.label, item: path },
    ]),
    itemListSchema(
      `Matériel de ${category.label.toLowerCase()} en location`,
      path,
      products.map((product) => ({
        name: product.name,
        url: venteProductPath(product.slug, DEFAULT_CITY_SLUG),
      }))
    ),
    faqSchema(category.faqs, path)
  );

  return (
    <>
      <JsonLd data={categorySchema} />
      <Navbar />
      <main className="flex-1 pb-20 pt-[calc(var(--site-header-offset,4rem)+0.5rem)] md:pb-0">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Breadcrumb
              items={[
                { label: "Accueil", href: "/" },
                { label: "Matériel médical", href: hubPath },
                { label: category.label },
              ]}
            />
          </div>
        </div>

        <section className="relative overflow-hidden px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="absolute inset-0 -z-10">
            <div className="absolute -left-[10%] -top-[10%] h-[50%] w-[50%] rounded-full bg-primary/5 blur-[100px]" />
            <div className="absolute -bottom-[10%] -right-[10%] h-[50%] w-[50%] rounded-full bg-secondary/5 blur-[100px]" />
          </div>
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary">
              <MaterialIcon name={category.icon} className="text-base" />
              Catégorie catalogue
            </div>
            <h1 className="font-heading mb-5 text-3xl font-bold leading-tight tracking-tight text-primary sm:text-4xl md:text-5xl lg:text-6xl">
              {category.title}
            </h1>
            <p className="font-body mx-auto max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg md:text-xl">
              {category.description}
            </p>
          </div>
        </section>

        <section className="px-4 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8">
              <span className="mb-2 inline-block text-sm font-semibold uppercase tracking-wider text-primary-container">
                Notre sélection
              </span>
              <h2 className="font-heading text-xl font-semibold text-primary sm:text-2xl md:text-3xl">
                Matériel de {category.label.toLowerCase()} disponible à la
                location
              </h2>
            </div>
            {products.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-surface-container-low p-8 text-center text-on-surface-variant">
                Aucun produit dans cette catégorie pour le moment.
              </p>
            )}
          </div>
        </section>

        <section className="bg-surface-container-low px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-heading mb-6 text-2xl font-semibold text-primary sm:text-3xl">
              Pourquoi louer du matériel de {category.label.toLowerCase()} à
              Agadir ?
            </h2>
            <div className="font-body space-y-4 text-base leading-relaxed text-on-surface-variant sm:text-lg">
              {category.longDescription.split("\n\n").map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 text-center">
              <span className="mb-3 inline-block text-sm font-semibold uppercase tracking-wider text-primary-container">
                FAQ
              </span>
              <h2 className="font-heading text-2xl font-semibold text-secondary sm:text-3xl md:text-4xl">
                Questions fréquentes
              </h2>
            </div>
            <FaqAccordion faqs={category.faqs} />
          </div>
        </section>

        <CityLinks
          title={`Livraison de matériel de ${category.label.toLowerCase()} par ville`}
        />

        <CtaSection
          title={`Louer du matériel de ${category.label.toLowerCase()}`}
        />
      </main>
      <SiteFooter />
    </>
  );
}

export function SeoCityPage({
  city,
  products,
}: {
  city: SeoCity;
  products: Product[];
}) {
  const path = `/${city.slug}`;
  const hubCity = cities.find((c) => c.locationSlug === city.slug);
  const neighborhoods = hubCity?.zones ?? [];
  const enrichment = getLocationCityEnrichment(city.slug);
  const waHref = hubCity
    ? cityWhatsAppHref(
        hubCity,
        cityWhatsAppText(
          city.name,
          "Je souhaite louer du matériel médical."
        ),
        "materiel"
      )
    : whatsAppHref(
        cityWhatsAppText(
          city.name,
          "Je souhaite louer du matériel médical."
        ),
        "materiel"
      );

  const citySchema = buildGraph(
    webPageSchema(path, city.metaTitle, city.metaDescription),
    breadcrumbSchema([
      { name: "Accueil", item: "/" },
      { name: "Location matériel médical Maroc", item: "/location-materiel-medical" },
      { name: city.name, item: path },
    ]),
    localBusinessSchema({
      businessId: city.slug,
      citySlug: hubCity?.slug,
      path,
      description: city.description,
      addressLocality: city.name,
      areaServed: [
        { "@type": "City", name: city.name },
        { "@type": "Country", name: "Maroc" },
      ],
    }),
    itemListSchema(
      `Matériel médical en location à ${city.name}`,
      path,
      products.map((product) => ({
        name: product.name,
        url: locationRentalProductPath(product.slug, hubCity?.slug ?? DEFAULT_CITY_SLUG),
      }))
    ),
    faqSchema(city.faqs, path)
  );

  return (
    <>
      <JsonLd data={citySchema} />
      <Navbar />
      <main className="flex-1 pb-20 pt-[calc(var(--site-header-offset,4rem)+0.5rem)] md:pb-0">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Breadcrumb
              items={[
                { label: "Accueil", href: "/" },
                {
                  label: "Location Maroc",
                  href: "/location-materiel-medical",
                },
                { label: `Location matériel médical ${city.name}` },
              ]}
            />
          </div>
        </div>

        {/* Hero */}
        <section className="relative overflow-hidden px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="absolute inset-0 -z-10">
            <div className="absolute -left-[10%] -top-[10%] h-[50%] w-[50%] rounded-full bg-primary/5 blur-[100px]" />
            <div className="absolute -bottom-[10%] -right-[10%] h-[50%] w-[50%] rounded-full bg-secondary/5 blur-[100px]" />
          </div>
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary">
                <MaterialIcon name="location_on" className="text-base" />
                Livraison incluse
              </div>
              <h1 className="font-heading mb-5 text-3xl font-bold leading-tight tracking-tight text-secondary sm:text-4xl md:text-5xl lg:text-6xl">
                Location de{" "}
                <span className="text-primary">matériel médical</span> à{" "}
                {city.name}
              </h1>
              <p className="font-body mb-4 text-base leading-relaxed text-on-surface-variant sm:text-lg md:text-xl">
                {city.description}
              </p>
              <p className="font-body mb-8 text-sm leading-relaxed text-on-surface-variant sm:text-base">
                {city.deliveryText}
                {hubCity?.address ? ` · ${hubCity.address}` : null}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href="#produits"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-semibold text-on-primary shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary-container"
                >
                  Voir les produits
                  <MaterialIcon name="arrow_forward" className="text-lg" />
                </a>
                <TrackedWhatsAppLink
                  href={waHref}
                  placement="city_hub"
                  line="materiel"
                  label="Location ville — hero"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-secondary bg-white/60 px-6 py-3.5 text-base font-semibold text-secondary backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-secondary/10"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                  WhatsApp
                </TrackedWhatsAppLink>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-on-surface-variant sm:mt-8">
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon
                    name="check_circle"
                    className="text-status-success"
                  />
                  Disponibilité à confirmer
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon
                    name="check_circle"
                    className="text-status-success"
                  />
                  Devis gratuit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MaterialIcon
                    name="check_circle"
                    className="text-status-success"
                  />
                  Sans engagement
                </span>
              </div>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-2xl lg:aspect-square">
              <Image
                src={hubCity?.locationHeroImage ?? HERO_IMAGE}
                alt={`Location de matériel médical à ${city.name} avec livraison à domicile`}
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              <div className="absolute bottom-4 left-4 rounded-2xl bg-white/95 p-4 shadow-lg backdrop-blur-md">
                <p className="font-heading text-lg font-bold text-primary">+1000</p>
                <p className="text-sm text-on-surface-variant">
                  familles accompagnées
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Neighborhoods */}
        {neighborhoods.length > 0 && (
          <section className="border-y border-outline-variant/40 bg-surface-container-low/60 px-4 py-10 backdrop-blur-sm sm:px-6">
            <div className="mx-auto max-w-7xl">
              <h2 className="font-heading mb-5 text-xl font-semibold text-primary sm:text-2xl">
                Livraison dans tous les quartiers de {city.name}
              </h2>
              <div className="flex flex-wrap gap-2">
                {neighborhoods.map((neighborhood) => (
                  <span
                    key={neighborhood}
                    className="rounded-full bg-white px-4 py-2 text-sm font-medium text-on-surface shadow-sm"
                  >
                    {neighborhood}
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* All products */}
        <section
          id="produits"
          className="bg-surface-container-low px-4 py-14 sm:px-6 sm:py-20"
        >
          <div className="mx-auto max-w-7xl">
            <LocationCatalogGrid
              products={products}
              cityName={city.name}
              citySlug={hubCity?.slug ?? DEFAULT_CITY_SLUG}
              linkMode="location"
            />
          </div>
        </section>

        {/* Description */}
        <section className="px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-heading mb-6 text-2xl font-semibold text-primary sm:text-3xl">
              Pourquoi louer du matériel médical à {city.name} avec SOS Santé ?
            </h2>
            <div className="font-body space-y-4 text-base leading-relaxed text-on-surface-variant sm:text-lg">
              {city.longDescription.split("\n\n").map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
        </section>

        {enrichment ? (
          <LocationCityEnrichmentSections
            enrichment={enrichment}
            cityName={city.name}
          />
        ) : null}

        {/* FAQ */}
        <section className="bg-surface-container-low px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 text-center">
              <span className="mb-3 inline-block text-sm font-semibold uppercase tracking-wider text-primary-container">
                FAQ
              </span>
              <h2 className="font-heading text-2xl font-semibold text-secondary sm:text-3xl md:text-4xl">
                Questions fréquentes à {city.name}
              </h2>
            </div>
            <FaqAccordion faqs={city.faqs} />
          </div>
        </section>

        <CtaSection
          title={`Besoin de matériel médical à ${city.name} ?`}
          whatsappHref={waHref}
          phoneNumber={
            hubCity?.contactReady && hubCity.phone
              ? hubCity.phone
              : PHONE_NUMBER
          }
          phoneDisplay={
            hubCity?.contactReady && hubCity.phoneDisplay
              ? hubCity.phoneDisplay
              : PHONE_DISPLAY
          }
        />
      </main>
      <SiteFooter />
    </>
  );
}
