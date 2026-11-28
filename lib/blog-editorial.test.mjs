import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanBlogArticleHtml,
  cleanBlogArticleMarkdown,
  hasUnpublishableBlogCopy,
} from "./blog-editorial.ts";

test("removes drafting headings without deleting the actual table or advice", () => {
  const html = '<h3>Prévoir un tableau comparatif : location et achat.</h3><table><tr><td>Location</td></tr></table><p>Vérifiez les conditions avec le prestataire.</p>';
  assert.equal(cleanBlogArticleHtml(html), '<table><tr><td>Location</td></tr></table><p>Vérifiez les conditions avec le prestataire.</p>');
});

test("removes linking instructions and keeps the reader’s existing link", () => {
  const html = '<h3>Insérer le lien pilier vers la page existante.</h3><p>Consultez la page pilier <a href="/aide-a-domicile">aide à domicile</a>.</p>';
  assert.equal(cleanBlogArticleHtml(html), '<p>Consultez la page <a href="/aide-a-domicile">aide à domicile</a>.</p>');
});

test("replaces missing-link notes with a relevant working guide", () => {
  const html = '<p>Un article support sur le fauteuil roulant peut aider. L’URL doit être confirmée dans le catalogue éditorial avant publication.</p>';
  const clean = cleanBlogArticleHtml(html);
  assert.match(clean, /href="\/blog\/guide\/fauteuil-roulant-adapte"/);
  assert.equal(hasUnpublishableBlogCopy(clean), false);
});

test("does not replace an editing note with a link to the same article", () => {
  const html = '<p>Aucun renvoi vers un article support non vérifié sur le concentrateur d’oxygène n’est ajouté ici.</p>';
  const clean = cleanBlogArticleHtml(html, 'comment-choisir-concentrateur-oxygene');
  assert.doesNotMatch(clean, /href=|article support/);
  assert.match(clean, /notice du modèle/);
});

test("rewrites action labels as reader-focused headings and keeps heading attributes", () => {
  assert.equal(
    cleanBlogArticleHtml('<h2 id="suite">Conclusion et appel à l’action</h2>', 'louer-lit-medicalise-casablanca-guide'),
    '<h2 id="suite">Demander un lit médicalisé à Casablanca</h2>'
  );
  assert.equal(
    cleanBlogArticleHtml('<h3>Appel à l’action pour assistance personnalisée</h3>'),
    '<h3>Demander un accompagnement adapté</h3>'
  );
});

test("keeps ordinary reader language, medical advice, images and metaphorical pillars", () => {
  const html = '<p>L’organisation repose sur trois piliers : coordination, communication et suivi. Vérifiez la disponibilité des articles courants.</p><figure><img src="/products/inogen-rove-g6.webp" alt="Concentrateur portable"><figcaption>Illustration du matériel.</figcaption></figure><h3>Prévoir une solution de secours avec l’équipe soignante</h3>';
  assert.equal(cleanBlogArticleHtml(html), html);
  assert.equal(hasUnpublishableBlogCopy(html), false);
});

test("does not mistake French j’ai or hidden link parameters for prohibited attribution", () => {
  assert.equal(hasUnpublishableBlogCopy("J’ai besoin d’aide. J'ai une prescription."), false);
  assert.equal(hasUnpublishableBlogCopy('<a href="/contact?ai=0">Nous contacter</a>'), false);
  assert.equal(hasUnpublishableBlogCopy('[Nous contacter](/contact?ai=0)'), false);
});

test("rejects attribution and remaining internal terminology in future imports", () => {
  for (const text of ['Généré par IA', 'Written with AI', 'intelligence artificielle', 'ChatGPT', 'OpenAI', 'notre cluster', 'catalogue éditorial']) {
    assert.equal(hasUnpublishableBlogCopy(text), true, text);
  }
});

test("cleans Markdown headings while preserving adjacent tables and links", () => {
  const markdown = '### Prévoir un tableau comparatif : location / achat\n| Option | Durée |\n| --- | --- |\n| Location | Courte |\n\nConsultez la page pilier [aide à domicile](/aide-a-domicile).\n';
  const clean = cleanBlogArticleMarkdown(markdown);
  assert.doesNotMatch(clean, /Prévoir un tableau|page pilier/);
  assert.match(clean, /\| Location \| Courte \|/);
  assert.match(clean, /\[aide à domicile\]\(\/aide-a-domicile\)/);
});

test("removes both infinitive and imperative instructions, including encoded accents", () => {
  for (const heading of [
    'Ajoutez des liens vers les articles pertinents.',
    'Intégrer l’ancre « accompagnement à domicile ».',
    'Orienter vers les articles support existants.',
    'Ajouter un encadré avec les liens vers Casablanca.',
    'Dans un court encadré pour Casablanca, intégrer naturellement les liens utiles.',
    'Ins&#233;rer naturellement le lien vers Casablanca.',
  ]) assert.equal(cleanBlogArticleHtml(`<h3>${heading}</h3>`), '', heading);
});

test("cleaning is idempotent for HTML and Markdown", () => {
  const html = '<h3>Prévoir un lien vers un article support.</h3><p>Consultez cet article support : <a href="/blog/guide/fauteuil-roulant-adapte">fauteuil roulant</a>.</p>';
  const cleanHtml = cleanBlogArticleHtml(html);
  assert.equal(cleanBlogArticleHtml(cleanHtml), cleanHtml);
  const markdown = '## Conclusion et appel à l’action\n\nLes articles complémentaires ne sont pas liés ici faute d’URL vérifiées dans le catalogue éditorial. Concentrateur d’oxygène.\n';
  const cleanMarkdown = cleanBlogArticleMarkdown(markdown);
  assert.equal(cleanBlogArticleMarkdown(cleanMarkdown), cleanMarkdown);
});

test("removes irrelevant imported resource lists and preserves useful references", () => {
  const bad = '<h3>Resources</h3><ul><li><a href="https://www.somfy.ma/fr-ma/produits/volets-roulants/telecommandes">Volets</a></li></ul>';
  const good = '<h3>Sources</h3><ul><li><a href="https://www.who.int/publications/i/item/9789240074521">Fauteuils roulants</a></li></ul>';
  assert.equal(cleanBlogArticleHtml(`<p>Conseils utiles.</p>${bad}${good}`), `<p>Conseils utiles.</p>${good}`);
  assert.equal(hasUnpublishableBlogCopy(bad), true);
  assert.equal(hasUnpublishableBlogCopy(good), false);
});

test("rewrites list drafting prompts and removes requested introduction lengths", () => {
  assert.equal(cleanBlogArticleHtml('<h3>Prévoir une liste de vérification avant accord : identité et horaires</h3>'), '<h3>Les points à vérifier avant de confirmer</h3>');
  assert.equal(cleanBlogArticleHtml('<h2>Une introduction de 50 à 70 mots</h2><p>Votre proche rentre à domicile.</p>'), '<p>Votre proche rentre à domicile.</p>');
});
