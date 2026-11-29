/** Reviewed reader-facing titles and summaries for the existing imported guides. */
export const BLOG_COPY_UPDATED_AT = "2026-11-28";
export const BLOG_EDITORIAL_TEAM = "Équipe éditoriale SOS Santé";

export const OXYGEN_AGADIR_GUIDE_PATH =
  "/blog/respiratoire/concentreur-oxygene-agadir-avantages";

/** The general Agadir rental posts are now covered by the expanded original guide. */
export const CONSOLIDATED_BLOG_SLUGS = [
  "concentrateur-oxygene-agadir",
  "location-concentrateurs-oxygene-agadir-confort",
  "types-fauteuils-roulants-domicile",
  "comment-choisir-lit-medicalise-convalescence",
  "preparer-soins-domicile-famille",
] as const;

export const BLOG_CONSOLIDATION_PATHS: Record<string, string> = {
  "concentrateur-oxygene-agadir": OXYGEN_AGADIR_GUIDE_PATH,
  "location-concentrateurs-oxygene-agadir-confort": OXYGEN_AGADIR_GUIDE_PATH,
  "types-fauteuils-roulants-domicile": "/blog/guide/fauteuil-roulant-adapte",
  "comment-choisir-lit-medicalise-convalescence": "/blog/guide/comment-choisir-lit-medicalise-domicile",
  "preparer-soins-domicile-famille": "/blog/soins/etapes-organiser-soins-domicile",
};

export function consolidatedBlogPath(slug: string) {
  return BLOG_CONSOLIDATION_PATHS[slug];
}

export function isConsolidatedBlogSlug(slug: string) {
  return CONSOLIDATED_BLOG_SLUGS.some((item) => item === slug);
}

type BlogCopyUpdate = { title: string; description: string };

