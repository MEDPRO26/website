export type ArticlePromoId =
  | "medical-bed-rental"
  | "medical-bed-delivery"
  | "home-care-coordination"
  | "home-care-equipment"
  | "daily-home-assistance"
  | "family-respite-quote"
  | "wheelchair-rental"
  | "wheelchair-purchase"
  | "equipment-rental-options"
  | "rental-request-quote"
  | "fes-equipment-request"
  | "fes-delivery-request"
  | "bed-room-rental"
  | "bed-installation-request"
  | "mattress-air-purchase"
  | "mattress-compatibility-quote"
  | "casablanca-walker-purchase"
  | "casablanca-delivery-quote"
  | "rabat-bed-rental"
  | "rabat-rental-quote"
  | "guard-daytime-service"
  | "guard-evening-quote"
  | "marrakech-wheelchair-rental"
  | "marrakech-rental-request"
  | "assistance-daily-service"
  | "assistance-needs-quote"
  | "elderly-routine-service"
  | "elderly-schedule-quote"
  | "casa-wheelchair-rental"
  | "casa-wheelchair-access-quote"
  | "oxygen-choice-product"
  | "oxygen-choice-quote"
  | "casa-delivery-service"
  | "casa-delivery-access-quote"
  | "transfer-lift-rental"
  | "transfer-help-quote"
  | "walker-guide-purchase"
  | "walker-guide-quote"
  | "marrakech-oxygen-rental"
  | "marrakech-oxygen-install-quote"
  | "prescribed-oxygen-request"
  | "prescribed-oxygen-logistics"
  | "agadir-wheelchair-rental"
  | "agadir-wheelchair-delivery-quote"
  | "casa-bed-guide-rental"
  | "casa-bed-guide-access-quote"
  | "postop-mobility-equipment"
  | "postop-homecoming-quote"
  | "casa-homecare-service"
  | "casa-homecare-planning-quote"
  | "bed-budget-rental"
  | "bed-budget-total-quote"
  | "tanger-delivery-availability"
  | "tanger-delivery-service"
  | "national-delivery-preparation"
  | "national-delivery-address-quote"
  | "rent-buy-rental-options"
  | "rent-buy-wheelchair-purchase"
  | "bed-mattress-purchase"
  | "bed-mattress-combination-quote"
  | "bed-choice-adjustments-rental"
  | "bed-choice-room-quote"
  | "agadir-inogen-product"
  | "agadir-inogen-travel-quote"
  | "agadir-cpap-rental"
  | "agadir-cpap-fit-quote"
  | "agadir-stationary-oxygen-rental"
  | "agadir-stationary-oxygen-delivery";

export type ArticlePromoPart =
  | { type: "html"; html: string }
  | { type: "promotion"; id: ArticlePromoId };

