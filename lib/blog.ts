import { locationRentalProductPath, venteProductPath } from "@/lib/routes";

export type BlogSection =
  | { type: "paragraph" | "heading"; content: string }
  | { type: "list"; items: string[] }
  | { type: "tip"; title: string; content: string }
  | {
      type: "image";
      src: string;
      alt: string;
      caption: string;
      width: number;
      height: number;
    }
  | { type: "links"; items: { label: string; href: string }[] };

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  author: string;
  publishedAt: string;
  modifiedAt: string;
  readTime: string;
  image: string;
  alt: string;
  sections: BlogSection[];
  faqs: { question: string; answer: string }[];
  sources?: { label: string; href: string }[];
  relatedProducts: string[];
};

export const blogPosts: BlogPost[] = [
  {
    slug: "concentreur-oxygene-agadir-avantages",
    title: "Concentrateur d’oxygène à Agadir : utilisation et location",
    excerpt:
      "Débit prescrit, choix entre 5 et 10 litres, installation, entretien et organisation de la location : les repères pour préparer une oxygénothérapie à domicile à Agadir.",
    metaTitle:
      "Concentrateur d’oxygène à Agadir : utilisation et location | SOS Santé",
    metaDescription:
      "Concentrateur d’oxygène à Agadir : prescription, choix du modèle, sécurité, entretien et devis de location avec livraison selon disponibilité.",
    category: "Respiratoire",
    author: "SOS Santé",
    publishedAt: "2026-06-15",
    modifiedAt: "2026-11-28",
    readTime: "7 min",
    image: "/products/concentrateur-oxygene-5l.webp",
    alt: "Concentrateur d’oxygène stationnaire pour utilisation à domicile",
    sections: [
      {
        type: "paragraph",
        content:
          "Préparer le retour à domicile d’un proche sous oxygène demande davantage que le choix d’un appareil. La famille doit comprendre la prescription, prévoir l’emplacement du matériel et savoir qui contacter en cas de difficulté. Ce guide présente les points à vérifier avant une demande de concentrateur d’oxygène à Agadir.",
      },
      {
        type: "heading",
        content: "À quoi sert un concentrateur d’oxygène ?",
      },
      {
        type: "paragraph",
        content:
          "Un concentrateur prélève l’air ambiant et en sépare une partie de l’azote pour fournir un air enrichi en oxygène. Un modèle stationnaire fonctionne sur secteur et peut délivrer un débit continu dans les limites prévues par son fabricant. Contrairement à une bouteille, il ne contient pas une réserve d’oxygène à remplacer une fois vide.",
      },
      {
        type: "paragraph",
        content:
          "Cette solution peut simplifier une oxygénothérapie prolongée à domicile. Elle reste cependant dépendante de l’électricité et du bon fonctionnement du matériel. Le médecin détermine si une oxygénothérapie est nécessaire, le débit, les périodes d’utilisation et les modalités de réévaluation. Un essoufflement ne suffit pas, à lui seul, à choisir un traitement par oxygène.",
      },
      {
        type: "image",
        src: "/products/concentrateur-5l-silencieux-nebuliseur.webp",
        alt: "Concentrateur stationnaire de 5 litres installé dans un espace de vie",
        caption:
          "Un appareil stationnaire doit disposer d’un emplacement ventilé et d’une alimentation électrique adaptée. Illustration du matériel.",
        width: 1403,
        height: 1121,
      },
      {
        type: "heading",
        content: "5 litres ou 10 litres : partir de la prescription",
      },
      {
        type: "paragraph",
        content:
          "Les indications « 5 L » ou « 10 L » décrivent une capacité de débit selon le modèle ; elles ne constituent pas un réglage conseillé à tous les patients. Le choix doit correspondre aux besoins prescrits et aux caractéristiques de l’appareil. Un modèle plus puissant n’est pas automatiquement mieux adapté. Ne modifiez pas le débit pour compenser une gêne sans consigne du professionnel de santé.",
      },
      {
        type: "list",
        items: [
          "Transmettre le débit et la durée quotidienne inscrits sur la prescription.",
          "Préciser si l’usage concerne le repos, le sommeil ou les déplacements.",
          "Faire confirmer la compatibilité des lunettes nasales ou du masque prescrits.",
          "Demander le niveau sonore, les dimensions et les besoins d’entretien du modèle proposé.",
          "Prévoir avec l’équipe soignante une solution de secours en cas de panne ou de coupure de courant.",
        ],
      },
      {
        type: "image",
        src: "/products/concentrateur-oxygene-10l-optimium.webp",
        alt: "Concentrateur d’oxygène stationnaire Optimium de 10 litres",
        caption:
          "La capacité du concentrateur se choisit selon les besoins médicaux et la fiche technique du modèle, sans augmenter soi-même le débit.",
        width: 1448,
        height: 1086,
      },
      {
        type: "heading",
        content: "Préparer l’installation à la maison",
      },
      {
        type: "paragraph",
        content:
          "Avant de demander une livraison, indiquez l’adresse, l’étage, la présence d’un ascenseur et la date de retour du patient. Repérez un emplacement qui ne bloque ni les entrées d’air de l’appareil ni les passages. Demandez que la mise en service comprenne une explication des commandes, des alarmes et des coordonnées du support technique.",
      },
      {
        type: "tip",
        title: "Oxygène et sécurité incendie",
        content:
          "L’oxygène favorise la combustion. Interdisez le tabac et les flammes à proximité, gardez les produits inflammables à distance et respectez les distances de sécurité de la notice. N’utilisez pas de graisse ou de produit à base de pétrole sur les accessoires. Rangez la tubulure pour limiter les chutes.",
      },
      {
        type: "heading",
        content: "Entretien et conduite à tenir en cas d’alarme",
      },
      {
        type: "paragraph",
        content:
          "Suivez la notice du modèle pour les surfaces, les filtres et les accessoires. Tous les filtres ne se lavent pas. Un humidificateur ou un nébuliseur ne s’ajoute que si le matériel et les consignes médicales le permettent. Demandez une démonstration plutôt que de démonter l’appareil ou de neutraliser une alarme.",
      },
      {
        type: "paragraph",
        content:
          "Gardez les consignes de secours accessibles au patient et à l’aidant. En cas d’alarme, appliquez la procédure remise lors de l’installation et contactez le support. Une aggravation brutale de la respiration, une douleur thoracique ou un malaise nécessite une aide médicale urgente : une demande commerciale ne remplace pas une prise en charge médicale.",
      },
      {
        type: "heading",
        content: "Demander un devis de location à Agadir",
      },
      {
        type: "paragraph",
        content:
          "Pour obtenir une proposition utile, précisez le modèle recherché si vous le connaissez, la durée envisagée, la date de début et les besoins de livraison. Faites détailler le prix du matériel, les accessoires inclus, l’installation, la maintenance, une éventuelle caution et les conditions de prolongation ou de récupération. SOS Santé coordonne les demandes selon les disponibilités ; le tarif et le délai doivent être confirmés dans le devis.",
      },
      {
        type: "links",
        items: [
          {
            label: "Voir le concentrateur 5 L en location à Agadir",
            href: locationRentalProductPath("concentrateur-oxygene-5l-nebuliseur-location", "agadir"),
          },
          {
            label: "Voir le concentrateur 10 L en location à Agadir",
            href: locationRentalProductPath("concentrateur-oxygene-10l-nebuliseur-location", "agadir"),
          },
          {
            label: "Comparer avec un concentrateur portable Inogen",
            href: "/blog/respiratoire/concentrateur-oxygene-portable-inogen-agadir",
          },
        ],
      },
      {
        type: "heading",
        content: "Location ou achat : comparer le coût complet",
      },
      {
        type: "paragraph",
        content: "La durée prévue d’utilisation aide à comparer les formules, sans suffire à elle seule pour choisir. Additionnez le loyer, les accessoires à renouveler, la livraison et la reprise ; pour un achat, demandez les conditions de garantie, d’entretien et d’assistance. Faites préciser ce qui se passe si la prescription change ou si la location doit être prolongée. Aucun tarif ni remboursement ne doit être supposé sans confirmation écrite.",
      },
      {
        type: "heading",
        content: "Bruit, déplacements et continuité à domicile",
      },
      {
        type: "paragraph",
        content: "Pour le repos du patient et de ses proches, demandez les données sonores du modèle disponible et respectez ses dégagements de ventilation. Vérifiez le cheminement des câbles et tubulures avec l’installateur, sans ajouter de rallonge ou d’accessoire non autorisé. Un appareil fixe et un appareil portable répondent à des usages différents : la compatibilité avec le repos, le sommeil ou l’effort doit être confirmée par l’équipe soignante.",
      },
      {
        type: "heading",
        content: "Les informations à confirmer avant la livraison à Agadir",
      },
      {
        type: "list",
        items: [
          "Référence exacte du concentrateur, caractéristiques prescrites et accessoires compatibles.",
          "Adresse, quartier, étage, ascenseur et présence d’un proche pour réceptionner le matériel.",
          "Date confirmée, prestations de mise en service et démonstration des alarmes.",
          "Coordonnées du support, modalités de remplacement et procédure en cas de coupure électrique.",
          "Durée, caution éventuelle, facturation, prolongation et conditions de récupération.",
        ],
      },
    ],
    faqs: [
      {
        question: "Faut-il une prescription pour utiliser un concentrateur d’oxygène ?",
        answer:
          "L’oxygénothérapie doit être prescrite et suivie par un professionnel de santé. Le débit et la durée d’utilisation ne se choisissent pas à partir du seul confort ressenti ou d’une fiche produit.",
      },
      {
        question: "Un concentrateur fonctionne-t-il pendant une coupure de courant ?",
        answer:
          "Un concentrateur stationnaire sur secteur ne produit plus d’oxygène sans alimentation. La solution de secours et la procédure à suivre doivent être convenues avec l’équipe soignante et le fournisseur avant l’installation.",
      },
      {
        question: "Peut-on utiliser le même appareil pour les sorties ?",
        answer:
          "Un appareil stationnaire n’offre pas la même mobilité qu’un portable. Un changement de dispositif ou de mode d’administration doit être validé pour les besoins du patient, notamment à l’effort.",
      },
      {
        question: "Quel est le prix de la location à Agadir ?",
        answer:
          "Le prix dépend du modèle, de la durée, des accessoires et des prestations demandées. Demandez un devis détaillé ; la disponibilité et la date de livraison doivent être confirmées avant de vous organiser.",
      },
    ],
    sources: [
      {
        label: "NHS : oxygénothérapie à domicile et précautions d’utilisation",
        href: "https://www.nhs.uk/tests-and-treatments/home-oxygen-treatment/",
      },
      {
        label: "American Thoracic Society : recommandations sur l’oxygénothérapie à domicile",
        href: "https://academic.oup.com/ajrccm/article/202/10/e121/8495596",
      },
    ],
    relatedProducts: ["concentrateur-oxygene-5l", "concentrateur-oxygene-10l-optimium"],
  },
  {
    slug: "appareil-cpap-apnee-sommeil-agadir",
    title: "Appareil CPAP à Agadir : traitement de l’apnée du sommeil",
    excerpt:
      "Comprendre la PPC, choisir un masque confortable et préparer les premières nuits : un guide pratique pour organiser son équipement CPAP à Agadir.",
    metaTitle:
      "CPAP à Agadir : apnée du sommeil, masque et entretien | SOS Santé",
    metaDescription:
      "Guide CPAP à Agadir : prescription, appareil AutoSet, choix du masque, entretien et questions à poser avant un devis de matériel à domicile.",
    category: "Respiratoire",
    author: "SOS Santé",
    publishedAt: "2026-07-01",
    modifiedAt: "2026-11-27",
    readTime: "5 min",
    image: "/products/resmed-airsense-s11.webp",
    alt: "Appareil CPAP ResMed AirSense 11 pour l’apnée obstructive du sommeil",
    sections: [
      {
        type: "paragraph",
        content:
          "Après un diagnostic d’apnée du sommeil, les questions pratiques sont nombreuses : quel appareil choisir, comment supporter le masque et que faire si les premières nuits sont difficiles ? À Agadir, préparer l’équipement avec l’équipe soignante et clarifier les prestations du fournisseur aide à démarrer dans de meilleures conditions.",
      },
      {
        type: "heading",
        content: "CPAP ou PPC : comment fonctionne le traitement ?",
      },
      {
        type: "paragraph",
        content:
          "La CPAP, appelée PPC en français pour pression positive continue, envoie de l’air à travers un masque afin de maintenir les voies aériennes ouvertes pendant le sommeil. Elle fait partie des traitements courants de l’apnée obstructive du sommeil. Le diagnostic repose sur une évaluation médicale, souvent complétée par un enregistrement du sommeil ; le choix du traitement appartient au professionnel qui vous suit.",
      },
      {
        type: "paragraph",
        content:
          "Un CPAP utilise de l’air sous pression : ce n’est pas un concentrateur d’oxygène. Une ventilation à deux niveaux de pression, parfois appelée BiPAP ou VNI, répond à d’autres indications. Ces dispositifs ne se remplacent pas sans décision médicale. N’ajoutez pas non plus d’oxygène à un circuit de PPC sans prescription et validation de la configuration.",
      },
      {
        type: "image",
        src: "/products/resmed-airsense-s11-homme-domicile.webp",
        alt: "Illustration d’un homme portant un masque CPAP relié à un appareil AirSense 11",
        caption:
          "Le confort dépend de l’ensemble appareil, circuit et masque, ainsi que de l’accompagnement pendant l’adaptation. Illustration d’utilisation.",
        width: 1672,
        height: 941,
      },
      {
        type: "heading",
        content: "Pression fixe ou AutoSet : ce qu’il faut clarifier",
      },
      {
        type: "paragraph",
        content:
          "Un appareil à pression fixe délivre la pression prescrite. Un appareil auto-ajustable, comme certaines versions AutoSet, peut faire varier la pression à l’intérieur d’une plage configurée par le professionnel. L’auto-ajustement ne dispense donc pas d’une prescription ni d’un suivi. Les fonctions de rampe et d’humidification peuvent contribuer au confort selon le modèle et les accessoires fournis.",
      },
      {
        type: "paragraph",
        content:
          "Avant de retenir une proposition, faites préciser la référence exacte, le mode de traitement prévu, le masque inclus, le type de circuit et la présence éventuelle d’un humidificateur. Demandez aussi comment seront revus les réglages et les données de traitement. Les fonctions connectées et applications dépendent de la version et de leur disponibilité locale ; elles ne remplacent pas le suivi médical.",
      },
      {
        type: "heading",
        content: "Choisir un masque adapté à son visage",
      },
      {
        type: "paragraph",
        content:
          "Il existe des masques nasaux, des interfaces à coussins narinaires et des masques couvrant le nez et la bouche. Le choix dépend notamment de la respiration, de la morphologie et de la tolérance. Essayez l’interface dans votre position habituelle de sommeil et faites contrôler les fuites. Un masque trop serré n’est pas une bonne réponse systématique à une fuite.",
      },
      {
        type: "image",
        src: "/products/masques-cpap-airfit.webp",
        alt: "Masque CPAP couvrant le nez et la bouche avec harnais de maintien",
        caption:
          "Une interface qui couvre le nez et la bouche est l’une des options possibles. Le type et la taille se choisissent individuellement.",
        width: 1672,
        height: 941,
      },
      {
        type: "list",
        items: [
          "Demander un essai de taille et vérifier les points d’appui du masque.",
          "Signaler une sécheresse, une irritation, une fuite vers les yeux ou une gêne persistante.",
          "Faire confirmer la compatibilité entre le masque, le circuit et l’appareil.",
          "Conserver la référence du masque et des pièces d’usure pour les remplacements.",
        ],
      },
      {
        type: "heading",
        content: "Les premières nuits et le suivi",
      },
      {
        type: "paragraph",
        content:
          "L’adaptation peut prendre du temps. Demandez une démonstration de la mise en place du masque, du démarrage et de l’arrêt avant la première nuit. Si vous retirez souvent le masque ou si une gêne vous empêche de poursuivre, contactez l’équipe qui vous accompagne. Elle pourra examiner les fuites, le confort et les données utiles, puis organiser un avis médical si nécessaire.",
      },
      {
        type: "tip",
        title: "Garder les réglages prescrits",
        content:
          "N’entrez pas dans le menu clinique pour modifier les pressions vous-même. Une sensation d’inconfort mérite une évaluation du masque, du circuit et du traitement, plutôt qu’un changement improvisé des paramètres.",
      },
      {
        type: "heading",
        content: "Nettoyage : suivre la notice de chaque élément",
      },
      {
        type: "paragraph",
        content:
          "Débranchez l’appareil avant son entretien et laissez refroidir le réservoir si nécessaire. Pour les éléments lavables, respectez les instructions concernant le savon, le rinçage et le séchage. Le masque possède sa propre notice ; les filtres et les réservoirs ne se traitent pas tous de la même façon. Utilisez le type d’eau demandé pour le réservoir exact dont vous disposez, sans dépasser le repère de remplissage.",
      },
      {
        type: "paragraph",
        content:
          "Inspectez régulièrement le circuit, le coussin du masque et le réservoir pour repérer une usure ou une fuite. Les appareils de nettoyage à l’ozone ne remplacent pas l’entretien recommandé ; ResMed indique que leur usage répété peut endommager ses machines. Ne plongez jamais le bloc électrique dans l’eau.",
      },
      {
        type: "heading",
        content: "Organiser son équipement CPAP à Agadir",
      },
      {
        type: "paragraph",
        content:
          "Préparez votre prescription, la référence du matériel si elle est indiquée et vos questions sur le masque. Pour un devis, demandez ce qui est inclus dans le prix, les conditions de livraison, la prise en main, le suivi et le remplacement des consommables. SOS Santé coordonne les demandes de matériel selon disponibilité ; l’offre et le délai sont à confirmer avant tout engagement.",
      },
      {
        type: "links",
        items: [
          {
            label: "Consulter le CPAP AirSense 11 en location à Agadir",
            href: locationRentalProductPath("resmed-airsense-s11-location", "agadir"),
          },
          {
            label: "Voir les masques CPAP du catalogue d’Agadir",
            href: venteProductPath("masques-cpap-airfit-resmed", "agadir"),
          },
          { label: "Préparer une demande de matériel", href: "/contact" },
        ],
      },
    ],
    faqs: [
      {
        question: "Peut-on choisir un CPAP uniquement pour arrêter de ronfler ?",
        answer:
          "Le ronflement ne suffit pas à déterminer le traitement. Une évaluation médicale et, si indiqué, un examen du sommeil permettent de confirmer une apnée et de choisir la prise en charge.",
      },
      {
        question: "Un appareil AutoSet règle-t-il tout automatiquement ?",
        answer:
          "L’AutoSet adapte la pression dans une plage définie par le professionnel. Le choix du mode, des limites et du masque reste individualisé et doit être suivi.",
      },
      {
        question: "Que faire si le masque fuit ou devient inconfortable ?",
        answer:
          "Faites vérifier sa taille, son positionnement et l’état du coussin. Signalez les difficultés au fournisseur et à l’équipe soignante ; ne serrez pas excessivement le harnais et ne modifiez pas seul les pressions.",
      },
      {
        question: "La PPC apporte-t-elle de l’oxygène supplémentaire ?",
        answer:
          "La PPC maintient les voies aériennes ouvertes avec de l’air sous pression. Elle ne remplit pas la même fonction qu’un concentrateur d’oxygène. Leur éventuelle association exige une prescription et un montage validé.",
      },
    ],
    sources: [
      {
        label: "NHLBI : traitements de l’apnée du sommeil",
        href: "https://www.nhlbi.nih.gov/health/sleep-apnea/treatment",
      },
      {
        label: "ResMed : AirSense 11, confort et entretien",
        href: "https://www.resmed.com/en-us/products/cpap/machines/airsense-11/",
      },
      {
        label: "ResMed : notice d’utilisation de l’AirSense 11",
        href: "https://document.resmed.com/documents/products/machine/airsense-11/user-guide/airsense11_user-guide_anz_eng.pdf",
      },
    ],
    relatedProducts: ["resmed-airsense-s11-autoset-cpap", "masques-cpap-airfit-resmed"],
  },
  {
    slug: "concentrateur-oxygene-portable-inogen-agadir",
    title: "Concentrateur d’oxygène portable Inogen à Agadir",
    excerpt:
      "Débit pulsé, autonomie réelle, batterie et sorties : les questions à vérifier avant de choisir un concentrateur portable Inogen Rove 6 à Agadir.",
    metaTitle:
      "Inogen portable à Agadir : débit pulsé et autonomie | SOS Santé",
    metaDescription:
      "Inogen Rove 6 à Agadir : comprendre le débit pulsé, préparer ses déplacements, vérifier la batterie et demander un devis selon prescription.",
    category: "Respiratoire",
    author: "SOS Santé",
    publishedAt: "2026-07-03",
    modifiedAt: "2026-11-27",
    readTime: "5 min",
    image: "/products/inogen-rove-g6-femme-domicile-v2.webp",
    alt: "Illustration d’une femme utilisant un concentrateur portable avec des lunettes nasales",
    sections: [
      {
        type: "paragraph",
        content:
          "Un concentrateur portable peut faciliter certains déplacements lorsqu’une oxygénothérapie a été prescrite. Pour choisir un Inogen à Agadir, la question essentielle est l’adéquation entre l’appareil, les besoins du patient et la durée des sorties. La légèreté ou la capacité annoncée de la batterie ne suffisent pas à elles seules.",
      },
      {
        type: "heading",
        content: "Inogen Rove 6 : comprendre le nom du modèle",
      },
      {
        type: "paragraph",
        content:
          "Le catalogue SOS Santé utilise le nom « Inogen Rove G6 ». La documentation du fabricant désigne l’appareil comme Inogen Rove 6. Avant un achat ou une location, demandez la référence exacte figurant sur l’étiquette, la notice correspondante et le type de batterie fourni. Cette vérification évite de comparer des configurations différentes sous une appellation voisine.",
      },
      {
        type: "paragraph",
        content:
          "Le Rove 6 possède six réglages de délivrance pulsée. Il fournit une dose d’oxygène lorsqu’il détecte l’inspiration, à l’aide de lunettes nasales compatibles. La pertinence de ce mode doit être évaluée pour le patient, y compris lors des activités prévues. Une prescription de débit continu ne se transpose pas automatiquement à un réglage pulsé.",
      },
      {
        type: "image",
        src: "/products/inogen-rove-g6.webp",
        alt: "Concentrateur portable Inogen présenté avec sa batterie et ses commandes",
        caption:
          "Vérifiez la référence de l’appareil et la batterie incluse dans l’offre avant de comparer les caractéristiques.",
        width: 1448,
        height: 1086,
      },
      {
        type: "tip",
        title: "Un réglage pulsé n’est pas un débit en litres par minute",
        content:
          "Le chiffre affiché sur un Rove 6 ne correspond pas à une valeur équivalente en L/min. N’essayez pas de convertir vous-même la prescription d’un concentrateur stationnaire : faites confirmer le dispositif et le réglage par le professionnel de santé.",
      },
      {
        type: "heading",
        content: "Portable et stationnaire : deux usages à comparer",
      },
      {
        type: "paragraph",
        content:
          "Un concentrateur stationnaire sert principalement à l’usage au domicile et dépend généralement du secteur. Un portable apporte une alimentation sur batterie et une mobilité différente, mais ses capacités et son mode de délivrance doivent rester compatibles avec le traitement. Les deux équipements peuvent avoir des rôles complémentaires lorsqu’ils sont prévus par l’équipe soignante.",
      },
      {
        type: "list",
        items: [
          "Pour des sorties : préciser le temps de marche, le transport et la durée totale hors domicile.",
          "Pour une utilisation pendant le sommeil : obtenir une validation médicale de l’appareil et du mode de délivrance.",
          "Pour le transport : essayer le poids de la configuration complète, avec batterie et sac.",
          "Pour l’alimentation : vérifier les chargeurs et les accessoires réellement inclus dans le devis.",
        ],
      },
      {
        type: "heading",
        content: "Autonomie : raisonner sur sa sortie réelle",
      },
      {
        type: "paragraph",
        content:
          "Le fabricant annonce jusqu’à 6 h 15 avec la batterie standard et jusqu’à 12 h 45 avec la batterie étendue, au réglage 1 et dans ses conditions d’essai. Ces maxima ne sont pas une durée garantie pour votre utilisation. L’autonomie varie notamment avec le réglage, la fréquence respiratoire, l’état de la batterie et les conditions d’utilisation.",
      },
      {
        type: "paragraph",
        content:
          "Décrivez votre trajet au fournisseur : rendez-vous, temps d’attente, retour et possibilité de recharge. Demandez une estimation correspondant au réglage prescrit et à la batterie proposée, avec une marge pour les imprévus. Une batterie supplémentaire ou un accès au secteur peut être utile selon la situation ; il faut le prévoir avant le départ.",
      },
      {
        type: "image",
        src: "/products/inogen-rove-g6-homme-domicile-v2.webp",
        alt: "Illustration d’un homme utilisant un concentrateur portable avec des lunettes nasales à domicile",
        caption:
          "L’autonomie et le mode de délivrance se vérifient pour les activités habituelles du patient. Illustration d’utilisation.",
        width: 1672,
        height: 941,
      },
      {
        type: "heading",
        content: "Préparer un déplacement depuis Agadir",
      },
      {
        type: "paragraph",
        content:
          "Avant une sortie, vérifiez la charge, les accessoires, les coordonnées du support et les consignes d’alarme. L’appareil doit rester ventilé ; une housse ou un sac ne doit pas obturer ses entrées d’air. Suivez la notice pour l’alimentation en véhicule et n’ajoutez pas d’accessoire non compatible.",
      },
      {
        type: "paragraph",
        content:
          "Pour un voyage en avion, contactez la compagnie avant de réserver. La conformité technique d’un appareil aux critères de transport aérien ne remplace pas les formalités du transporteur : documents médicaux, modèle accepté et réserve de batteries sont à confirmer pour le vol concerné. Prévoyez également l’organisation de l’oxygène à destination avec l’équipe soignante.",
      },
      {
        type: "heading",
        content: "Entretien, sécurité et solution de secours",
      },
      {
        type: "paragraph",
        content:
          "Respectez la notice pour le nettoyage et le remplacement des consommables. Le Rove 6 ne doit pas être associé à un humidificateur, un nébuliseur ou un CPAP. Maintenez l’interdiction du tabac et des flammes à proximité, et convenez d’une solution de secours avec l’équipe soignante. Un portable n’est pas un dispositif de maintien des fonctions vitales et ne remplace pas une aide médicale urgente.",
      },
      {
        type: "heading",
        content: "Les points à faire figurer dans le devis",
      },
      {
        type: "paragraph",
        content:
          "Demandez la référence, le type et le nombre de batteries, les alimentations incluses, le sac, les consommables, les conditions de garantie ou de maintenance et la disponibilité à Agadir. Si une location est proposée, faites préciser sa durée, les conditions de retour et l’éventuelle caution. SOS Santé peut coordonner la demande ; les modalités doivent être confirmées pour l’offre retenue.",
      },
      {
        type: "links",
        items: [
          {
            label: "Consulter la fiche Inogen du catalogue d’Agadir",
            href: venteProductPath("inogen-rove-g6", "agadir"),
          },
          {
            label: "Comprendre l’utilisation d’un concentrateur stationnaire",
            href: "/blog/respiratoire/concentreur-oxygene-agadir-avantages",
          },
          { label: "Demander une disponibilité à Agadir", href: "/contact" },
        ],
      },
    ],
    faqs: [
      {
        question: "Le réglage 2 d’un Inogen signifie-t-il 2 litres par minute ?",
        answer:
          "Non. Les réglages pulsés ne sont pas équivalents aux débits continus exprimés en L/min. Le professionnel de santé doit confirmer le dispositif et le réglage adaptés au patient.",
      },
      {
        question: "Peut-on utiliser un Rove 6 pendant la nuit ?",
        answer:
          "Cette utilisation doit être évaluée pour le patient par l’équipe soignante. Ne remplacez pas un appareil prescrit pour la nuit par un portable sans validation du mode pulsé et des besoins pendant le sommeil.",
      },
      {
        question: "Combien d’heures tient la batterie ?",
        answer:
          "L’autonomie dépend de la batterie, du réglage et de l’utilisation. Les maxima du fabricant sont mesurés au réglage 1 ; demandez une estimation pour votre configuration et prévoyez une marge avant chaque sortie.",
      },
      {
        question: "Peut-on brancher un masque CPAP ou un humidificateur sur le Rove 6 ?",
        answer:
          "Non. La notice du Rove 6 exclut son utilisation avec un CPAP, un humidificateur ou un nébuliseur. Utilisez uniquement les accessoires et le montage compatibles prévus par la notice et la prescription.",
      },
    ],
    sources: [
      {
        label: "Inogen : caractéristiques officielles du Rove 6 et conditions d’autonomie",
        href: "https://www.inogen.com/product/rove6-system/",
      },
      {
        label: "Inogen : notices d’utilisation du Rove 6",
        href: "https://www.inogen.com/rove6-user-manuals/",
      },
      {
        label: "Inogen : préparer le choix d’un concentrateur portable",
        href: "https://www.inogen.com/blog/what-to-look-for-in-a-portable-oxygen-concentrator-common-questions-answers/",
      },
    ],
    relatedProducts: ["inogen-rove-g6", "concentrateur-oxygene-5l", "concentrateur-5l-silencieux-nebuliseur"],
  },
];

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}
