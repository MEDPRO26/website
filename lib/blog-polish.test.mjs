import test from "node:test";
import assert from "node:assert/strict";
import { unchangedPublishedBlogImport } from "./blog-import-comparison.ts";
import { publicBlogFingerprint, blogContentModifiedAt } from "./blog-publication.ts";
import { polishBlogHeadings, polishBlogWording, deduplicateBlogLinks } from "./blog-reader-copy.ts";
import { BLOG_IMAGE_ALTS, rewriteBlogImageAlts } from "./blog-media.ts";
import { extractFaqsFromHtml, stripFaqSectionFromHtml } from "./markdown.ts";

test("public modification dates follow content rather than publication bookkeeping", () => {
  const original = { slug: "guide", modifiedAt: "2026-11-29", title: "Guide", html: "<p>Conseil utile.</p>", author: "Équipe éditoriale SOS Santé" };
  const snapshots = { guide: { fingerprint: publicBlogFingerprint(original), modifiedAt: original.modifiedAt } };
  assert.equal(blogContentModifiedAt({ ...original, modifiedAt: "2026-12-02" }, snapshots), "2026-11-29");
  assert.equal(blogContentModifiedAt({ ...original, html: "<p>Un conseil nouveau.</p>", modifiedAt: "2026-12-02" }, snapshots), "2026-12-02");
  assert.notEqual(publicBlogFingerprint(original), publicBlogFingerprint({ ...original, author: "Nouvelle équipe" }));
});

test("an identical published import skips a write without preventing actual edits", () => {
  const existing = { status: "published", title: "Guide", slug: "guide", markdown: "Conseil.\r\n", html: "<p>Conseil.</p>", categories: ["guide"], faqs: [] };
  const candidate = { ...existing, publish: true, markdown: "Conseil.\n" };
  assert.equal(unchangedPublishedBlogImport(existing, candidate), true);
  assert.equal(unchangedPublishedBlogImport(existing, { ...candidate, html: "<p>Nouveau conseil.</p>" }), false);
  assert.equal(unchangedPublishedBlogImport(existing, { ...candidate, publish: false }), false);
  assert.equal(unchangedPublishedBlogImport({ ...existing, status: "draft" }, candidate), false);
});

test("reader headings preserve nearby safety advice while removing drafting notes", () => {
  const html = '<h2>Introduction</h2><h3>Annoncer un guide pratique pour les familles</h3><p>Faites valider les besoins avec l’équipe soignante.</p><h3>Ne pas annoncer de soins infirmiers sans confirmation du service</h3>';
  assert.equal(polishBlogHeadings(html, "Guide"), '<p>Faites valider les besoins avec l’équipe soignante.</p><h3>Confirmer séparément les soins et le transport médical</h3>');
});

test("French wording is corrected without changing links, attributes or repeated clinical terms", () => {
  const html = '<p>Installer lit médicalisé maison demande une préparation.</p><p>Pour installer lit médicalisé maison, mesurez les passages.</p><a href="/installer-lit-medicalise-maison">Voir les mesures</a><p>Respectez le débit prescrit. Ne modifiez pas le débit prescrit.</p>';
  const clean = polishBlogWording(html);
  assert.match(clean, /Installer un lit médicalisé à la maison/);
  assert.match(clean, /Pour préparer l’installation du lit/);
  assert.match(clean, /href="\/installer-lit-medicalise-maison"/);
  assert.match(clean, /Respectez le débit prescrit\. Ne modifiez pas le débit prescrit\./);
});

test("duplicate destinations retain readable text and distinct section links", () => {
  const html = '<a href="/contact">Contact</a><a href="https://www.sossante.ma/contact">notre équipe</a><a href="/contact#agadir">Agadir</a>';
  assert.equal(deduplicateBlogLinks(html), '<a href="/contact">Contact</a>notre équipe<a href="/contact#agadir">Agadir</a>');
});

test("reviewed alternative text does not change the R2 image URL or surrounding markup", () => {
  const [src, alt] = Object.entries(BLOG_IMAGE_ALTS)[0];
  const html = `<figure><img loading="lazy" src="${src}" alt="Photo : H3 — instruction"></figure>`;
  const clean = rewriteBlogImageAlts(html);
  assert.ok(clean.includes(src));
  assert.ok(clean.includes(alt));
  assert.match(clean, /^<figure><img loading="lazy"/);
  assert.doesNotMatch(clean, /Photo : H3/);
});

test("French FAQ headings produce structured questions without losing the next section", () => {
  for (const heading of ["Questions fréquemment posées", "Questions sur les lits médicalisés"]) {
    const html = `<p>Conseils.</p><h2>${heading}</h2><h3>Quel modèle choisir ?</h3><p>Faites vérifier le modèle.</p><h2>Préparer votre demande</h2><p>Confirmez le devis.</p>`;
    assert.deepEqual(extractFaqsFromHtml(html), [{ question: "Quel modèle choisir ?", answer: "Faites vérifier le modèle." }]);
    const body = stripFaqSectionFromHtml(html);
    assert.doesNotMatch(body, /Quel modèle choisir/);
    assert.match(body, /Confirmez le devis/);
  }
});
