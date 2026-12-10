import Image from "next/image";
import Link from "next/link";
import { activeBlogCategories } from "@/lib/blog-categories";
import { loadBlogCatalog } from "@/lib/blog-catalog";
import { blogClusterSupportLinks } from "@/lib/blog-seo-links";
import { DEFAULT_CITY_SLUG } from "@/lib/cities";
import { PHONE_DISPLAY, PHONE_NUMBER, products, whatsAppHref } from "@/lib/products";
import { venteProductPath } from "@/lib/routes";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";

const CATEGORY_PRODUCT_MATCH: Record<string, string[]> = {
  respiratoire: ["Respiratoire"],
  mobilite: ["Mobilier Médical"],
  confort: ["Confort", "Mobilier Médical"],
  guide: ["Respiratoire", "Confort", "Mobilier Médical"],
  location: ["Respiratoire", "Confort", "Mobilier Médical"],
  soins: ["Respiratoire", "Confort"],
  "famille-aidants": ["Confort", "Mobilier Médical"],
};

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

export async function BlogSidebar({
  categorySlug,
  articleTitle,
}: {
  categorySlug?: string;
  articleTitle?: string;
}) {
  const categories = activeBlogCategories(await loadBlogCatalog());
  const matchCats = CATEGORY_PRODUCT_MATCH[categorySlug ?? "guide"] ?? [
    "Respiratoire",
    "Confort",
  ];
  const offers = products
    .filter((product) => matchCats.includes(product.category))
    .slice(0, 3);
  const clusterLinks = blogClusterSupportLinks(categorySlug ?? "guide");

  const waMessage = articleTitle
    ? `Bonjour SOS Santé, j'ai lu l'article "${articleTitle}" et je souhaite un devis.`
    : "Bonjour SOS Santé, je souhaite un devis pour du matériel médical.";

  return (
    <aside className="space-y-6 lg:sticky lg:top-[calc(var(--site-header-offset,4rem)+1rem)] lg:self-start">
      <div className="rounded-2xl border border-surface-container-high bg-white p-5 shadow-sm">
        <h2 className="font-heading mb-2 text-lg font-semibold text-primary">
          Nos offres
        </h2>
        <p className="font-body mb-4 text-sm text-on-surface-variant">
          Location et livraison de matériel médical à Agadir, Casablanca et
          Rabat.
        </p>
        <ul className="space-y-3">
          {offers.map((product) => (
            <li key={product.slug}>
              <Link
                href={venteProductPath(product.slug, DEFAULT_CITY_SLUG)}
                className="group flex gap-3 rounded-xl border border-transparent p-1.5 transition-colors hover:border-primary/15 hover:bg-primary/5"
              >
                <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-container-low">
                  <Image
                    src={product.image}
                    alt={product.alt}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </span>
                <span className="min-w-0">
                  <span className="font-heading block text-sm font-semibold text-primary group-hover:text-primary-container">
                    {product.name}
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    {product.category}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={clusterLinks.pillar.href}
          className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary"
        >
          Voir le guide associé
          <MaterialIcon name="arrow_forward" className="text-base" />
        </Link>
      </div>

      <div className="rounded-2xl bg-primary p-5 text-on-primary">
        <h2 className="font-heading mb-2 text-lg font-semibold">
          Besoin d&apos;aide ?
        </h2>
        <p className="font-body mb-4 text-sm text-white/90">
          Un conseiller SOS Santé vérifie votre demande et vous recontacte.
        </p>
        <div className="flex flex-col gap-2">
          <TrackedWhatsAppLink
            href={whatsAppHref(waMessage, "general")}
            placement="blog_sidebar"
            line="general"
            label={articleTitle ?? "Sidebar blog"}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-primary"
          >
            <WhatsAppIcon className="h-4 w-4" />
            WhatsApp
          </TrackedWhatsAppLink>
          <a
            href={`tel:${PHONE_NUMBER}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/40 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              call
            </span>
            {PHONE_DISPLAY}
          </a>
        </div>
      </div>

      <details className="group rounded-2xl border border-surface-container-high bg-white p-5 shadow-sm">
        <summary className="font-heading flex cursor-pointer list-none items-center justify-between text-lg font-semibold text-primary">
          Catégories
          <span
            className="material-symbols-outlined text-xl transition-transform group-open:rotate-180"
            aria-hidden="true"
          >
            expand_more
          </span>
        </summary>
        <ul className="mt-3 space-y-1.5">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                href={`/blog/${category.slug}`}
                className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                  category.slug === categorySlug
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
                }`}
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </details>

      <details className="group rounded-2xl border border-surface-container-high bg-white p-5 shadow-sm">
        <summary className="font-heading flex cursor-pointer list-none items-center justify-between text-lg font-semibold text-primary">
          Guides & pages utiles
          <span
            className="material-symbols-outlined text-xl transition-transform group-open:rotate-180"
            aria-hidden="true"
          >
            expand_more
          </span>
        </summary>
        <p className="font-body mt-3 mb-4 text-sm text-on-surface-variant">
          Continuez vers nos guides nationaux et les pages disponibles dans
          votre ville.
        </p>
        <ul className="space-y-2">
          <li>
            <Link
              href={clusterLinks.pillar.href}
              className="font-heading text-sm font-semibold text-primary hover:underline"
            >
              {clusterLinks.pillar.label}
            </Link>
          </li>
          {clusterLinks.relatedPillars.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="font-heading text-sm font-semibold text-primary hover:underline"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="font-heading mt-4 mb-2 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
          Par ville
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {clusterLinks.cityMoney.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="font-heading inline-flex rounded-md bg-primary px-2 py-1 text-[10px] font-semibold text-white hover:bg-primary/90 sm:text-[11px]"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
