import savedSnapshots from "./blog-publication-snapshots.json" with { type: "json" };

const BLOG_PUBLICATION_SNAPSHOTS: Record<string, { fingerprint: string; modifiedAt: string }> = savedSnapshots;

/** A change detector for public content, not an authentication or security hash. */
export function publicBlogFingerprint(post: Record<string, unknown>) {
  const { title, excerpt, metaTitle, metaDescription, author, image, alt, html, sections, faqs, sources, keywords } = post;
  const text = JSON.stringify({ title, excerpt, metaTitle, metaDescription, author, image, alt, html, sections, faqs, sources, keywords });
  let hash = BigInt("0xcbf29ce484222325");
  const prime = BigInt("0x100000001b3");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = BigInt.asUintN(64, hash * prime);
  }
  return hash.toString(16).padStart(16, "0");
}

export function blogContentModifiedAt(
  post: { slug: string; modifiedAt: string } & Record<string, unknown>,
  snapshots = BLOG_PUBLICATION_SNAPSHOTS,
) {
  const snapshot = snapshots[post.slug];
  return snapshot?.fingerprint === publicBlogFingerprint(post) ? snapshot.modifiedAt : post.modifiedAt;
}
