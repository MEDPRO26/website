import type { BlogPost } from "@/lib/blog";
import {
  categoryLabel,
  resolveCategorySlug,
  blogPostPath,
  blogCategoryPath,
} from "@/lib/blog-categories";
import { PUBLIC_SITE_ORIGIN } from "@/lib/hosts";
import { normalizeBlogHtmlLinks } from "@/lib/blog-link-redirects";
import { cleanBlogArticleHtml } from "@/lib/blog-editorial";
import { blogImageAlt, rewriteBlogImageAlts } from "@/lib/blog-media";
import { MERGED_BLOG_GUIDES } from "@/lib/blog-merged-guides";
import { BLOG_POLISH_DATE, BLOG_SEARCH_TITLES, polishBlogWording, polishBlogHeadings, replaceBlogIntroduction, deduplicateBlogLinks } from "@/lib/blog-reader-copy";
import { addBlogReadingLinks, readingSlugs, BLOG_READING_LINKS } from "@/lib/blog-reading";
import { blogContentModifiedAt } from "@/lib/blog-publication";
import {
  BLOG_COPY_UPDATES,
  BLOG_EDITORIAL_TEAM,
  isConsolidatedBlogSlug,
  LOW_OXYGEN_FAQS,
  LOW_OXYGEN_HTML,
  LOW_OXYGEN_SOURCES,
  WHEELCHAIR_SOURCES,
} from "@/lib/blog-content-updates";

export type DisplayBlogPost = {
  source: "static" | "convex";
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  categorySlug: string;
  categories: string[];
  author: string;
  publishedAt: string;
  modifiedAt: string;
  readTime: string;
  image: string;
  alt: string;
  html?: string;
  sections?: BlogPost["sections"];
  faqs: { question: string; answer: string }[];
  sources?: BlogPost["sources"];
  relatedProducts?: string[];
  keywords?: string[];
};

