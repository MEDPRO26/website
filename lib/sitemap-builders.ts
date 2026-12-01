import { SITE_URL_DEFAULT } from "@/lib/brand";
import { publicContentModifiedAt } from "@/lib/public-content-dates";
import { getLocationRentalProducts } from "@/lib/location-rental-products";
import { activeCities } from "@/lib/cities";
import { getAllCareServicePageParams } from "@/lib/care-services";
import { blogPosts } from "@/lib/blog";
import { BLOG_CATEGORIES, resolveCategorySlug } from "@/lib/blog-categories";
import { staticToDisplay } from "@/lib/blog-display";
import { isConsolidatedBlogSlug } from "@/lib/blog-content-updates";
import { legalPages } from "@/lib/legal-routes";
import { getAllProductLandingSlugs } from "@/lib/product-landing-pages";
import { getActiveVenteCitySlugs, getAllCityProductParams } from "@/lib/products";
import { venteCategoryParams } from "@/lib/catalog-categories";
import {
  LIVRAISON_PILLAR_PATH,
  LOCATION_PILLAR_PATH,
} from "@/lib/pillar-pages";
import { NATIONAL_PILLAR_PATHS } from "@/lib/national-pillars";
import {
  hubCityPath,
  locationCityPath,
  locationRentalProductPath,
  nationalProductPath,
  venteCategoryPath,
  venteCityPath,
  venteProductPath,
} from "@/lib/routes";

export type SitemapId = "pages" | "catalog" | "products" | "blog";

export type SitemapEntry = {
  path: string;
  priority: number;
  lastModified?: string;
};

export const SITEMAP_SECTIONS: { id: SitemapId; path: string }[] = [
  { id: "pages", path: "/sitemap/pages.xml" },
  { id: "catalog", path: "/sitemap/catalog.xml" },
  { id: "products", path: "/sitemap/products.xml" },
  { id: "blog", path: "/sitemap/blog.xml" },
];

export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? SITE_URL_DEFAULT).replace(
    /\/$/,
    ""
  );
}

function pagesEntries(): SitemapEntry[] {
  return [
    { path: "/", priority: 1 },
    { path: "/a-propos", priority: 0.9 },
    { path: LOCATION_PILLAR_PATH, priority: 0.95 },
    { path: LIVRAISON_PILLAR_PATH, priority: 0.95 },
    ...NATIONAL_PILLAR_PATHS.filter(
      (path) =>
        path !== LOCATION_PILLAR_PATH && path !== LIVRAISON_PILLAR_PATH
    ).map((path) => ({ path, priority: 0.95 })),
    { path: "/services", priority: 0.9 },
    { path: "/contact", priority: 0.9 },
    { path: "/blog", priority: 0.9 },
    ...legalPages.map((page) => ({ path: page.href, priority: 0.3 })),
    ...activeCities.map((city) => ({
      path: hubCityPath(city.slug),
      priority: 0.95,
    })),
    ...getAllProductLandingSlugs().map((slug) => ({
      path: nationalProductPath(slug),
      priority: 0.95,
    })),
  ];
}

function catalogEntries(): SitemapEntry[] {
  const citySlugs = getActiveVenteCitySlugs();

  return [
    ...getAllCareServicePageParams().map(({ slug }) => ({
      path: `/services/${slug}`,
      priority: 0.85,
    })),
    ...citySlugs.flatMap((citySlug) => [
      { path: venteCityPath(citySlug), priority: 0.95 },
      { path: locationCityPath(citySlug), priority: 0.95 },
      ...venteCategoryParams.map((category) => ({
        path: venteCategoryPath(category, citySlug),
        priority: 0.9,
      })),
    ]),
  ];
}

function productsEntries(): SitemapEntry[] {
  return [...getAllCityProductParams().map(({ city, slug }) => ({
    path: venteProductPath(slug, city),
    priority: 0.85,
  })), ...activeCities.flatMap(city => getLocationRentalProducts().map(product => ({
    path: locationRentalProductPath(product.slug, city.slug), priority: 0.85,
  })))];
}

type BlogSitemapItem = {
  slug: string;
  categorySlug: string;
  publishedAt: string;
  modifiedAt: string;
};

function blogEntries(extra: BlogSitemapItem[] = []): SitemapEntry[] {
  const bySlug = new Map<string, BlogSitemapItem>();
  for (const post of blogPosts) {
    const display = staticToDisplay(post);
    bySlug.set(display.slug, display);
  }
  for (const item of extra) {
    if (item.slug && !isConsolidatedBlogSlug(item.slug)) {
      bySlug.set(item.slug, { ...item, categorySlug: resolveCategorySlug(item.categorySlug) });
    }
  }

  const posts = [...bySlug.values()].filter((post) => !isConsolidatedBlogSlug(post.slug));
  const latestDate = (items: BlogSitemapItem[]) => items
    .map((item) => item.modifiedAt || item.publishedAt)
    .filter(Boolean).sort().at(-1);

  const categoryPages = BLOG_CATEGORIES.filter((category) => posts.some((post) => post.categorySlug === category.slug)).map((category) => ({
    path: `/blog/${category.slug}`,
    priority: 0.75,
    lastModified: latestDate(posts.filter((post) => post.categorySlug === category.slug)),
  }));

  const articlePages = posts.map((post) => ({
    path: `/blog/${post.categorySlug}/${post.slug}`,
    priority: 0.8,
    lastModified: post.modifiedAt || post.publishedAt,
  }));

  return [...categoryPages, ...articlePages];
}

const SITEMAP_BUILDERS: Record<SitemapId, () => SitemapEntry[]> = {
  pages: pagesEntries,
  catalog: catalogEntries,
  products: productsEntries,
  blog: () => blogEntries(),
};

export function getSitemapEntries(id: SitemapId): SitemapEntry[] {
  return SITEMAP_BUILDERS[id]().map(entry => ({ ...entry, lastModified: entry.lastModified ?? publicContentModifiedAt(entry.path) }));
}

/** Blog sitemap with static + Convex published posts. */
export function getBlogSitemapEntries(extra: BlogSitemapItem[]): SitemapEntry[] {
  return blogEntries(extra);
}
