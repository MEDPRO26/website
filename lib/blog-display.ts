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
import {
  BLOG_COPY_UPDATED_AT,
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
  return {
    source: "static",
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
    category: categoryLabel(categorySlug),
    categorySlug,
    categories: [categorySlug],
    author: BLOG_EDITORIAL_TEAM,
    publishedAt: post.publishedAt,
    modifiedAt: post.modifiedAt,
    readTime: post.readTime,
    image: post.image,
    alt: post.alt,
    sections: post.sections,
    faqs: post.faqs ?? [],
    sources: post.sources,
    relatedProducts: post.relatedProducts,
  };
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
  return {
    source: "convex",
    id: article._id,
    slug: article.slug,
    title,
    excerpt: description ?? article.excerpt,
    metaTitle: copy ? `${title} | SOS Santé` : article.metaTitle || article.title,
    metaDescription: description ?? (article.metaDescription || article.excerpt),
    category: categoryLabel(categorySlug),
    categorySlug,
    categories: article.categories.map(resolveCategorySlug),
    author: BLOG_EDITORIAL_TEAM,
    publishedAt: toDateString(article.publishedAt ?? article.createdAt),
    modifiedAt: changed && originalModifiedAt < BLOG_COPY_UPDATED_AT
      ? BLOG_COPY_UPDATED_AT
      : originalModifiedAt,
    readTime: lowOxygen ? "4 min" : article.readTime,
    image: article.featuredImageUrl || "/sos-sante-hero.webp",
    alt: article.featuredImageAlt || title,
    html: lowOxygen ? LOW_OXYGEN_HTML : cleanedHtml,
    faqs: lowOxygen ? LOW_OXYGEN_FAQS : article.faqs,
    sources: lowOxygen ? LOW_OXYGEN_SOURCES
      : article.slug === "fauteuil-roulant-agadir-domicile" ? WHEELCHAIR_SOURCES : undefined,
    keywords: article.metaKeywords
      ? article.metaKeywords.split(",").map((k) => k.trim()).filter(Boolean)
      : undefined,
  };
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