export const ARTICLE_PROMOTIONS = {
  "medical-bed-rental": {
    image: "/blog/illustrations/lit-medicalise-location-cta.png",
    label: "Louer mon lit médicalisé",
    alt: "SOS Santé : location d’un lit médicalisé avec matelas, livraison et installation. Modèle, disponibilité et conditions à confirmer.",
    productSlug: "lit-medicalise-electrique-matelas-location",
  },
  "medical-bed-delivery": {
    image: "/blog/illustrations/livraison-installation-devis-cta.png",
    label: "Demander mon devis pour un lit médicalisé livré et installé",
    alt: "SOS Santé : préparons votre retour à domicile avec un lit médicalisé, sa livraison et son installation. Faisabilité et disponibilité à confirmer dans votre ville.",
    href: "/contact#demande-devis",
  },
  "home-care-coordination": {
    image: "/blog/illustrations/soins-domicile-coordination-cta.png",
    label: "Organiser mes soins à domicile",
    alt: "SOS Santé : des soins à domicile bien organisés, avec coordination de prestataires partenaires selon les besoins et disponibilités.",
    href: "/soins-a-domicile",
  },
  "home-care-equipment": {
    image: "/blog/illustrations/soins-domicile-materiel-cta.png",
    label: "Demander mon devis matériel",
    alt: "SOS Santé : préparer le matériel pour le retour à domicile, notamment un lit médicalisé, un fauteuil roulant et des aides à la mobilité. Modèles, livraison et disponibilité à confirmer.",
    href: "/contact#demande-devis",
  },
  "daily-home-assistance": {
    image: "/blog/illustrations/aide-domicile-quotidien-cta.png",
    label: "Trouver une aide à domicile",
    alt: "SOS Santé : une aide adaptée au quotidien pour les repas, la compagnie et l’accompagnement selon les besoins. Prestataires partenaires, selon disponibilité.",
    href: "/aide-a-domicile",
  },
  "family-respite-quote": {
    image: "/blog/illustrations/aide-domicile-relais-devis-cta.png",
    label: "Demander mon devis",
    alt: "SOS Santé : un relais pour votre proche avec une aide à domicile ou un garde-malade selon les horaires souhaités. Missions et disponibilités à confirmer.",
    href: "/contact#demande-devis",
  },
  "wheelchair-rental": {
    image: "/blog/illustrations/fauteuil-roulant-location-cta.png",
    label: "Louer mon fauteuil roulant",
    alt: "SOS Santé : location de fauteuil roulant manuel pour un besoin temporaire de mobilité. Modèle, durée et disponibilité à confirmer.",
    productSlug: "fauteuil-roulant-location",
  },
  "wheelchair-purchase": {
    image: "/blog/illustrations/fauteuil-roulant-achat-cta.png",
    label: "Acheter mon fauteuil roulant",
    alt: "SOS Santé : découvrez le fauteuil roulant manuel pliable à l’achat. Dimensions et disponibilité à confirmer.",
    saleProductSlug: "fauteuil-roulant-pliable-classique",
  },
  "equipment-rental-options": {
    image: "/blog/illustrations/materiel-medical-location-options-cta.png",
    label: "Voir le matériel à louer",
    alt: "SOS Santé : découvrez le matériel médical en location, notamment les lits médicalisés et fauteuils roulants. Modèles et disponibilité à confirmer.",
    href: "/location-materiel-medical#equipements",
  },
  "rental-request-quote": {
    image: "/blog/illustrations/materiel-medical-location-devis-cta.png",
    label: "Demander mon devis de location",
    alt: "SOS Santé : préparons votre location à domicile en précisant le matériel, la durée et la livraison. Disponibilité et conditions à confirmer.",
    href: "/contact#demande-devis",
  },
  "fes-equipment-request": {
    image: "/blog/illustrations/location-fes-materiel-cta.png",
    label: "Demander mon devis à Fès",
    alt: "SOS Santé : demande de matériel médical à Fès, notamment lit médicalisé et fauteuil roulant. Disponibilité et livraison à confirmer.",
    href: "/contact?ville=fes#demande-devis",
  },
  "fes-delivery-request": {
    image: "/blog/illustrations/location-fes-livraison-cta.png",
    label: "Vérifier ma livraison à Fès",
    alt: "SOS Santé : préparer une demande de livraison à Fès avec l’adresse, les accès et les dates souhaitées. Faisabilité et frais à confirmer.",
    href: "/contact?ville=fes#demande-devis",
  },
  "bed-room-rental": {
    image: "/blog/illustrations/installation-lit-chambre-cta.png",
    label: "Louer mon lit médicalisé",
    alt: "SOS Santé : préparez l’arrivée de votre lit médicalisé en location avec matelas. Modèle et conditions à confirmer.",
    productSlug: "lit-medicalise-electrique-matelas-location",
  },
  "bed-installation-request": {
    image: "/blog/illustrations/installation-lit-prise-en-main-cta.png",
    label: "Demander mon devis d’installation",
    alt: "SOS Santé : préparer la livraison, le montage et la prise en main d’un lit médicalisé à domicile. Prestations et frais à confirmer.",
    href: "/contact#demande-devis",
  },
  "mattress-air-purchase": {
    image: "/blog/illustrations/matelas-air-compresseur-achat-cta.png",
    label: "Acheter mon matelas",
    alt: "SOS Santé : découvrez le matelas à air avec compresseur pour le domicile. Choix à valider avec l’équipe soignante.",
    saleProductSlug: "matelas-anti-escarre-air-compresseur",
  },
  "mattress-compatibility-quote": {
    image: "/blog/illustrations/matelas-dimensions-devis-cta.png",
    label: "Demander mon devis matelas",
    alt: "SOS Santé : préparez votre demande de matelas en précisant le lit, les dimensions et les accessoires. Modèle et disponibilité à confirmer.",
    href: "/contact#demande-devis",
  },
  "casablanca-walker-purchase": {
    image: "/blog/illustrations/casablanca-deambulateur-achat-cta.png",
    label: "Acheter mon déambulateur",
    alt: "SOS Santé : découvrez le déambulateur pliable à roues pour votre proche à Casablanca. Adaptation et disponibilité à confirmer.",
    href: "/vente-de-materiel-medical-casablanca/produits/deambulateur-pliable-roues-casablanca",
  },
  "casablanca-delivery-quote": {
    image: "/blog/illustrations/casablanca-livraison-devis-cta.png",
    label: "Demander mon devis à Casablanca",
    alt: "SOS Santé : préparez une demande de livraison de matériel à Casablanca avec le matériel, l’adresse et les accès. Créneau et frais à confirmer.",
    href: "/contact?ville=casablanca#demande-devis",
  },
  "rabat-bed-rental": {
    image: "/blog/illustrations/rabat-lit-location-arche-cta.png",
    label: "Louer mon lit à Rabat",
    alt: "SOS Santé : un lit médicalisé en location à Rabat pour préparer le retour à domicile. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-rabat/produits/lit-medicalise-electrique-matelas-location-rabat",
  },
  "rabat-rental-quote": {
    image: "/blog/illustrations/rabat-location-devis-ruban-cta.png",
    label: "Demander mon devis à Rabat",
    alt: "SOS Santé : préparez votre location à Rabat en précisant le matériel, la durée et les accès au logement. Devis et créneau à confirmer.",
    href: "/contact?ville=rabat#demande-devis",
  },
  "guard-daytime-service": {
    image: "/blog/illustrations/garde-malade-jour-service-cta.png",
    label: "Trouver un garde-malade",
    alt: "SOS Santé : un relais pour votre proche à domicile, avec présence et accompagnement au quotidien. Missions et disponibilité à confirmer.",
    href: "/aide-a-domicile#garde-malade",
  },
  "guard-evening-quote": {
    image: "/blog/illustrations/garde-malade-soir-devis-cta.png",
    label: "Demander mon devis d’accompagnement",
    alt: "SOS Santé : organisez une présence de jour ou de nuit en précisant la ville, les horaires et les besoins. Prestataire et créneaux à confirmer.",
    href: "/contact#demande-devis",
  },
  "marrakech-wheelchair-rental": {
    image: "/blog/illustrations/marrakech-fauteuil-location-cta.png",
    label: "Louer mon fauteuil à Marrakech",
    alt: "SOS Santé : un fauteuil roulant à louer à Marrakech pour un besoin temporaire de mobilité. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-marrakech/produits/fauteuil-roulant-location-marrakech",
  },
  "marrakech-rental-request": {
    image: "/blog/illustrations/marrakech-acces-devis-cta.png",
    label: "Demander mon devis à Marrakech",
    alt: "SOS Santé : préparez votre location à Marrakech en précisant le matériel, la durée et la livraison. Accès, frais et créneau à confirmer.",
    href: "/contact?ville=marrakech#demande-devis",
  },
  "assistance-daily-service": {
    image: "/blog/illustrations/aide-garde-quotidien-service-cta.png",
    label: "Trouver mon aide à domicile",
    alt: "SOS Santé : une aide pour les gestes du quotidien, les repas, la compagnie et l’accompagnement. Missions et disponibilité à confirmer.",
    href: "/aide-a-domicile",
  },
  "assistance-needs-quote": {
    image: "/blog/illustrations/aide-garde-relais-devis-cta.png",
    label: "Demander mon devis d’aide à domicile",
    alt: "SOS Santé : précisez les missions, les horaires et la ville pour préparer un relais adapté aux besoins de votre proche. Prestataire et modalités à confirmer.",
    href: "/contact#demande-devis",
  },
  "elderly-routine-service": {
    image: "/blog/illustrations/aide-personne-agee-habitudes-service-cta.png",
    label: "Organiser l’aide de mon proche",
    alt: "SOS Santé : une aide qui respecte les habitudes de votre proche, pour la compagnie, les courses et les gestes du quotidien. Missions et disponibilité à confirmer.",
    href: "/aide-a-domicile",
  },
  "elderly-schedule-quote": {
    image: "/blog/illustrations/aide-personne-agee-relais-devis-cta.png",
    label: "Demander mon devis d’aide",
    alt: "SOS Santé : préparez les horaires et les relais de l’aide à domicile en précisant la ville, la fréquence et les besoins. Prestataire et modalités à confirmer.",
    href: "/contact#demande-devis",
  },
  "casa-wheelchair-rental": {
    image: "/blog/illustrations/casablanca-fauteuil-location-cta.png",
    label: "Louer mon fauteuil à Casablanca",
    alt: "SOS Santé : un fauteuil roulant à louer à Casablanca, avec usage, dimensions et durée à préciser. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-casablanca/produits/fauteuil-roulant-location-casablanca",
  },
  "casa-wheelchair-access-quote": {
    image: "/blog/illustrations/casablanca-fauteuil-acces-devis-cta.png",
    label: "Demander mon devis fauteuil",
    alt: "SOS Santé : préparez l’arrivée de votre fauteuil avec les dates, l’adresse et les accès. Livraison et frais à confirmer à Casablanca.",
    href: "/contact?ville=casablanca#demande-devis",
  },
  "oxygen-choice-product": {
    image: "/blog/illustrations/choix-oxygene-appareil-cta.png",
    label: "Voir le concentrateur 5 L",
    alt: "SOS Santé : Un concentrateur selon votre prescription. Modèle et accessoires à faire valider. Compatibilité médicale et disponibilité à confirmer.",
    saleProductSlug: "concentrateur-oxygene-5l",
  },
  "oxygen-choice-quote": {
    image: "/blog/illustrations/choix-oxygene-prescription-devis-cta.png",
    label: "Demander mon devis oxygène",
    alt: "SOS Santé : Préparez votre demande d’équipement. Prescription, logement et accessoires. Sur prescription. Modèle et livraison à confirmer.",
    href: "/contact#demande-devis",
  },
  "casa-delivery-service": {
    image: "/blog/illustrations/casablanca-livraison-service-cta.png",
    label: "Organiser ma livraison",
    alt: "SOS Santé : Votre matériel, livré à Casablanca. Accès et installation à préparer ensemble. Prestations, frais et créneau à confirmer.",
    href: "/livraison-materiel-medical-domicile",
  },
  "casa-delivery-access-quote": {
    image: "/blog/illustrations/casablanca-livraison-acces-devis-cta.png",
    label: "Mon devis livraison à Casablanca",
    alt: "SOS Santé : Anticipez les accès de votre logement. Étage, ascenseur et adresse à préciser. Faisabilité et disponibilité à confirmer.",
    href: "/contact?ville=casablanca#demande-devis",
  },
  "transfer-lift-rental": {
    image: "/blog/illustrations/transfert-leve-personne-location-cta.png",
    label: "Voir le lève-personne à louer",
    alt: "SOS Santé : Un lève-personne pour votre domicile. Choix et utilisation à valider avec un professionnel. Modèle, compatibilité et disponibilité à confirmer.",
    productSlug: "leve-personne-electrique-location",
  },
  "transfer-help-quote": {
    image: "/blog/illustrations/transfert-aide-evaluation-devis-cta.png",
    label: "Demander mon devis d’accompagnement",
    alt: "SOS Santé : Du matériel et de l’aide à coordonner. Décrivez les besoins et l’espace disponible. Évaluation du besoin et disponibilités à confirmer.",
    href: "/contact#demande-devis",
  },
  "walker-guide-purchase": {
    image: "/blog/illustrations/deambulateur-modele-achat-cta.png",
    label: "Acheter mon déambulateur",
    alt: "SOS Santé : Trouvez votre déambulateur. Hauteur, appuis et passages à vérifier. Choix à valider selon vos besoins. Stock à confirmer.",
    saleProductSlug: "deambulateur-pliable-roues",
  },
  "walker-guide-quote": {
    image: "/blog/illustrations/deambulateur-choix-devis-cta.png",
    label: "Demander mon devis mobilité",
    alt: "SOS Santé : Un conseil pour préparer votre demande. Usage, dimensions et ville à préciser. Modèle et disponibilité à confirmer.",
    href: "/contact#demande-devis",
  },
  "marrakech-oxygen-rental": {
    image: "/blog/illustrations/marrakech-oxygene-location-cta.png",
    label: "Voir le concentrateur à louer",
    alt: "SOS Santé : Votre concentrateur en location à Marrakech. Un équipement compatible avec la prescription. Sur prescription. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-marrakech/produits/concentrateur-oxygene-5l-nebuliseur-location-marrakech",
  },
  "marrakech-oxygen-install-quote": {
    image: "/blog/illustrations/marrakech-oxygene-installation-devis-cta.png",
    label: "Mon devis oxygène à Marrakech",
    alt: "SOS Santé : Préparez l’installation à Marrakech. Adresse, alimentation et accès à préciser. Prescription requise. Livraison et frais à confirmer.",
    href: "/contact?ville=marrakech#demande-devis",
  },
  "prescribed-oxygen-request": {
    image: "/blog/illustrations/oxygene-prescrit-demande-cta.png",
    label: "Préparer ma demande prescrite",
    alt: "SOS Santé : Déjà une prescription d’oxygène ?. Préparez une demande de matériel compatible. Après avis médical. Ce service ne remplace pas les urgences.",
    href: "/contact#demande-devis",
  },
  "prescribed-oxygen-logistics": {
    image: "/blog/illustrations/oxygene-prescrit-logistique-devis-cta.png",
    label: "Demander un devis matériel",
    alt: "SOS Santé : Organisez le matériel prescrit. Modèle, accessoires et livraison à confirmer. Sur prescription uniquement. Pas de prise en charge urgente.",
    href: "/contact#demande-devis",
  },
  "agadir-wheelchair-rental": {
    image: "/blog/illustrations/agadir-fauteuil-location-cta.png",
    label: "Louer mon fauteuil à Agadir",
    alt: "SOS Santé : Un fauteuil roulant à louer à Agadir. Usage, dimensions et durée à préciser. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-agadir/produits/fauteuil-roulant-location-agadir",
  },
  "agadir-wheelchair-delivery-quote": {
    image: "/blog/illustrations/agadir-fauteuil-livraison-devis-cta.png",
    label: "Mon devis fauteuil à Agadir",
    alt: "SOS Santé : Préparez la réception à Agadir. Adresse, étage et dates à partager. Créneau, livraison et frais à confirmer.",
    href: "/contact?ville=agadir#demande-devis",
  },
  "casa-bed-guide-rental": {
    image: "/blog/illustrations/casablanca-lit-guide-location-cta.png",
    label: "Louer mon lit à Casablanca",
    alt: "SOS Santé : Votre lit médicalisé en location. À Casablanca, préparez le retour à domicile. Modèle, matelas et disponibilité à confirmer.",
    href: "/location-materiel-medical-casablanca/produits/lit-medicalise-electrique-matelas-location-casablanca",
  },
  "casa-bed-guide-access-quote": {
    image: "/blog/illustrations/casablanca-lit-guide-installation-devis-cta.png",
    label: "Mon devis lit et installation",
    alt: "SOS Santé : La place du lit se prépare aussi. Pièce, passages et étage à préciser. Accès, livraison et frais à confirmer à Casablanca.",
    href: "/contact?ville=casablanca#demande-devis",
  },
  "postop-mobility-equipment": {
    image: "/blog/illustrations/apres-operation-mobilite-materiel-cta.png",
    label: "Voir le matériel à louer",
    alt: "SOS Santé : Préparez le matériel du retour à domicile. Selon les recommandations de l’équipe soignante. Équipements et disponibilité à confirmer.",
    href: "/location-materiel-medical",
  },
  "postop-homecoming-quote": {
    image: "/blog/illustrations/apres-operation-retour-devis-cta.png",
    label: "Demander mon devis de retour",
    alt: "SOS Santé : Un retour à domicile à organiser ensemble. Liste du matériel, dates et accès. Besoins à valider avec l’équipe soignante.",
    href: "/contact#demande-devis",
  },
  "casa-homecare-service": {
    image: "/blog/illustrations/casablanca-soins-coordination-service-cta.png",
    label: "Découvrir les soins infirmiers",
    alt: "SOS Santé : Des soins à domicile à coordonner. À Casablanca, précisez les besoins et les horaires. Prestataires partenaires, selon disponibilité.",
    href: "/services/soins-infirmiers-a-domicile-casablanca",
  },
  "casa-homecare-planning-quote": {
    image: "/blog/illustrations/casablanca-soins-planning-devis-cta.png",
    label: "Mon devis soins à Casablanca",
    alt: "SOS Santé : Préparez les passages à domicile. Intervenants, fréquence et adresse à préciser. Organisation et tarifs à confirmer avec les prestataires.",
    href: "/contact?ville=casablanca#demande-devis",
  },
  "bed-budget-rental": {
    image: "/blog/illustrations/budget-lit-location-cta.png",
    label: "Voir le lit en location",
    alt: "SOS Santé : Un lit médicalisé à louer. Comparez le matériel et les prestations incluses. Matelas, durée et tarif à confirmer dans le devis.",
    productSlug: "lit-medicalise-electrique-matelas-location",
  },
  "bed-budget-total-quote": {
    image: "/blog/illustrations/budget-lit-devis-detaille-cta.png",
    label: "Demander mon devis lit",
    alt: "SOS Santé : Un devis qui détaille votre budget. Lit, matelas, accessoires et livraison. Tarifs et conditions à confirmer selon votre ville.",
    href: "/contact#demande-devis",
  },
  "tanger-delivery-availability": {
    image: "/blog/illustrations/tanger-livraison-disponibilite-cta.png",
    label: "Vérifier ma livraison à Tanger",
    alt: "SOS Santé : Votre livraison à Tanger se prépare. Adresse, accès et date souhaitée à préciser. Disponibilité, frais et créneau à confirmer.",
    href: "/contact?ville=tanger#demande-devis",
  },
  "tanger-delivery-service": {
    image: "/blog/illustrations/tanger-livraison-organisation-service-cta.png",
    label: "Découvrir la livraison à domicile",
    alt: "SOS Santé : Anticipez la réception du matériel. Transport, installation et présence d’un proche. Prestations et délais confirmés sur demande.",
    href: "/livraison-materiel-medical-domicile",
  },
  "national-delivery-preparation": {
    image: "/blog/illustrations/livraison-domicile-preparation-service-cta.png",
    label: "Organiser ma livraison à domicile",
    alt: "SOS Santé : Préparez l’arrivée de votre matériel. Des informations claires pour organiser la livraison. Accès, prestations et disponibilité à confirmer.",
    href: "/livraison-materiel-medical-domicile",
  },
  "national-delivery-address-quote": {
    image: "/blog/illustrations/livraison-domicile-adresse-devis-cta.png",
    label: "Demander mon devis livraison",
    alt: "SOS Santé : Une demande prête pour votre logement. Ville, étage, passages et réception. Frais et créneau à confirmer selon votre adresse.",
    href: "/contact#demande-devis",
  },
  "rent-buy-rental-options": {
    image: "/blog/illustrations/louer-acheter-options-location-cta.png",
    label: "Voir le matériel à louer",
    alt: "SOS Santé : Comparez vos options de location. Durée, entretien et prestations à préciser. Conditions et disponibilité à confirmer.",
    href: "/location-materiel-medical",
  },
  "rent-buy-wheelchair-purchase": {
    image: "/blog/illustrations/louer-acheter-fauteuil-achat-cta.png",
    label: "Voir le fauteuil à acheter",
    alt: "SOS Santé : Un fauteuil à acheter pour votre quotidien. Usage, dimensions et entretien à comparer. Modèle adapté et stock à confirmer.",
    saleProductSlug: "fauteuil-roulant-pliable-classique",
  },
  "bed-mattress-purchase": {
    image: "/blog/illustrations/lit-matelas-compatibilite-achat-cta.png",
    label: "Voir le matelas à air",
    alt: "SOS Santé : Un matelas à choisir avec l’équipe soignante. Compatibilité, dimensions et besoins à vérifier. Modèle et disponibilité à confirmer.",
    saleProductSlug: "matelas-anti-escarre-air-compresseur",
  },
  "bed-mattress-combination-quote": {
    image: "/blog/illustrations/lit-matelas-ensemble-devis-cta.png",
    label: "Demander mon devis équipement",
    alt: "SOS Santé : Lit et matelas : préparez votre demande. Décrivez le couchage et les besoins de votre proche. Choix à valider avec l’équipe soignante.",
    href: "/contact#demande-devis",
  },
  "bed-choice-adjustments-rental": {
    image: "/blog/illustrations/choisir-lit-reglages-location-cta.png",
    label: "Voir mon lit médicalisé",
    alt: "SOS Santé : Découvrez le lit médicalisé à louer. Dimensions, réglages et accessoires à vérifier. Modèle, matelas et livraison à confirmer.",
    productSlug: "lit-medicalise-electrique-matelas-location",
  },
  "bed-choice-room-quote": {
    image: "/blog/illustrations/choisir-lit-piece-devis-cta.png",
    label: "Demander mon devis personnalisé",
    alt: "SOS Santé : Un lit qui répond à votre demande. Mesures, accès et accessoires à préciser. Besoins à confirmer avec le professionnel qui vous suit.",
    href: "/contact#demande-devis",
  },
  "agadir-inogen-product": {
    image: "/blog/illustrations/agadir-inogen-portable-achat-cta.png",
    label: "Voir l’Inogen à acheter",
    alt: "SOS Santé : Découvrez l’Inogen portable à Agadir. Prescription, batterie et usage à faire valider. Sur prescription. Référence et disponibilité à confirmer.",
    href: "/vente-de-materiel-medical-agadir/produits/inogen-rove-g6-agadir",
  },
  "agadir-inogen-travel-quote": {
    image: "/blog/illustrations/agadir-inogen-sorties-devis-cta.png",
    label: "Mon devis Inogen à Agadir",
    alt: "SOS Santé : Préparez votre demande de portable. Batterie, accessoires et déplacements à préciser. Sur prescription. Compatibilité et modalités à confirmer.",
    href: "/contact?ville=agadir#demande-devis",
  },
  "agadir-cpap-rental": {
    image: "/blog/illustrations/agadir-cpap-airsense-location-cta.png",
    label: "Voir le CPAP AirSense 11 à louer",
    alt: "SOS Santé : Votre CPAP en location à Agadir. Appareil et accessoires selon la prescription. Prescription requise. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-agadir/produits/resmed-airsense-s11-location-agadir",
  },
  "agadir-cpap-fit-quote": {
    image: "/blog/illustrations/agadir-cpap-masque-devis-cta.png",
    label: "Mon devis CPAP à Agadir",
    alt: "SOS Santé : Préparez votre équipement CPAP. Masque, circuit et accompagnement à préciser. Choix et réglages à valider avec l’équipe soignante.",
    href: "/contact?ville=agadir#demande-devis",
  },
  "agadir-stationary-oxygen-rental": {
    image: "/blog/illustrations/agadir-oxygene-fixe-location-cta.png",
    label: "Voir le concentrateur en location",
    alt: "SOS Santé : Un concentrateur à louer à Agadir. Un modèle compatible avec votre prescription. Sur prescription. Modèle et disponibilité à confirmer.",
    href: "/location-materiel-medical-agadir/produits/concentrateur-oxygene-5l-nebuliseur-location-agadir",
  },
  "agadir-stationary-oxygen-delivery": {
    image: "/blog/illustrations/agadir-oxygene-mise-service-devis-cta.png",
    label: "Mon devis oxygène à Agadir",
    alt: "SOS Santé : Organisez la mise à disposition à Agadir. Installation, accessoires et suivi technique. Prescription requise. Livraison et modalités à confirmer.",
    href: "/contact?ville=agadir#demande-devis",
  },
} as const;

