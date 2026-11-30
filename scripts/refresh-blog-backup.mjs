import { readFile, writeFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

// Only fields already returned by the public article query belong in this file.
const fields = ["_id", "slug", "title", "excerpt", "metaTitle", "metaDescription", "metaKeywords", "categories", "author", "publishedAt", "updatedAt", "createdAt", "readTime", "featuredImageUrl", "featuredImageAlt", "html", "faqs"];
const sourceIndex = process.argv.indexOf("--input");
const sourceFile = sourceIndex >= 0 ? process.argv[sourceIndex + 1] : undefined;
if (sourceIndex >= 0 && !sourceFile) throw new Error("--input requires a JSON file");
let rows;
if (sourceFile) {
  rows = JSON.parse(await readFile(sourceFile, "utf8"));
} else {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) throw new Error("Set NEXT_PUBLIC_CONVEX_URL or use --input with a blog-table export.");
  rows = await new ConvexHttpClient(url).query(makeFunctionReference("blogArticles:listPublished"), {});
}
if (!Array.isArray(rows)) throw new Error("Expected an article array; backup was not changed.");
const articles = rows.filter((row) => (row.status === undefined || row.status === "published") && (row.publishedAt == null || row.publishedAt <= Date.now())).map((row) => {
  if (typeof row.slug !== "string" || typeof row.html !== "string" || !Array.isArray(row.categories) || !Array.isArray(row.faqs)) throw new Error("Invalid published article; backup was not changed.");
  return Object.fromEntries(fields.filter((field) => row[field] !== undefined).map((field) => [field, row[field]]));
});
// A suspiciously small result must not silently replace a complete recovery copy.
const target = fileURLToPath(new URL("../lib/blog-published-backup.json", import.meta.url));
let previous = [];
try { previous = JSON.parse(await readFile(target, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
if (articles.length < previous.length && !process.argv.includes("--allow-removals")) throw new Error("Published article count decreased. Verify unpublishing, then rerun with --allow-removals.");
await writeFile(`${target}.tmp`, `${JSON.stringify(articles, null, 2)}\n`);
await rename(`${target}.tmp`, target);
console.log(`Saved ${articles.length} public articles. No drafts or private CRM records included.`);
