import { cache } from "react";
import { unstable_cache } from "next/cache";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { blogPosts } from "@/lib/blog";
import { convexToDisplay, mergeBlogLists } from "@/lib/blog-display";
import backup from "@/lib/blog-published-backup.json";
import { createLastGoodLoader } from "@/lib/last-good-loader";
import { BLOG_CACHE_SECONDS, BLOG_CACHE_TAG } from "@/lib/blog-cache-config";

type PublicArticle = Parameters<typeof convexToDisplay>[0];
const readCachedArticles = unstable_cache(
  async () => (await fetchQuery(api.blogArticles.listPublished, {})).map((row): PublicArticle => ({
    _id: row._id, slug: row.slug, title: row.title, excerpt: row.excerpt,
    metaTitle: row.metaTitle, metaDescription: row.metaDescription, metaKeywords: row.metaKeywords,
    categories: row.categories, author: row.author, publishedAt: row.publishedAt,
    updatedAt: row.updatedAt, createdAt: row.createdAt, readTime: row.readTime,
    featuredImageUrl: row.featuredImageUrl, featuredImageAlt: row.featuredImageAlt,
    html: row.html, faqs: row.faqs,
  })),
  ["sossante-published-blog-v1", process.env.NEXT_PUBLIC_CONVEX_URL ?? "unconfigured"],
  { revalidate: BLOG_CACHE_SECONDS, tags: [BLOG_CACHE_TAG] },
);

// Failures never replace a successful Next cache entry with an incomplete list.
// The committed, public-only copy also covers a cold start during an outage.
const readArticles = createLastGoodLoader<PublicArticle[]>(readCachedArticles, backup);
export const loadBlogCatalog = cache(async () => {
  const useReviewCopy = process.env.BLOG_CATALOG_SOURCE === "snapshot" && process.env.VERCEL_ENV !== "production" && process.env.NEXT_PUBLIC_ALLOW_INDEXING !== "true";
  const rows = useReviewCopy ? backup : await readArticles();
  return mergeBlogLists(blogPosts, rows.map(convexToDisplay));
});
export const loadBlogPost = cache(async (slug: string) => (await loadBlogCatalog()).find((post) => post.slug === slug) ?? null);
