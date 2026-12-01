"use client";

import ProductLocalDetails from "@/components/product-local-details";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SiteFooter from "@/components/site-footer";
import Navbar from "@/components/navbar";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { useSubmitLead } from "@/hooks/use-submit-lead";
import {
  activeDeliveryCities,
} from "@/lib/delivery-cities";
import { getCityBySlug, DEFAULT_CITY_SLUG, type CitySlug } from "@/lib/cities";
import { LOCATION_PILLAR_PATH } from "@/lib/pillar-pages";
import {
  formatLocationProductAvailabilityCta,
  formatLocationProductBreadcrumbLabel,
  formatLocationProductCta,
  formatLocationProductH1,
  formatLocationProductIntro,
  formatLocationProductZonesLine,
  getLocationProductFaqs,
  getLocationProductTrustSignals,
  isSensitiveLocationProduct,
} from "@/lib/location-product-seo";
import { getLocationRentalProducts, LOCATION_PRICE_LABEL } from "@/lib/location-rental-products";
import type { Product } from "@/lib/products";
import {
  locationCityPath,
  locationRentalProductPath,
} from "@/lib/routes";
import { cityWhatsAppHref, cityWhatsAppText } from "@/lib/whatsapp-lines";

function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={`material-symbols-outlined select-none ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

function classNames(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export default function LocationProductDetail({
  product,
  citySlug = DEFAULT_CITY_SLUG,
}: {
  product: Product;
  citySlug?: CitySlug;
}) {
  const city = getCityBySlug(citySlug)!;
  const pathname = usePathname();
  const catalogPath = locationCityPath(citySlug);
  const productCrumbLabel = formatLocationProductBreadcrumbLabel(
    product.shortName,
    citySlug
  );
  const localIntro = formatLocationProductIntro(product.name, citySlug);
  const zonesLine = formatLocationProductZonesLine(citySlug);
  const ctaLabel = formatLocationProductCta(citySlug);
  const availabilityCtaLabel =
    formatLocationProductAvailabilityCta(citySlug);
  const faqs = getLocationProductFaqs(product.name, citySlug);
  const trustSignals = getLocationProductTrustSignals(citySlug);
  const sensitiveNote = isSensitiveLocationProduct(product)
    ? " Utilisation d'oxygène et matériel respiratoire selon recommandation médicale."
    : "";
  const { submit, isSubmitting, error: submitError } = useSubmitLead();
  const gallery = product.gallery ?? [product.image];
  const [activeImage, setActiveImage] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [formStatus, setFormStatus] = useState<"idle" | "success" | "error">(
    "idle"
  );
  const [formData, setFormData] = useState({
    name: "",
    deliveryCity: city.name,
    quantity: "1",
    phone: "",
    message: "",
  });
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const related = getLocationRentalProducts()
    .filter((item) => item.slug !== product.slug)
    .slice(0, 3);

  const nextImage = useCallback(() => {
    setActiveImage((prev) => (prev + 1) % gallery.length);
  }, [gallery.length]);

  const prevImage = useCallback(() => {
    setActiveImage((prev) => (prev - 1 + gallery.length) % gallery.length);
  }, [gallery.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gallery.length <= 1) return;
      if (e.key === "ArrowRight") nextImage();
      if (e.key === "ArrowLeft") prevImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gallery.length, nextImage, prevImage]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.changedTouches[0].screenX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || gallery.length <= 1) return;
    const delta = touchStartX - e.changedTouches[0].screenX;
    if (Math.abs(delta) > 50) {
      if (delta > 0) {
        nextImage();
      } else {
        prevImage();
      }
    }
    setTouchStartX(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim()) {
      setFormStatus("error");
      return;
    }

    const details = [
      `Catégorie : ${product.category}`,
      `Quantité : ${formData.quantity}`,
      formData.message.trim() ? formData.message.trim() : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await submit({
        client: formData.name.trim(),
        phone: formData.phone.trim(),
        city: formData.deliveryCity,
        type: "Location matériel médical",
        item: product.name,
        message: details,
        pagePath: pathname,
        source: `Formulaire location · ${product.category}`,
      });
      setFormStatus("success");
    } catch {
      setFormStatus("error");
    }
  };

  const whatsappText = cityWhatsAppText(
    city.name,
    `Je souhaite louer un ${product.name}.`
  );

  return (
    <>
      <Navbar />

      <main
        id="main-content"
        className="flex-1 pb-20 pt-[calc(var(--site-header-offset,4rem)+0.5rem)] md:pb-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav
            aria-label="Fil d'Ariane"
            className="mb-6 text-sm text-on-surface-variant"
          >
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link
                  href="/"
                  className="transition-colors hover:text-primary"
                >
                  Accueil
                </Link>
              </li>
              <li className="flex items-center gap-2">
                <MaterialIcon name="chevron_right" className="text-sm" />
                <Link
                  href={LOCATION_PILLAR_PATH}
                  className="transition-colors hover:text-primary"
                >
                  Location matériel médical Maroc
                </Link>
              </li>
              <li className="flex items-center gap-2">
                <MaterialIcon name="chevron_right" className="text-sm" />
                <Link
                  href={catalogPath}
                  className="transition-colors hover:text-primary"
                >
                  Location matériel médical {city.name}
                </Link>
              </li>
              <li className="flex items-center gap-2">
                <MaterialIcon name="chevron_right" className="text-sm" />
                <span className="font-semibold text-primary">
                  {productCrumbLabel}
                </span>
              </li>
            </ol>
          </nav>

          {/* Title area */}
          <section className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-3 inline-flex items-center gap-2">
                <span
                  className={classNames(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider",
                    product.categoryStyle
                  )}
                >
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-status-success/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-status-success">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-status-success" />
                  </span>
                  Selon disponibilité : {city.name}
                </span>
              </div>
              <h1 className="font-heading text-3xl font-bold leading-tight text-on-surface sm:text-4xl md:text-5xl">
                {formatLocationProductH1(product.name, citySlug)}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-on-surface-variant sm:text-lg">
                {localIntro}
                {sensitiveNote}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant sm:text-base">
                {zonesLine}
              </p>
              <p className="mt-3 text-base leading-relaxed text-on-surface-variant">
                {product.tagline}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Gallery — first on mobile, top-left on desktop */}
            <div className="order-1 lg:col-span-7 lg:row-start-1">
              <div className="group relative overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-surface-container-high">
                <div
                  className="relative aspect-[4/3] overflow-hidden sm:aspect-[16/10]"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <Image
                    src={gallery[activeImage] ?? product.image}
                    alt={product.alt}
                    fill
                    priority
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={prevImage}
                        aria-label="Image précédente"
                        className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:bg-white active:scale-95 sm:left-4 sm:h-12 sm:w-12"
                      >
                        <MaterialIcon name="arrow_back" />
                      </button>
                      <button
                        type="button"
                        onClick={nextImage}
                        aria-label="Image suivante"
                        className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:bg-white active:scale-95 sm:right-4 sm:h-12 sm:w-12"
                      >
                        <MaterialIcon name="arrow_forward" />
                      </button>
                    </>
                  )}

                  <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    {product.badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full bg-primary/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-sm"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {gallery.length > 1 && (
                <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                  {gallery.map((src, index) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={`Voir l'image ${index + 1}`}
                      aria-current={activeImage === index}
                      className={classNames(
                        "relative h-16 w-20 shrink-0 overflow-hidden rounded-xl transition-all sm:h-20 sm:w-24",
                        activeImage === index
                          ? "ring-2 ring-primary shadow-md"
                          : "ring-1 ring-surface-container-high opacity-70 hover:opacity-100"
                      )}
                    >
                      <Image
                        src={src}
                        alt=""
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick specs — second on mobile */}
            <div className="order-2 lg:col-span-7 lg:row-start-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {product.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex items-center gap-3 rounded-2xl border border-surface-container-high bg-white p-4 shadow-sm"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container/15 text-primary">
                      <MaterialIcon name="check_circle" />
                    </div>
                    <div>
                      <p className="text-xs text-on-surface-variant">
                        {spec.label}
                      </p>
                      <p className="font-heading text-sm font-bold text-on-surface sm:text-base">
                        {spec.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Booking card — third on mobile, sticky right on desktop */}
            <div className="order-3 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-4">
              <div className="lg:sticky lg:top-24">
                <div className="shimmer-border overflow-hidden rounded-3xl">
                  <div className="rounded-3xl border border-surface-container-high bg-white p-5 shadow-lg sm:p-8">
                    <div className="mb-5">
                      <p className="font-heading text-2xl font-bold leading-none text-primary sm:text-3xl">
                        {LOCATION_PRICE_LABEL}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-on-surface-variant sm:text-base">
                        Indiquez vos besoins à {city.name} : nous vérifions la
                        disponibilité auprès de fournisseurs partenaires et vous
                        orientons pour le devis de location.
                      </p>
                    </div>

                    {formStatus === "success" ? (
                      <div className="animate-fade-in py-6 text-center">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-status-success text-white">
                          <MaterialIcon name="check" className="text-2xl" />
                        </div>
                        <h3 className="font-heading mb-2 text-lg font-semibold text-primary">
                          Demande envoyée !
                        </h3>
                        <p className="mb-4 text-sm text-on-surface-variant">
                          Un conseiller vous rappelle rapidement pour préciser
                          la location à {city.name} selon disponibilité.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFormStatus("idle");
                            setFormData({
                              name: "",
                              deliveryCity: city.name,
                              quantity: "1",
                              phone: "",
                              message: "",
                            });
                          }}
                          className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
                        >
                          Nouvelle demande
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                        <div>
                          <label
                            htmlFor="name"
                            className="mb-1.5 block text-sm font-medium text-on-surface-variant"
                          >
                            Votre nom
                          </label>
                          <input
                            id="name"
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                name: e.target.value,
                              })
                            }
                            placeholder="Prénom et nom"
                            className="w-full rounded-xl border border-outline-variant px-4 py-3 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="city"
                            className="mb-1.5 block text-sm font-medium text-on-surface-variant"
                          >
                            Ville de livraison
                          </label>
                          <div className="relative">
                            <MaterialIcon
                              name="location_on"
                              className="absolute left-3 top-1/2 z-10 -translate-y-1/2 text-primary"
                            />
                            <select
                              id="city"
                              value={formData.deliveryCity}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  deliveryCity: e.target.value,
                                })
                              }
                              className="w-full appearance-none rounded-xl border-0 bg-surface-container-low py-3 pl-10 pr-10 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
                            >
                              {activeDeliveryCities.map((city) => (
                                <option key={city.slug} value={city.name}>
                                  {city.name}
                                </option>
                              ))}
                            </select>
                            <MaterialIcon
                              name="expand_more"
                              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="quantity"
                            className="mb-1.5 block text-sm font-medium text-on-surface-variant"
                          >
                            Quantité
                          </label>
                          <input
                            id="quantity"
                            type="number"
                            min={1}
                            value={formData.quantity}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                quantity: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-outline-variant px-4 py-3 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="phone"
                            className="mb-1.5 block text-sm font-medium text-on-surface-variant"
                          >
                            Votre téléphone
                          </label>
                          <input
                            id="phone"
                            type="tel"
                            required
                            value={formData.phone}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                phone: e.target.value,
                              })
                            }
                            placeholder="06 XX XX XX XX"
                            className="w-full rounded-xl border border-outline-variant px-4 py-3 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="message"
                            className="mb-1.5 block text-sm font-medium text-on-surface-variant"
                          >
                            Précisions (optionnel)
                          </label>
                          <textarea
                            id="message"
                            rows={3}
                            value={formData.message}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                message: e.target.value,
                              })
                            }
                            placeholder="Adresse, besoins spécifiques..."
                            className="w-full resize-none rounded-xl border border-outline-variant px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        </div>

                        {formStatus === "error" && (
                          <p
                            role="alert"
                            className="flex items-center gap-2 rounded-lg bg-status-error/10 px-3 py-2 text-sm font-medium text-status-error"
                          >
                            <MaterialIcon name="error" />
                            {submitError ??
                              "Veuillez renseigner votre nom et votre téléphone."}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full rounded-xl bg-primary py-3.5 text-base font-semibold text-on-primary shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] hover:bg-primary-container active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSubmitting
                            ? "Envoi en cours…"
                            : ctaLabel}
                        </button>
                      </form>
                    )}

                    <div className="mt-5 flex items-center gap-4 rounded-2xl bg-surface-container-low p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                        <MaterialIcon name="support_agent" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-primary">
                          {availabilityCtaLabel}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Coordination et orientation selon disponibilité
                        </p>
                      </div>
                    </div>

                    <TrackedWhatsAppLink
                      href={cityWhatsAppHref(city, whatsappText, "materiel")}
                      placement="product_location"
                      line="materiel"
                      label={product.name}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#25D366]/30 bg-[#25D366]/5 py-3 text-sm font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/10"
                    >
                      <WhatsAppIcon className="h-5 w-5" />
                      WhatsApp Express
                    </TrackedWhatsAppLink>
                  </div>
                </div>
              </div>
            </div>

            {/* Long-form content — fourth on mobile, below specs on desktop */}
            <div className="order-4 lg:col-span-7 lg:row-start-3">
              {/* Description */}
              <section className="mt-0 sm:mt-2">
                <h2 className="font-heading mb-4 text-xl font-semibold text-primary sm:text-2xl">
                  Description complète
                </h2>
                <div className="max-w-prose space-y-4">
                  <p className="text-base leading-relaxed text-on-surface-variant sm:text-lg">
                    {product.description}
                  </p>
                  <p className="text-base leading-relaxed text-on-surface-variant">
                    {product.extendedDescription}
                  </p>
                </div>
              </section>

              {/* Details grid */}
              <section className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:mt-12">
                <article className="rounded-3xl border border-surface-container-high bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
                  <MaterialIcon
                    name="settings_input_component"
                    className="mb-3 text-2xl text-primary"
                  />
                  <h3 className="font-heading mb-3 text-base font-bold text-on-surface sm:text-lg">
                    Caractéristiques techniques
                  </h3>
                  <ul className="space-y-3 text-sm text-on-surface-variant sm:text-base">
                    {product.specs.map((spec) => (
                      <li
                        key={spec.label}
                        className="flex justify-between gap-4 border-b border-surface-container pb-3 last:border-0 last:pb-0"
                      >
                        <span>{spec.label}</span>
                        <span className="font-bold text-on-surface">
                          {spec.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>

                <article className="rounded-3xl border border-surface-container-high bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
                  <MaterialIcon
                    name="verified_user"
                    className="mb-3 text-2xl text-primary"
                  />
                  <h3 className="font-heading mb-3 text-base font-bold text-on-surface sm:text-lg">
                    Équipements inclus
                  </h3>
                  <ul className="space-y-3 text-sm text-on-surface-variant sm:text-base">
                    {product.included.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <MaterialIcon
                          name="check_circle"
                          className="text-sm text-status-success"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              </section>

              {/* Use cases */}
              <section className="mt-10 rounded-3xl bg-primary-container/10 p-6 sm:mt-12 sm:p-8">
                <h2 className="font-heading mb-6 text-xl font-semibold text-primary sm:text-2xl">
                  Dans quels cas l&apos;utiliser ?
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  {product.useCases.map((useCase) => (
                    <div
                      key={useCase.title}
                      className="rounded-2xl bg-white p-5 text-center shadow-sm transition-transform hover:-translate-y-0.5"
                    >
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-container/15 text-primary">
                        <MaterialIcon
                          name={useCase.icon}
                          className="text-2xl sm:text-3xl"
                        />
                      </div>
                      <h3 className="font-heading mb-2 text-sm font-bold text-on-surface sm:text-base">
                        {useCase.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-on-surface-variant">
                        {useCase.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Trust signals */}
              <section className="mt-10 sm:mt-12">
                <h2 className="font-heading mb-6 text-xl font-semibold text-primary sm:text-2xl">
                  Pourquoi louer avec SOS Santé à {city.name} ?
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {trustSignals.map((item) => (
                    <div
                      key={item.title}
                      className="flex items-start gap-4 rounded-2xl border border-surface-container-high bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container/15 text-primary">
                        <MaterialIcon name={item.icon} />
                      </div>
                      <div>
                        <h3 className="font-heading text-sm font-bold text-on-surface sm:text-base">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          <section className="mt-12 sm:mt-14">
            <h2 className="font-heading mb-4 text-xl font-semibold text-primary sm:text-2xl">
              Continuer votre recherche
            </h2>
            <ul className="flex flex-col gap-2 text-sm text-on-surface-variant sm:text-base">
              <li>
                <Link
                  href={LOCATION_PILLAR_PATH}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Location matériel médical Maroc
                </Link>
              </li>
              <li>
                <Link
                  href={catalogPath}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Location matériel médical {city.name}
                </Link>
              </li>
            </ul>
          </section>

          <ProductLocalDetails product={product} citySlug={citySlug} rental />

          <section id="faq" className="mt-12 sm:mt-14">
            <h2 className="font-heading mb-6 text-xl font-semibold text-primary sm:text-2xl">
              Questions fréquentes - location {city.name}
            </h2>
            <div className="space-y-3">
              {faqs.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <article
                    key={faq.question}
                    className="overflow-hidden rounded-2xl border border-outline-variant/30 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFaqIndex(isOpen ? null : index)
                      }
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="font-heading text-sm font-semibold text-on-surface sm:text-base">
                        {faq.question}
                      </span>
                      <MaterialIcon
                        name={isOpen ? "expand_less" : "expand_more"}
                        className="shrink-0 text-primary"
                      />
                    </button>
                    {isOpen ? (
                      <p className="border-t border-outline-variant/20 px-5 py-4 text-sm leading-relaxed text-on-surface-variant sm:text-base">
                        {faq.answer}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>

          {related.length > 0 && (
            <section className="mt-14 border-t border-outline-variant/40 pt-12">
              <h2 className="font-heading mb-6 text-xl font-semibold text-primary sm:text-2xl">
                Autres matériels en location
              </h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <Link
                    key={item.slug}
                    href={locationRentalProductPath(item.slug, citySlug)}
                    className="group overflow-hidden rounded-2xl border border-outline-variant/40 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3]">
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        sizes="(min-width: 1024px) 33vw, 50vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="font-heading text-lg font-semibold text-primary">
                        {item.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-on-surface-variant">
                        {item.tagline}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="mt-8 text-center">
                <Link
                  href={catalogPath}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-secondary px-6 py-3 text-sm font-semibold text-secondary transition-all hover:bg-secondary/10"
                >
                  Voir le catalogue location
                  <MaterialIcon name="arrow_forward" className="text-lg" />
                </Link>
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