const ARTICLE_PROMO_ANCHORS: Partial<Record<string, { heading: RegExp; id: ArticlePromoId }[]>> = {
  "budget-lit-medicalise-domicile": [
    { heading: /^Estimation des coûts associés/iu, id: "bed-budget-rental" },
    { heading: /^Les points à confirmer avant/iu, id: "bed-budget-total-quote" },
  ],
  "delai-livraison-materiel-medical-tanger": [
    { heading: /^Comment SOS Santé Maroc facilite/iu, id: "tanger-delivery-availability" },
    { heading: /^Préparer votre livraison à Tanger/iu, id: "tanger-delivery-service" },
  ],
  "organiser-livraison-materiel-medical-domicile": [
    { heading: /^Comment fonctionne la livraison de matériel/iu, id: "national-delivery-preparation" },
    { heading: /^Pratiques recommandées pour une livraison/iu, id: "national-delivery-address-quote" },
  ],
  "louer-ou-acheter-materiel-medical": [
    { heading: /^Comment déterminer le meilleur choix/iu, id: "rent-buy-rental-options" },
    { heading: /^Les points à confirmer avant/iu, id: "rent-buy-wheelchair-purchase" },
  ],
  "lit-medicalise-ou-matelas-anti-escarres": [
    { heading: /^Comparaison entre lit médicalisé/iu, id: "bed-mattress-purchase" },
    { heading: /^Comment SOS Santé Maroc facilite/iu, id: "bed-mattress-combination-quote" },
  ],
  "comment-choisir-lit-medicalise-domicile": [
    { heading: /^Comparer la location et l’achat/iu, id: "bed-choice-adjustments-rental" },
    { heading: /^La liste à vérifier avant/iu, id: "bed-choice-room-quote" },
  ],
  "concentrateur-oxygene-portable-inogen-agadir": [
    { heading: /^Autonomie : raisonner sur sa sortie/iu, id: "agadir-inogen-product" },
    { heading: /^Les points à faire figurer dans le devis/iu, id: "agadir-inogen-travel-quote" },
  ],
  "appareil-cpap-apnee-sommeil-agadir": [
    { heading: /^Les premières nuits et le suivi/iu, id: "agadir-cpap-rental" },
    { heading: /^Organiser son équipement CPAP/iu, id: "agadir-cpap-fit-quote" },
  ],
  "concentreur-oxygene-agadir-avantages": [
    { heading: /^Demander un devis de location à Agadir/iu, id: "agadir-stationary-oxygen-rental" },
    { heading: /^Les informations à confirmer avant la livraison/iu, id: "agadir-stationary-oxygen-delivery" },
  ],
  "comment-choisir-concentrateur-oxygene": [
    { heading: /^Location ou achat au Maroc/iu, id: "oxygen-choice-product" },
    { heading: /^Livraison, installation et sécurité/iu, id: "oxygen-choice-quote" },
  ],
  "livraison-installation-materiel-medical-casablanca": [
    { heading: /^Comment SOS Santé Maroc organise la livraison/iu, id: "casa-delivery-service" },
    { heading: /^Délais, quartiers et frais/iu, id: "casa-delivery-access-quote" },
  ],
  "aider-transfert-personne-mobilite-reduite": [
    { heading: /^Lève-personne et matelas/iu, id: "transfer-lift-rental" },
    { heading: /^Comment SOS Santé Maroc coordonne/iu, id: "transfer-help-quote" },
  ],
  "deambulateur-a-domicile": [
    { heading: /^Comment choisir le Déambulateur/iu, id: "walker-guide-purchase" },
    { heading: /^Les points à confirmer avant/iu, id: "walker-guide-quote" },
  ],
  "louer-concentrateur-oxygene-marrakech": [
    { heading: /^Concentrateur 5 L, 10 L ou portable/iu, id: "marrakech-oxygen-rental" },
    { heading: /^Comment se passent la livraison/iu, id: "marrakech-oxygen-install-quote" },
  ],
  "augmenter-taux-oxygene-sang-maison": [
    { heading: /^Si de l’oxygène vous a déjà été prescrit/iu, id: "prescribed-oxygen-request" },
    { heading: /^Préparer une demande de matériel après/iu, id: "prescribed-oxygen-logistics" },
  ],
  "fauteuil-roulant-agadir-domicile": [
    { heading: /^Comment louer un fauteuil roulant avec/iu, id: "agadir-wheelchair-rental" },
    { heading: /^Livraison et installation de votre fauteuil/iu, id: "agadir-wheelchair-delivery-quote" },
  ],
  "louer-lit-medicalise-casablanca-guide": [
    { heading: /^Le processus de location/iu, id: "casa-bed-guide-rental" },
    { heading: /^Livraison et installation du lit/iu, id: "casa-bed-guide-access-quote" },
  ],
  "materiel-medical-apres-operation": [
    { heading: /^Comment louer ou acheter du matériel/iu, id: "postop-mobility-equipment" },
    { heading: /^Étapes pratiques pour un retour/iu, id: "postop-homecoming-quote" },
  ],
  "organiser-soins-domicile-casablanca": [
    { heading: /^Comment choisir le bon matériel/iu, id: "casa-homecare-service" },
    { heading: /^Le processus d/iu, id: "casa-homecare-planning-quote" },
  ],
  "quand-louer-fauteuil-roulant-casablanca": [
    { heading: /^Louer ou acheter un fauteuil roulant/iu, id: "casa-wheelchair-rental" },
    { heading: /^Que vérifier au domicile et dans le devis/iu, id: "casa-wheelchair-access-quote" },
  ],
  "organiser-aide-domicile-personne-agee": [
    { heading: /^Étape 2\s*:/iu, id: "elderly-routine-service" },
    { heading: /^Quel budget prévoir pour une aide à domicile/iu, id: "elderly-schedule-quote" },
  ],
  "difference-aide-a-domicile-garde-malade": [
    { heading: /^Que fait une aide à domicile au quotidien/iu, id: "assistance-daily-service" },
    { heading: /^Quels tarifs prévoir pour une aide à domicile/iu, id: "assistance-needs-quote" },
  ],
  "location-materiel-medical-marrakech-familles": [
    { heading: /^Comment organiser une location avec SOS Santé Maroc/iu, id: "marrakech-wheelchair-rental" },
    { heading: /^Livraison et installation à Marrakech/iu, id: "marrakech-rental-request" },
  ],
  "quand-faire-appel-garde-malade": [
    { heading: /^Garde-malade, aide à domicile ou aide-soignant/iu, id: "guard-daytime-service" },
    { heading: /^Comment choisir une garde-malade/iu, id: "guard-evening-quote" },
  ],
  "ou-louer-materiel-medical-rabat": [
    { heading: /^Quand louer plutôt qu[’']acheter/iu, id: "rabat-bed-rental" },
    { heading: /^Livraison et installation à domicile à Rabat/iu, id: "rabat-rental-quote" },
  ],
  "materiel-medical-casablanca-familles": [
    { heading: /^Location ou vente de matériel médical à Casablanca/iu, id: "casablanca-walker-purchase" },
    { heading: /^Livraison et installation à Casablanca/iu, id: "casablanca-delivery-quote" },
  ],
  "quelles-dimensions-lit-medicalise-adapte": [
    { heading: /^Dimensions d[’']un lit médicalisé/iu, id: "medical-bed-rental" },
    { heading: /^Matelas, hauteur réglable et accessoires/iu, id: "medical-bed-delivery" },
  ],
  "etapes-organiser-soins-domicile": [
    { heading: /^3\.\s*Clarifier les missions/iu, id: "home-care-coordination" },
    { heading: /^6\.\s*Confirmer le devis/iu, id: "home-care-equipment" },
  ],
  "comment-evaluer-besoins-aide-domicile": [
    { heading: /^3\.\s*Choisir entre aide à domicile/iu, id: "daily-home-assistance" },
    { heading: /^6\.\s*Préparer une demande précise/iu, id: "family-respite-quote" },
  ],
  "fauteuil-roulant-adapte": [
    { heading: /^Vérifier l[’']assise/iu, id: "wheelchair-rental" },
    { heading: /^Les informations à transmettre/iu, id: "wheelchair-purchase" },
  ],
  "location-materiel-medical": [
    { heading: /^Quel matériel médical peut-on demander/iu, id: "equipment-rental-options" },
    { heading: /^Comment SOS Santé Maroc accompagne/iu, id: "rental-request-quote" },
  ],
  "location-materiel-medical-fes": [
    { heading: /^Comment choisir un équipement adapté/iu, id: "fes-equipment-request" },
    { heading: /^Prix de location à Fès/iu, id: "fes-delivery-request" },
  ],
  "installer-lit-medicalise-maison": [
    { heading: /^Étape 2\s*:/iu, id: "bed-room-rental" },
    { heading: /^Étape 4\s*:/iu, id: "bed-installation-request" },
  ],
  "comment-choisir-matelas-anti-escarres": [
    { heading: /^Mousse, air ou surmatelas/iu, id: "mattress-air-purchase" },
    { heading: /^Livraison et installation\s*:/iu, id: "mattress-compatibility-quote" },
  ],
};

export function articlePromoForHeading(heading: string, slug: string): ArticlePromoId | undefined {
  return ARTICLE_PROMO_ANCHORS[slug]?.find((anchor) => anchor.heading.test(heading))?.id;
}

// Only configured articles receive banners. Preserve all source text and insert
// between existing sections, never inside a paragraph, list or table.
export function articlePromoParts(html: string, slug: string): ArticlePromoPart[] {
  const anchors = ARTICLE_PROMO_ANCHORS[slug];
  if (!anchors) return [{ type: "html", html }];
  const insertions: { index: number; id: ArticlePromoId }[] = [];
  for (const match of html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)) {
    const text = match[1].replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
    const anchor = anchors.find((item) => item.heading.test(text));
    if (anchor && !insertions.some((item) => item.id === anchor.id)) {
      insertions.push({ index: match.index!, id: anchor.id });
    }
  }
  if (!insertions.length) return [{ type: "html", html }];
  const parts: ArticlePromoPart[] = [];
  let cursor = 0;
  for (const insertion of insertions) {
    parts.push({ type: "html", html: html.slice(cursor, insertion.index) });
    parts.push({ type: "promotion", id: insertion.id });
    cursor = insertion.index;
  }
  parts.push({ type: "html", html: html.slice(cursor) });
  return parts;
}
