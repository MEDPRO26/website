import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { BLOG_CACHE_TAG } from "@/lib/blog-cache-config";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { resolveCategorySlug, blogPostPath } from "@/lib/blog-categories";
import { PUBLIC_SITE_ORIGIN } from "@/lib/hosts";
import { consolidatedBlogPath } from "@/lib/blog-content-updates";
import { blogImageAlt, rewriteBlogImageAlts, rewriteBlogMarkdownImageAlts } from "@/lib/blog-media";
import { polishBlogHeadings, polishBlogWording, replaceBlogIntroduction, deduplicateBlogLinks } from "@/lib/blog-reader-copy";
import { addBlogReadingLinks } from "@/lib/blog-reading";
import { unchangedPublishedBlogImport } from "@/lib/blog-import-comparison";
import {
  cleanBlogArticleHtml,
  cleanBlogArticleMarkdown,
  hasUnpublishableBlogCopy,
} from "@/lib/blog-editorial";
import {
  normalizeBlogHtmlLinks,
  normalizeBlogMarkdownLinks,
} from "@/lib/blog-link-redirects";
import {
  estimateReadTime,
  extractFaqsFromHtml,
  markdownToHtml,
  normalizeSlug,
  stripFaqSectionFromHtml,
  stripKnownFaqsFromHtml,
} from "@/lib/markdown";

export const runtime = "nodejs";

type ImportBody = {
  secret?: string;
  title?: string;
  slug?: string;
  language?: string;
  excerpt?: string;
  markdown?: string;
  publish?: boolean;
  updateIfExists?: boolean;
  meta?: {
    title?: string;
    description?: string;
    keywords?: string;
  };
  featuredImageR2Key?: string;
  featuredImageUrl?: string;
  featuredImageAlt?: string;
  useExistingR2Image?: boolean;
  categories?: string[];
  faqs?: Array<{ question?: string; answer?: string }>;
};

function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch {
    return jsonError(400, "Invalid JSON body");
  }

  const secret = body.secret?.trim() ?? "";
  const expected = process.env.ARTICLES_IMPORT_SECRET?.trim();
  if (!expected || secret !== expected) {
    return jsonError(401, "Unauthorized");
  }

  const title = body.title?.trim() ?? "";
  const slugRaw = body.slug?.trim() || title;
  const slug = normalizeSlug(slugRaw);
  const destination = consolidatedBlogPath(slug);
  if (destination) return jsonError(409, `Ce guide a été regroupé dans ${destination}. Mettez à jour le guide conservé.`);
  const markdown = cleanBlogArticleMarkdown(
    rewriteBlogMarkdownImageAlts(normalizeBlogMarkdownLinks(body.markdown?.trim() ?? "")),
    slug
  );

  if (!title || !slug || !markdown) {
    return jsonError(400, "title, slug and markdown are required");
  }

  const cleanHtml = cleanBlogArticleHtml(
    normalizeBlogHtmlLinks(markdownToHtml(markdown, title)),
    slug
  );
  const rawHtml = deduplicateBlogLinks(addBlogReadingLinks(rewriteBlogImageAlts(
    replaceBlogIntroduction(polishBlogHeadings(polishBlogWording(cleanHtml), title), slug)
  ), slug));
  const featuredImageAlt = blogImageAlt(body.featuredImageUrl ?? "", body.featuredImageAlt ?? "");
  const readerFields = [
    title, markdown, rawHtml, body.excerpt ?? "", body.meta?.title ?? "",
    body.meta?.description ?? "", featuredImageAlt,
    ...(body.faqs ?? []).flatMap((faq) => [faq.question ?? "", faq.answer ?? ""]),
  ];
  if (readerFields.some(hasUnpublishableBlogCopy)) {
    return jsonError(
      422,
      "Le contenu contient des notes de rédaction ou des mentions qui ne doivent pas apparaître dans une page publique. Relisez le texte avant de le publier."
    );
  }
  const faqsFromBody = extractFaqsFromHtml(rawHtml);
  const faqs = (body.faqs ?? [])
    .map((faq) => ({
      question: faq.question?.trim() ?? "",
      answer: faq.answer?.trim() ?? "",
    }))
    .filter((faq) => faq.question && faq.answer);
  const resolvedFaqs = faqs.length > 0 ? faqs : faqsFromBody;
  const html = stripKnownFaqsFromHtml(
    stripFaqSectionFromHtml(rawHtml),
    resolvedFaqs
  );

  try {
    const payload = {
      secret,
      title,
      slug,
      language: body.language ?? "fr",
      excerpt: body.excerpt?.trim() ?? "",
      markdown,
      html,
      publish: body.publish === true,
      updateIfExists: body.updateIfExists !== false,
      metaTitle: body.meta?.title,
      metaDescription: body.meta?.description,
      metaKeywords: body.meta?.keywords,
      featuredImageUrl: body.featuredImageUrl,
      featuredImageR2Key: body.featuredImageR2Key,
      featuredImageAlt,
      categories: (body.categories ?? []).map(resolveCategorySlug),
      faqs: resolvedFaqs,
      readTime: estimateReadTime(markdown),
      author: "SOS Santé",
    };
    const existing = body.publish === true
      ? await fetchQuery(api.blogArticles.getPublishedBySlug, { slug }) : null;
    const result = unchangedPublishedBlogImport(existing, payload) && existing
      ? { ok: true as const, id: existing._id, slug, language: existing.language, status: existing.status, created: false }
      : await fetchMutation(api.blogArticles.importFromNexus, payload);

    if (!result.ok) {
      if (result.error === "unauthorized") {
        return jsonError(401, "Unauthorized");
      }
      return jsonError(400, result.error);
    }

    revalidateTag(BLOG_CACHE_TAG, { expire: 0 });

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ?? PUBLIC_SITE_ORIGIN
    ).replace(/\/$/, "");
    const categorySlug = resolveCategorySlug(body.categories?.[0]);

    return NextResponse.json({
      success: true,
      id: result.id,
      slug: result.slug,
      language: result.language,
      status: result.status,
      url: `${siteUrl}${blogPostPath(categorySlug, result.slug)}`,
      created: result.created,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Import failed";
    return jsonError(400, message);
  }
}