function toDateString(value: number | string | undefined) {
  if (typeof value === "number") {
    return new Date(value).toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value) return value.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

export function staticToDisplay(post: BlogPost): DisplayBlogPost {
  const categorySlug = resolveCategorySlug(post.category);
  const display: DisplayBlogPost = {
    source: "static",
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    metaTitle: BLOG_SEARCH_TITLES[post.slug] ? `${BLOG_SEARCH_TITLES[post.slug]} | SOS Santé` : post.metaTitle,
    metaDescription: post.metaDescription,
    category: categoryLabel(categorySlug),
    categorySlug,
    categories: [categorySlug],
    author: BLOG_EDITORIAL_TEAM,
    publishedAt: post.publishedAt,
    modifiedAt: BLOG_SEARCH_TITLES[post.slug] ? BLOG_POLISH_DATE : post.modifiedAt,
    readTime: post.readTime,
    image: post.image,
    alt: post.alt,
    sections: [
      ...post.sections,
      { type: "links", items: readingSlugs(post.slug).slice(0, 3).map((slug) => BLOG_READING_LINKS[slug]).filter(Boolean) },
    ],
    faqs: post.faqs ?? [],
    sources: post.sources,
    relatedProducts: post.relatedProducts,
  };
  return { ...display, modifiedAt: blogContentModifiedAt(display) };
}

export function convexToDisplay(article: {
  _id: string;
  slug: string;
  title: string;
  excerpt: string;
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
  categories: string[];
  author: string;
  publishedAt?: number;
  updatedAt: number;
  createdAt: number;
  readTime: string;
  featuredImageUrl?: string;
  featuredImageAlt?: string;
  html: string;
  faqs: { question: string; answer: string }[];
}): DisplayBlogPost {
  const categorySlug = resolveCategorySlug(article.categories[0]);
  const copy = BLOG_COPY_UPDATES[article.slug];
  const lowOxygen = article.slug === "augmenter-taux-oxygene-sang-maison";
  const cleanedHtml = cleanBlogArticleHtml(normalizeBlogHtmlLinks(article.html), article.slug);
  const changed = Boolean(copy) || cleanedHtml !== article.html;
  const originalModifiedAt = toDateString(article.updatedAt);
  const title = copy?.title ?? article.title;
  const description = copy?.description;
  const merged = MERGED_BLOG_GUIDES[article.slug];
  const baseHtml = merged?.html ?? (lowOxygen ? LOW_OXYGEN_HTML : cleanedHtml);
  const readerHtml = deduplicateBlogLinks(addBlogReadingLinks(
    rewriteBlogImageAlts(replaceBlogIntroduction(polishBlogHeadings(polishBlogWording(baseHtml), title), article.slug)), article.slug
  ));
  const image = lowOxygen ? "/products/oxymetre-doigt.webp" : article.featuredImageUrl || "/sos-sante-hero.webp";
  const sources = lowOxygen ? LOW_OXYGEN_SOURCES
    : /fauteuil|deambulateur|transfert/.test(article.slug) ? [...WHEELCHAIR_SOURCES, {
      label: "NHS : aides à la marche, fauteuils roulants et choix du matériel",
      href: "https://www.nhs.uk/social-care-and-support/care-services-equipment-and-care-homes/walking-aids-wheelchairs-and-mobility-scooters/",
    }]
    : /matelas|lit-medicalise/.test(article.slug) ? [{
      label: "NHS : prévention et prise en charge des escarres",
      href: "https://www.nhs.uk/conditions/pressure-sores/",
    }, {
      label: "MHRA : évaluation et utilisation sûre des barrières de lit",
      href: "https://www.gov.uk/guidance/bed-rails-management-and-safe-use",
    }]
    : /concentrateur/.test(article.slug) ? LOW_OXYGEN_SOURCES : undefined;
  const display: DisplayBlogPost = {
    source: "convex",
    id: article._id,
    slug: article.slug,
    title,
    excerpt: description ?? article.excerpt,
    metaTitle: BLOG_SEARCH_TITLES[article.slug] ? `${BLOG_SEARCH_TITLES[article.slug]} | SOS Santé` : copy ? `${title} | SOS Santé` : article.metaTitle || article.title,
    metaDescription: description ?? (article.metaDescription || article.excerpt),
    category: categoryLabel(categorySlug),
    categorySlug,
    categories: article.categories.map(resolveCategorySlug),
    author: BLOG_EDITORIAL_TEAM,
    publishedAt: toDateString(article.publishedAt ?? article.createdAt),
    modifiedAt: (changed || readerHtml !== cleanedHtml) && originalModifiedAt < BLOG_POLISH_DATE
      ? BLOG_POLISH_DATE
      : originalModifiedAt,
    readTime: `${Math.max(1, Math.ceil(readerHtml.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length / 220))} min`,
    image,
    alt: lowOxygen ? "Oxymètre de pouls destiné à la mesure au doigt" : blogImageAlt(image, article.featuredImageAlt || title),
    html: readerHtml,
    faqs: merged?.faqs ?? (lowOxygen ? LOW_OXYGEN_FAQS : article.faqs.map((faq) => ({
      question: polishBlogWording(`>${faq.question}<`).slice(1, -1),
      answer: polishBlogWording(`>${faq.answer}<`).slice(1, -1),
    }))),
    sources,
    keywords: lowOxygen ? ["saturation en oxygène", "oxymètre de pouls", "oxygénothérapie prescrite"] : copy ? [title, categoryLabel(categorySlug)] : article.metaKeywords
      ? article.metaKeywords.split(",").map((k) => k.trim()).filter(Boolean)
      : undefined,
  };
  return { ...display, modifiedAt: blogContentModifiedAt(display) };
}

export function postHref(post: Pick<DisplayBlogPost, "categorySlug" | "slug">) {
  return blogPostPath(post.categorySlug, post.slug);
}

export function postCategoryHref(
  post: Pick<DisplayBlogPost, "categorySlug">
) {
  return blogCategoryPath(post.categorySlug);
}

export function resolveImageSrc(src: string) {
  if (src.startsWith("http://") || src.startsWith("https://")) return src;
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ?? PUBLIC_SITE_ORIGIN
  ).replace(/\/$/, "");
  return `${base}${src.startsWith("/") ? src : `/${src}`}`;
}

export function isRemoteImage(src: string) {
  return src.startsWith("http://") || src.startsWith("https://");
}

export function mergeBlogLists(
  staticPosts: BlogPost[],
  convexPosts: DisplayBlogPost[]
): DisplayBlogPost[] {
  const bySlug = new Map<string, DisplayBlogPost>();
  for (const post of staticPosts) {
    bySlug.set(post.slug, staticToDisplay(post));
  }
  // Imported Convex posts win on slug collision.
  for (const post of convexPosts) {
    bySlug.set(post.slug, post);
  }
  return [...bySlug.values()].filter((post) => !isConsolidatedBlogSlug(post.slug)).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}

export function filterPostsByCategory(
  posts: DisplayBlogPost[],
  categorySlug: string
) {
  const slug = resolveCategorySlug(categorySlug);
  return posts.filter((post) => post.categorySlug === slug);
}
