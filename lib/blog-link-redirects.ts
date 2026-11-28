import { PUBLIC_SITE_ORIGIN } from "./hosts";
import { CONSOLIDATED_BLOG_SLUGS, OXYGEN_AGADIR_GUIDE_PATH } from "./blog-content-updates";

/** Obsolete URLs found in published blog content and their verified destinations. */
export const BLOG_LINK_REDIRECTS = [
  ...CONSOLIDATED_BLOG_SLUGS.flatMap((slug) => [
    { source: `/blog/respiratoire/${slug}`, destination: OXYGEN_AGADIR_GUIDE_PATH },
    { source: `/blog/${slug}`, destination: OXYGEN_AGADIR_GUIDE_PATH },
  ]),
  {
    source: "/aide-soignant-a-domicile-casablanca",
    destination: "/services/aide-soignant-a-domicile-casablanca",
  },
  {
    source: "/garde-malade-a-domicile",
    destination: "/aide-a-domicile",
  },
  {
    source: "/materiel-medical-casablanca",
    destination: "/casablanca",
  },
  {
    source: "/location-fauteuil-roulant-casablanca",
    destination:
      "/location-materiel-medical-casablanca/produits/fauteuil-roulant-location-casablanca",
  },
  {
    source: "/fauteuil-roulant-a-domicile",
    destination: "/blog/guide/fauteuil-roulant-adapte",
  },
] as const;

const destinations = new Map<string, string>(
  BLOG_LINK_REDIRECTS.map(({ source, destination }) => [source, destination])
);

export function normalizeBlogLink(href: string): string {
  // Leave relative fragments, email, telephone, and external links untouched.
  if (!href.startsWith("/") && !/^https?:\/\//i.test(href)) return href;

  try {
    const url = new URL(href, PUBLIC_SITE_ORIGIN);
    if (url.hostname !== "www.sossante.ma" && url.hostname !== "sossante.ma") {
      return href;
    }
    const destination = destinations.get(url.pathname.replace(/\/$/, ""));
    return destination ? `${destination}${url.search}${url.hash}` : href;
  } catch {
    return href;
  }
}

/** Correct existing imported HTML without changing article text or other attributes. */
export function normalizeBlogHtmlLinks(html: string): string {
  return html.replace(
    /(<a\b[^>]*?\shref\s*=\s*)(["'])([^"']*)\2/gi,
    (_match, prefix: string, quote: string, href: string) =>
      `${prefix}${quote}${normalizeBlogLink(href)}${quote}`
  );
}

/** Save corrected inline link targets on subsequent Nexus imports as well. */
export function normalizeBlogMarkdownLinks(markdown: string): string {
  return markdown.replace(
    /(\]\(\s*<?)([^\s)>]+)/g,
    (_match, prefix: string, href: string) => `${prefix}${normalizeBlogLink(href)}`
  );
}
