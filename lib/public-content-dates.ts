/** Actual content edits in this development batch, never the build date.
 * Keep these dates until the corresponding content changes again.
 */
const SEO_CONTENT_EDIT_DATE = "2026-11-30";
const editedPages = new Set([
  "/",
  "/services",
  "/contact",
  "/a-propos",
  "/agadir",
  "/casablanca",
  "/rabat",
  "/marrakech",
  "/tanger",
]);

export function publicContentModifiedAt(path: string): string | undefined {
  if (path === "/") return "2026-12-01";
  if (editedPages.has(path)) return SEO_CONTENT_EDIT_DATE;
  if (
    /^\/services\/(?:medecin-a-domicile|soins-infirmiers-a-domicile|kinesitherapie-a-domicile|aide-soignant-a-domicile|ambulance-maroc)-(?:agadir|casablanca|rabat|marrakech|tanger)$/.test(
      path,
    )
  )
    return SEO_CONTENT_EDIT_DATE;
  if (
    /^\/(?:vente-de|location)-materiel-medical-(?:agadir|casablanca|rabat|marrakech|tanger)\/produits\/[^/]+$/.test(
      path,
    )
  )
    return SEO_CONTENT_EDIT_DATE;
  return undefined;
}