export const BLOG_COPY_UPDATES: Record<string, BlogCopyUpdate> = {
  "comment-choisir-lit-medicalise-domicile": {
    title: "Comment choisir un lit médicalisé à domicile ?",
    description: "Dimensions, hauteur réglable, accès au logement et accessoires : les points à vérifier pour choisir un lit médicalisé adapté au quotidien de votre proche.",
  },
  "lit-medicalise-ou-matelas-anti-escarres": {
    title: "Lit médicalisé et matelas anti-escarres : quels rôles ?",
    description: "Comprenez le rôle du lit médicalisé et du matelas anti-escarres, leur complémentarité et les questions à poser à l’équipe soignante avant de vous équiper.",
  },
  "louer-ou-acheter-materiel-medical": {
    title: "Louer ou acheter du matériel médical : comment décider ?",
    description: "Durée d’utilisation, budget, entretien et évolution des besoins : comparez les critères utiles avant de louer ou d’acheter du matériel médical à domicile.",
  },
  "organiser-livraison-materiel-medical-domicile": {
    title: "Livraison de matériel médical à domicile : comment la préparer ?",
    description: "Adresse, accès, espace disponible et réception du matériel : préparez les informations nécessaires pour organiser une livraison à domicile au Maroc.",
  },
  "delai-livraison-materiel-medical-tanger": {
    title: "Matériel médical à Tanger : anticiper le délai de livraison",
    description: "Disponibilité, trajet, accès au logement et installation : découvrez ce qui détermine le délai d’une livraison de matériel médical à Tanger et ce qu’il faut confirmer.",
  },
  "budget-lit-medicalise-domicile": {
    title: "Quel budget prévoir pour un lit médicalisé à domicile ?",
    description: "Location ou achat, matelas, accessoires, livraison et caution : préparez votre budget et les questions à poser pour obtenir un devis de lit médicalisé détaillé.",
  },
  "preparer-soins-domicile-famille": {
    title: "Préparer les soins à domicile : les repères pour la famille",
    description: "Besoins du proche, prescriptions, organisation des passages et rôle des aidants : préparez les informations utiles avant de coordonner des soins à domicile.",
  },
  "organiser-soins-domicile-casablanca": {
    title: "Comment organiser des soins à domicile à Casablanca ?",
    description: "Identifiez les intervenants nécessaires, préparez les documents et clarifiez les horaires, les tarifs et les responsabilités pour des soins à domicile à Casablanca.",
  },
  "materiel-medical-apres-operation": {
    title: "Après une opération : préparer le matériel pour le retour à domicile",
    description: "Lit, aides à la mobilité et aménagement du logement : préparez le retour après une opération avec les recommandations de l’équipe soignante et un devis adapté.",
  },
  "louer-lit-medicalise-casablanca-guide": {
    title: "Louer un lit médicalisé à Casablanca : le guide pratique",
    description: "Choix du lit, accès au logement, accessoires, livraison et conditions de reprise : les vérifications utiles avant une location de lit médicalisé à Casablanca.",
  },
  "fauteuil-roulant-agadir-domicile": {
    title: "Louer un fauteuil roulant à Agadir : préparer son utilisation à domicile",
    description: "Dimensions, autonomie, accès au logement et conditions de location : préparez le choix et la livraison d’un fauteuil roulant à domicile à Agadir.",
  },
  "augmenter-taux-oxygene-sang-maison": {
    title: "Saturation en oxygène basse : que faire à domicile ?",
    description: "Une saturation basse ou un essoufflement demande un avis médical. Comprenez les limites de l’oxymètre et les précautions à prendre avec l’oxygène prescrit.",
  },
  "louer-concentrateur-oxygene-marrakech": {
    title: "Louer un concentrateur d’oxygène à Marrakech : les vérifications utiles",
    description: "Prescription, modèle compatible, alimentation électrique et devis : préparez une demande de concentrateur d’oxygène à Marrakech, selon disponibilité.",
  },
  "deambulateur-a-domicile": {
    title: "Déambulateur à domicile : choisir un modèle adapté",
    description: "Stabilité, hauteur, largeur des passages et usage intérieur ou extérieur : les points à examiner avec un professionnel pour choisir un déambulateur.",
  },
  "aider-transfert-personne-mobilite-reduite": {
    title: "Aider une personne à mobilité réduite lors des transferts à domicile",
    description: "Évaluez l’aide nécessaire, préparez l’espace et identifiez les équipements à faire valider avant d’accompagner les transferts d’un proche à domicile.",
  },
  "livraison-installation-materiel-medical-casablanca": {
    title: "Livraison et installation de matériel médical à Casablanca",
    description: "Préparez l’accès au logement, la réception et la mise en service du matériel médical à Casablanca, puis confirmez les prestations incluses dans le devis.",
  },
  "comment-choisir-concentrateur-oxygene": {
    title: "Comment choisir un concentrateur d’oxygène selon sa prescription ?",
    description: "Débit continu ou pulsé, appareil fixe ou portable et accessoires : comprenez les critères à faire valider pour un concentrateur compatible avec votre prescription.",
  },
  "quand-louer-fauteuil-roulant-casablanca": {
    title: "Quand louer un fauteuil roulant à Casablanca ?",
    description: "Besoin temporaire, récupération après une hospitalisation ou déplacements : les critères à examiner avant de louer un fauteuil roulant à Casablanca.",
  },
  "organiser-aide-domicile-personne-agee": {
    title: "Organiser une aide à domicile pour une personne âgée",
    description: "Tâches quotidiennes, horaires, budget et relais familiaux : préparez une aide à domicile adaptée aux besoins et aux habitudes de votre proche âgé.",
  },
  "difference-aide-a-domicile-garde-malade": {
    title: "Aide à domicile ou garde-malade : quelles différences ?",
    description: "Comparez les missions de l’aide à domicile et du garde-malade, leurs limites et les besoins à préciser pour organiser l’accompagnement de votre proche.",
  },
  "quand-faire-appel-garde-malade": {
    title: "Quand faire appel à un garde-malade à domicile ?",
    description: "Présence de nuit, retour d’hospitalisation ou besoin de relais : les situations à examiner et les missions à clarifier avant de faire appel à un garde-malade.",
  },
  "types-fauteuils-roulants-domicile": {
    title: "Quels types de fauteuils roulants pour une utilisation à domicile ?",
    description: "Fauteuil manuel, de transfert ou électrique : comparez les usages, l’encombrement et les besoins d’assistance avant de faire valider le choix du modèle.",
  },
  "materiel-medical-casablanca-familles": {
    title: "Matériel médical à Casablanca : préparer l’équipement d’un proche",
    description: "Lit médicalisé, fauteuil roulant et accessoires : organisez les besoins de votre proche à Casablanca et les questions à poser avant une location ou un achat.",
  },
  "ou-louer-materiel-medical-rabat": {
    title: "Où louer du matériel médical à Rabat avec livraison ?",
    description: "Modèle recherché, disponibilité, accès au logement et conditions du devis : préparez votre demande de location de matériel médical à Rabat.",
  },
  "location-materiel-medical-marrakech-familles": {
    title: "Location de matériel médical à Marrakech : conseils aux familles",
    description: "Préparez le matériel nécessaire au retour à domicile à Marrakech et vérifiez la disponibilité, la livraison, les accessoires et les conditions de location.",
  },
  "comment-choisir-matelas-anti-escarres": {
    title: "Comment choisir un matelas anti-escarres avec l’équipe soignante ?",
    description: "Mobilité, risque d’escarres, compatibilité avec le lit et entretien : les critères à discuter avec l’équipe soignante avant de choisir un matelas adapté.",
  },
  "location-materiel-medical-fes": {
    title: "Location de matériel médical à Fès : préparer votre demande",
    description: "Équipement recherché, durée, adresse et accès : préparez votre demande de matériel médical à Fès, avec confirmation de la disponibilité et de la livraison.",
  },
  "installer-lit-medicalise-maison": {
    title: "Installer un lit médicalisé à la maison : préparer la pièce",
    description: "Dimensions de la pièce, passages, prise électrique et réception : préparez l’installation d’un lit médicalisé et les explications à demander au fournisseur.",
  },
  "location-materiel-medical": {
    title: "Location de matériel médical au Maroc : comment s’organiser ?",
    description: "Identifiez le matériel nécessaire, comparez les conditions du devis et préparez la livraison, l’entretien et la reprise avant une location à domicile au Maroc.",
  },
  "fauteuil-roulant-adapte": {
    title: "Comment choisir un fauteuil roulant adapté à votre proche ?",
    description: "Autonomie, posture, dimensions et environnement : les critères à examiner avec un professionnel pour choisir un fauteuil roulant adapté au quotidien.",
  },
  "comment-choisir-lit-medicalise-convalescence": {
    title: "Quel lit médicalisé choisir pendant la convalescence ?",
    description: "Durée de récupération, autonomie, réglages et accessoires : préparez le choix d’un lit médicalisé pour la convalescence avec l’équipe qui suit votre proche.",
  },
  "comment-evaluer-besoins-aide-domicile": {
    title: "Comment évaluer les besoins d’aide à domicile d’un proche ?",
    description: "Repérez les difficultés du quotidien, les moments où une présence est nécessaire et les relais possibles pour préparer une demande d’aide à domicile précise.",
  },
  "etapes-organiser-soins-domicile": {
    title: "Organiser des soins à domicile : les étapes à préparer",
    description: "Documents, intervenants, matériel et suivi : les étapes pour préparer des soins à domicile et clarifier le rôle de la famille comme celui des prestataires.",
  },
  "quelles-dimensions-lit-medicalise-adapte": {
    title: "Quelles dimensions choisir pour un lit médicalisé ?",
    description: "Largeur du couchage, encombrement total et espace de circulation : prenez les bonnes mesures avant de choisir et de faire livrer un lit médicalisé.",
  },
};

