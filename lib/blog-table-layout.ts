/** Keep comparison tables intact while allowing horizontal scrolling on phones. */
export function scrollableBlogTables(html: string): string {
  return html.replace(
    /<table\b[^>]*>[\s\S]*?<\/table>/gi,
    (table) =>
      `<div class="my-6 max-w-full overflow-x-auto" role="region" aria-label="Tableau" tabindex="0">${table}</div>`,
  );
}
