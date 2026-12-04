import test from "node:test";
import assert from "node:assert/strict";
import { activeCities } from "../lib/cities.ts";
import { products } from "../lib/products.ts";
import {
  careServices,
  getCareServicePageContent,
} from "../lib/care-services.ts";
import { getLocationRentalProducts } from "../lib/location-rental-products.ts";
import { getSitemapEntries } from "../lib/sitemap-builders.ts";
import { publicContentModifiedAt } from "../lib/public-content-dates.ts";
import {
  localProductFaqs,
  priorityProductSlugs,
  rentalAlternative,
} from "../lib/product-local-guidance.ts";
import { localBusinessSchema, organizationSchema } from "../lib/schema.ts";
import { buildProductPageSchema } from "../lib/product-page-schema.ts";
import { cityHubSeo } from "../lib/public-page-seo.ts";
import { scrollableBlogTables } from "../lib/blog-table-layout.ts";

test("wide article tables remain intact inside an accessible scroll region", () => {
  const table =
    '<table class="comparison"><thead><tr><th scope="col">Matériel</th><th scope="col">Usage</th></tr></thead><tbody><tr><td>Lit</td><td>Positionnement</td></tr></tbody></table>';
  const html = `<p>Avant le tableau.</p>${table}<p>Après le tableau.</p>`;
  const result = scrollableBlogTables(html);
  assert.ok(result.includes(table));
  assert.match(result, /role="region" aria-label="Tableau" tabindex="0"/);
  assert.ok(result.startsWith("<p>Avant le tableau.</p>"));
  assert.ok(result.endsWith("<p>Après le tableau.</p>"));
});

test("only verified offices receive physical business addresses and no invented hours", () => {
  for (const city of activeCities) {
    const schema = localBusinessSchema({
      citySlug: city.slug,
      addressLocality: city.name,
    });
    assert.equal(
      schema["@type"],
      city.streetAddress ? "LocalBusiness" : "Service",
    );
    assert.equal(Boolean(schema.address), Boolean(city.streetAddress));
    assert.equal(schema.openingHours, undefined);
    assert.equal(schema.openingHoursSpecification, undefined);
    assert.equal(schema.priceRange, undefined);
    if (city.streetAddress)
      assert.equal(schema.address.streetAddress, city.streetAddress);
  }
  const organization = organizationSchema();
  assert.equal(organization.legalName, undefined);
  assert.equal(organization.contactPoint.hoursAvailable, undefined);
  assert.equal(organization.sameAs.length, 9);
});

test("sales and rental sitemaps include every existing product-city route exactly once", () => {
  const entries = getSitemapEntries("products");
  assert.equal(
    entries.length,
    (products.length + getLocationRentalProducts().length) *
      activeCities.length,
  );
  assert.equal(
    new Set(entries.map((entry) => entry.path)).size,
    entries.length,
  );
  for (const entry of entries) assert.equal(entry.lastModified, "2026-11-30");
  const catalogs = getSitemapEntries("catalog");
  for (const city of activeCities)
    assert.ok(
      catalogs.some(
        (e) => e.path === `/location-materiel-medical-${city.slug}`,
      ),
    );
  assert.ok(!getSitemapEntries("pages").some((e) => e.path === "/llms.txt"));
  assert.equal(publicContentModifiedAt("/mentions-legales"), undefined);
});

test("all priority products and proposed rental alternatives exist", () => {
  const rentalSlugs = new Set(getLocationRentalProducts().map((p) => p.slug));
  for (const slug of priorityProductSlugs)
    assert.ok(
      products.some((p) => p.slug === slug),
      slug,
    );
  for (const product of products) {
    const alternative = rentalAlternative(product.slug);
    if (alternative) assert.ok(rentalSlugs.has(alternative), alternative);
  }
});

test("local FAQs match visible city facts and schema without invented offers", () => {
  for (const city of activeCities)
    for (const product of products) {
      const graph = buildProductPageSchema(product, city.slug)["@graph"];
      const faq = graph.find((node) => node["@type"] === "FAQPage");
      const copy = localProductFaqs(product.name, city.slug);
      assert.equal(faq.mainEntity.length, copy.length);
      assert.equal(faq.mainEntity[0].acceptedAnswer.text, copy[0].answer);
      assert.ok(
        !graph.some(
          (node) => node["@type"] === "Product" || node["@type"] === "Offer",
        ),
      );
    }
});

test("city and service metadata are explicit, local and free of fixed unverified promises", () => {
  assert.equal(
    new Set(activeCities.map((city) => cityHubSeo(city.slug).description)).size,
    activeCities.length,
  );
  for (const city of activeCities)
    for (const service of careServices) {
      const page = getCareServicePageContent(service.slug, city.slug);
      assert.ok(page);
      assert.ok(page.metaTitle.includes(city.name));
      assert.doesNotMatch(
        page.metaDescription,
        /…|15 minutes|24h|24 h|à partir de \d/,
      );
      if (service.slug === "medecin-a-domicile") {
        assert.equal(page.faqs.length, 5);
        assert.match(page.seo.seoIntro, new RegExp(city.name));
        assert.doesNotMatch(JSON.stringify(page.seo), /2 à 4 heures|24h\/24/);
      }
    }
});

test("product meta descriptions are short, local and honest about delivery", async () => {
  const { formatVenteProductMetaDescription } = await import("../lib/vente-product-seo.ts");
  const { formatLocationProductMetaDescription } = await import("../lib/location-product-seo.ts");
  const rentals = getLocationRentalProducts();
  const all = [];
  for (const city of activeCities) {
    for (const product of products) all.push([city.slug, formatVenteProductMetaDescription(product.name, city.slug)]);
    for (const product of rentals) all.push([city.slug, formatLocationProductMetaDescription(product.name, city.slug)]);
  }
  assert.equal(all.length, (products.length + rentals.length) * activeCities.length);
  for (const [citySlug, text] of all) {
    assert.ok(text.length <= 155, `${text.length}: ${text}`);
    assert.doesNotMatch(text, /vous aide à trouver|selon disponibilité \(/);
    assert.equal(/incluses/.test(text), citySlug === "agadir", text);
    assert.match(text, new RegExp(activeCities.find((c) => c.slug === citySlug).name));
  }
  const texts = all.map(([, text]) => text);
  const duplicates = texts.filter((text, i) => texts.indexOf(text) !== i);
  assert.deepEqual(duplicates, [], "every product page has its own description");
});

test("included delivery is only promised for the confirmed Agadir zones", () => {
  for (const city of activeCities) {
    const answer = localProductFaqs("Fauteuil roulant", city.slug)[2].answer;
    if (city.slug === "agadir") {
      assert.match(answer, /livraison et l’installation sont incluses à Agadir, Inezgane, Aït Melloul et Dcheira/);
      assert.match(city.deliveryText, /^Livraison et installation incluses à Agadir, Inezgane, Aït Melloul et Dcheira/);
    } else {
      assert.doesNotMatch(answer + city.deliveryText, /incluse/);
    }
  }
});