export const WHEELCHAIR_SOURCES = [{
  label: "Organisation mondiale de la Santé : choix, adaptation et suivi d’un fauteuil roulant",
  href: "https://www.who.int/publications/i/item/9789240074521",
}];

export const LOW_OXYGEN_SOURCES = [
  {
    label: "NHS : oxygénothérapie à domicile et précautions d’utilisation",
    href: "https://www.nhs.uk/tests-and-treatments/home-oxygen-treatment/",
  },
  {
    label: "FDA : utilisation et limites des oxymètres de pouls",
    href: "https://www.fda.gov/consumers/consumer-updates/pulse-oximeters-and-oxygen-concentrators-what-know-about-home-oxygen-therapy",
  },
];

/** Replaces advice promising that oxygen levels can be improved by home remedies. */
export const LOW_OXYGEN_HTML = `
<h2>Une saturation basse demande d’en rechercher la cause</h2>
<p>Le chiffre affiché par un oxymètre est une estimation de la saturation du sang en oxygène. Il ne suffit pas pour poser un diagnostic ni pour décider d’un traitement. Une mesure inhabituelle, surtout si elle se répète ou s’accompagne de symptômes, doit être discutée avec un professionnel de santé. Si un plan de surveillance vous a été remis, suivez ses consignes et les seuils qui vous ont été indiqués.</p>
<p>Une difficulté respiratoire importante ou soudaine, une douleur thoracique, une confusion ou des lèvres bleutées nécessitent une aide médicale urgente. N’attendez pas de trouver ou de louer un appareil pour demander cette aide. SOS Santé organise des demandes de matériel ; ce service ne remplace pas les urgences.</p>
<h2>Interpréter une mesure d’oxymètre avec prudence</h2>
<p>Suivez la notice de votre appareil pour réaliser la mesure. Les mouvements, une main froide, une mauvaise circulation ou du vernis à ongles peuvent perturber la lecture. La précision peut aussi varier avec la pigmentation de la peau. Un résultat apparemment rassurant ne doit pas faire ignorer une aggravation des symptômes. La FDA rappelle ces limites et l’importance de tenir compte de l’état de la personne.</p>
<p>Pour préparer l’échange avec le soignant, notez l’heure, les valeurs affichées, les symptômes et les circonstances : repos, déplacement ou utilisation d’un traitement déjà prescrit. Précisez si la valeur diffère de vos mesures habituelles. Demandez quoi faire si la mesure se répète, sans vous fixer un objectif à partir de conseils généraux trouvés en ligne.</p>
<h2>Éviter les solutions qui retardent un avis médical</h2>
<p>Aérer une pièce, boire de l’eau ou réaliser un exercice respiratoire ne permet pas de conclure qu’un manque d’oxygène est corrigé. N’entreprenez pas un effort pour essayer de faire monter le chiffre. Les exercices de rééducation respiratoire doivent correspondre à votre situation et aux consignes du professionnel qui vous suit.</p>
<p>Un essoufflement peut avoir différentes causes. Le choix des examens, du traitement et d’une éventuelle oxygénothérapie appartient au médecin. La location d’un concentrateur n’est pas une réponse automatique à un chiffre bas sur un oxymètre.</p>
<h2>Si de l’oxygène vous a déjà été prescrit</h2>
<p>Respectez le dispositif, le débit et les horaires prescrits. Ne commencez pas une oxygénothérapie et ne modifiez pas le réglage sur la seule base d’une mesure ou d’une sensation de gêne. Le NHS rappelle que l’oxygène à domicile s’utilise sur prescription et qu’un usage inadapté peut être dangereux.</p>
<p>Gardez accessibles la notice, les coordonnées du support technique et les consignes de secours remises par l’équipe soignante. En cas de panne ou d’alarme, appliquez cette procédure. En cas d’aggravation de votre état, demandez une aide médicale. Ne tentez pas de réparer l’appareil ni de neutraliser son alarme.</p>
<h2>Préparer une demande de matériel après l’évaluation médicale</h2>
<p>Si un équipement est prescrit, transmettez au fournisseur les caractéristiques nécessaires, la date souhaitée et les contraintes du logement. Faites confirmer le modèle disponible, les accessoires, l’installation, le suivi technique et la solution prévue en cas de coupure de courant. Le tarif et le délai doivent figurer dans une proposition confirmée.</p>
<p>Pour les aspects pratiques, consultez notre <a href="${OXYGEN_AGADIR_GUIDE_PATH}">guide du concentrateur d’oxygène à domicile à Agadir</a> ou les <a href="/blog/guide/comment-choisir-concentrateur-oxygene">critères de choix d’un concentrateur selon la prescription</a>. Ces repères préparent la demande de matériel ; ils ne déterminent pas votre traitement.</p>`;

export const LOW_OXYGEN_FAQS = [
  {
    question: "Un oxymètre suffit-il pour décider d’utiliser de l’oxygène ?",
    answer: "Non. L’oxymètre fournit une estimation qui doit être interprétée avec les symptômes et l’évaluation médicale. Seul le professionnel de santé détermine si une oxygénothérapie est indiquée.",
  },
  {
    question: "Peut-on augmenter seul le débit d’un concentrateur ?",
    answer: "Ne modifiez pas le débit sans consigne médicale. Suivez votre prescription et le plan de surveillance remis par votre équipe soignante ; une aggravation nécessite un avis médical.",
  },
  {
    question: "Que préparer avant de contacter son soignant ?",
    answer: "Notez les valeurs, l’heure, les symptômes, les circonstances de la mesure et le traitement déjà prescrit. Une difficulté respiratoire importante ou soudaine nécessite une aide urgente, sans attendre de rassembler ces informations.",
  },
];
