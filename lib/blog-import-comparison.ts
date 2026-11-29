const CONTENT_FIELDS = [
  "title", "slug", "language", "excerpt", "markdown", "html", "metaTitle",
  "metaDescription", "metaKeywords", "featuredImageUrl", "featuredImageR2Key",
  "featuredImageAlt", "categories", "faqs", "author", "readTime",
] as const;

export function unchangedPublishedBlogImport(
  existing: Record<string, unknown> | null,
  candidate: Record<string, unknown>,
) {
  if (!existing || existing.status !== "published" || candidate.publish !== true) return false;
  return CONTENT_FIELDS.every((key) => {
    const normalize = (value: unknown) => typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : value;
    return JSON.stringify(normalize(existing[key]) ?? "") === JSON.stringify(normalize(candidate[key]) ?? "");
  });
}
