import test from "node:test";
import assert from "node:assert/strict";
import { buildUrlsetXml, buildSitemapIndexXml } from "./sitemap-xml.ts";

test("renders individual article dates without inventing dates for other pages", () => {
  const xml = buildUrlsetXml([
    { path: "/blog/guide/ancien", priority: 0.8, lastModified: "2026-11-27" },
    { path: "/blog/guide/recent", priority: 0.8, lastModified: "2026-11-28" },
    { path: "/contact", priority: 0.5 },
  ], "https://www.sossante.ma");
  assert.equal((xml.match(/<lastmod>/g) || []).length, 2);
  assert.match(xml, /ancien<\/loc>\s*<lastmod>2026-11-27<\/lastmod>/);
  assert.match(xml, /recent<\/loc>\s*<lastmod>2026-11-28<\/lastmod>/);
  assert.doesNotMatch(xml, /2026-06-25|undefined/);
});

test("omits unknown sitemap-index modification dates and escapes XML", () => {
  const xml = buildSitemapIndexXml([{ path: "/sitemap/blog.xml" }], "https://www.sossante.ma");
  assert.doesNotMatch(xml, /<lastmod>/);
  assert.match(buildUrlsetXml([{ path: "/contact?a=1&b=2", priority: 0.5, lastModified: '<bad>' }], "https://www.sossante.ma"), /a=1&amp;b=2/);
});
