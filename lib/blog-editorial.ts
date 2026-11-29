import { marked } from "marked";

/** Keep drafting notes out of public blog copy without changing useful advice. */
function plainText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_match, hex: string, decimal: string) => {
      const code = Number.parseInt(hex || decimal, hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&(?:nbsp|amp|quot|apos|rsquo|lsquo);/gi, (entity) => {
      const entities: Record<string, string> = {
        "&nbsp;": " ", "&amp;": "&", "&quot;": '"',
        "&apos;": "'", "&rsquo;": "'", "&lsquo;": "'",
      };
      return entities[entity.toLowerCase()] ?? entity;
    })
    .replace(/[’‘]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const ACTION_HEADINGS: Record<string, string> = {
  "delai-livraison-materiel-medical-tanger": "Préparer votre livraison à Tanger",
  "lit-medicalise-ou-matelas-anti-escarres": "Choisir un équipement adapté à votre proche",
  "louer-lit-medicalise-casablanca-guide": "Demander un lit médicalisé à Casablanca",
  "louer-ou-acheter-materiel-medical": "Comparer les solutions disponibles dans votre ville",
  "materiel-medical-apres-operation": "Préparer le retour à domicile de votre proche",
  "organiser-livraison-materiel-medical-domicile": "Organiser votre livraison à domicile",
  "fauteuil-roulant-agadir-domicile": "Demander un fauteuil roulant à Agadir",
  "augmenter-taux-oxygene-sang-maison": "Faire le point avec un professionnel de santé",
  "organiser-soins-domicile-casablanca": "Organiser votre accompagnement à Casablanca",
  "preparer-soins-domicile-famille": "Préparer votre demande d’aide à domicile",
};

function isDraftInstruction(text: string, heading: boolean): boolean {
  const linkInstruction = /^(?:inserer|integrer|ajouter|ajoutez?|orienter)\b.*\b(?:liens?|ancre|encadre|articles? supports?)\b/;
  const tableInstruction = /^(?:prevoir|preparez) un tableau\b.*(?:comparatif|pratique|recapitulatif|de budget|colonnes)/;
  return linkInstruction.test(text)
    || (heading && /^(?:annoncer |reponse courte\b|presenter chaque famille|aider une famille au maroc a)/.test(text))
    || /^(?:une? )?introduction de \d+\b.*\bmots\b/.test(text)
    || /^dans un court encadre\b.*\b(?:integrer|inserer)\b.*\bliens?\b/.test(text)
    || (heading && tableInstruction.test(text))
    || /^prevoir un lien\b/.test(text);
}

function rewriteBlock(
  body: string,
  heading: boolean,
  slug: string,
  format: "html" | "markdown"
): string | null {
  const text = plainText(body);
  if (isDraftInstruction(text, heading)) return null;

  if (heading && /^presenter une coordination/.test(text)) return "Comment organiser votre demande";

  if (heading && /^prevoir une (?:courte )?liste\b/.test(text)) {
    return /questions familiales/.test(text)
      ? "Les questions à poser en famille"
      : "Les points à vérifier avant de confirmer";
  }

  if (heading && /\bappels? a l'action\b/.test(text)) {
    return /^appel a l'action pour assistance/.test(text)
      ? "Demander un accompagnement adapté"
      : ACTION_HEADINGS[slug] ?? "Parlons de vos besoins";
  }

  if (/catalogue editorial|avant publication|aucun renvoi vers un article support/.test(text)) {
    const wheelchair = /fauteuil/.test(text);
    const oxygen = /concentrateur|oxygene/.test(text);
    if (!wheelchair && !oxygen) return null;
    const href = wheelchair
      ? "/blog/guide/fauteuil-roulant-adapte"
      : "/blog/guide/comment-choisir-concentrateur-oxygene";
    if (href.endsWith(`/${slug}`) && slug) {
      return "Pour comparer les équipements, appuyez-vous sur la notice du modèle proposé et sur les recommandations du professionnel de santé qui vous accompagne.";
    }
    const label = wheelchair
      ? "choisir un fauteuil roulant adapté"
      : "choisir un concentrateur d’oxygène";
    const link = format === "html"
      ? `<a href="${href}">${label}</a>`
      : `[${label}](${href})`;
    return `Pour comparer les équipements et préparer votre demande, consultez nos conseils pour ${link}.`;
  }

  return body
    .replace(/\bpage\s+pilier\b/gi, "page")
    .replace(/\ble\s+pilier\s+sur\b/gi, "nos conseils sur")
    .replace(/\bcet\s+article\s+support\b/gi, "ce guide")
    .replace(/\barticles\s+supports?\b/gi, "guides")
    .replace(/\barticle\s+support\b/gi, "guide");
}

export function cleanBlogArticleHtml(html: string, slug = ""): string {
  // This imported resource list mixed wheelchairs with unrelated window shutters.
  const withoutBadResources = html.replace(
    /<h[2-6]\b[^>]*>\s*Res(?:s)?ources\s*<\/h[2-6]>\s*<ul\b[^>]*>[\s\S]*?<\/ul>/gi,
    (block) => /(?:ingelec\.ma|somfy\.ma|locamed\.ma|larousse\.fr\/dictionnaires\/francais\/roulant)/i.test(block) ? "" : block
  );
  return withoutBadResources.replace(
    /(<(h[2-6]|p)\b[^>]*>)([\s\S]*?)(<\/\2\s*>)/gi,
    (_match, opening: string, tag: string, body: string, closing: string) => {
      const clean = rewriteBlock(body, tag.toLowerCase() !== "p", slug, "html");
      return clean === null ? "" : `${opening}${clean}${closing}`;
    }
  );
}

export function cleanBlogArticleMarkdown(markdown: string, slug = ""): string {
  return marked.lexer(markdown).map((token) => {
    if (token.type === "heading") {
      const clean = rewriteBlock(token.text, true, slug, "markdown");
      if (clean === null) return "";
      if (clean === token.text) return token.raw;
      return `${"#".repeat(token.depth)} ${clean}${token.raw.match(/\n*$/)?.[0] ?? ""}`;
    }
    if (token.type === "paragraph") {
      const clean = rewriteBlock(token.raw, false, slug, "markdown");
      if (clean === null) return "";
      if (clean === token.raw) return token.raw;
      return `${clean.trimEnd()}${token.raw.match(/\n*$/)?.[0] ?? ""}`;
    }
    if (token.type === "html") return cleanBlogArticleHtml(token.raw, slug);
    // Keep tables, lists, code blocks and their Markdown formatting intact.
    return token.raw;
  }).join("");
}

/** Reject remaining drafting terminology or prohibited attribution on import. */
export function hasUnpublishableBlogCopy(value: string): boolean {
  const text = plainText(value.replace(/\]\([^)]+\)/g, "]"));
  return /(?:ingelec\.ma|somfy\.ma|locamed\.ma|larousse\.fr\/dictionnaires\/francais\/roulant)/i.test(value)
    || /photo\s*:\s*h[1-6]\b|authentic real photograph/i.test(text)
    || /\b(?:page|lien) pilier\b|\ble pilier sur\b|\barticles? supports?\b|\bclusters?\b|\bseo\b|catalogue editorial|avant publication|\bappels? a l'action\b/.test(text)
    || /intelligence\s+artificielle|chat\s*gpt|open\s*ai|\bia\b|(?<!')\bai\b/.test(text)
    || isDraftInstruction(text.replace(/^#{1,6}\s*/, ""), true);
}
