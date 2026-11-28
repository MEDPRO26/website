import type { SitemapEntry } from "@/lib/sitemap-builders";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastmodXml(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(value)) return "";
  if (Number.isNaN(Date.parse(value))) return "";
  return `\n    <lastmod>${escapeXml(value)}</lastmod>`;
}

function renderUrl(entry: SitemapEntry, siteUrl: string) {
  const loc = `${siteUrl}${entry.path}`;

  return `
  <url>
    <loc>${escapeXml(loc)}</loc>${lastmodXml(entry.lastModified)}
    <changefreq>weekly</changefreq>
    <priority>${entry.priority.toFixed(2)}</priority>
  </url>`;
}

export function buildUrlsetXml(
  entries: SitemapEntry[],
  siteUrl: string
) {
  const urls = entries.map((entry) => renderUrl(entry, siteUrl)).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}
</urlset>`;
}

export function buildSitemapIndexXml(
  sections: { path: string; lastModified?: string }[],
  siteUrl: string
) {
  const items = sections
    .map(
      (section) => `
  <sitemap>
    <loc>${escapeXml(`${siteUrl}${section.path}`)}</loc>${lastmodXml(section.lastModified)}
  </sitemap>`
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}
</sitemapindex>`;
}

export const SITEMAP_XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
} as const;
