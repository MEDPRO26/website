import { BLOG_IMAGE_ALTS, BLOG_INLINE_IMAGES } from "./blog-media";

function illustration(slug: string, index: number) {
  const src = BLOG_INLINE_IMAGES[slug]?.[index];
  if (!src) return "";
  return `<figure><img src="${src}" alt="${BLOG_IMAGE_ALTS[src]}" loading="lazy" decoding="async"></figure>`;
}

export const MERGED_BLOG_GUIDES: Record<string, {
  html: string;
  faqs: { question: string; answer: string }[];
}> = {
  "comment-choisir-lit-medicalise-domicile": {
    html: `
<p>Pour choisir un lit médicalisé à domicile, partez de l’autonomie de votre proche, des recommandations de l’équipe soignante et des contraintes de la chambre. Comparez ensuite les réglages, le matelas et le coût total. Pendant une convalescence, prévoyez aussi la possibilité de prolonger la location ou de réévaluer l’équipement si les besoins évoluent.</p>
<h2>Préciser le besoin avant de comparer les lits</h2>
<p>Le point de départ est la vie quotidienne : votre proche peut-il se lever, s’asseoir et changer de position ? Une aide intervient-elle plusieurs fois par jour ? Notez les difficultés observées et les recommandations reçues. Un lit médicalisé n’est pas automatiquement nécessaire après chaque opération ; les besoins particuliers doivent être évalués par le professionnel qui suit la personne.</p>
<p>Préparez la durée envisagée, les caractéristiques utiles à communiquer au fournisseur et les contraintes de manipulation. Pour une convalescence temporaire, demandez dès le départ ce qui se passe si la récupération prend plus de temps. Pour un besoin durable, comparez les conditions d’entretien et d’assistance en plus du prix.</p>
${illustration("comment-choisir-lit-medicalise-domicile", 0)}
<h2>Comparer les réglages du modèle proposé</h2>
<p>Un lit manuel et un lit électrique ne se manipulent pas de la même manière. Demandez une démonstration des commandes et vérifiez les fonctions réellement présentes sur la référence proposée. La hauteur variable, le relève-buste et le relève-jambes ne doivent pas être supposés à partir d’une photo ou d’une appellation commerciale.</p>
<table><thead><tr><th>Point à examiner</th><th>Question à poser</th></tr></thead><tbody>
<tr><td>Réglages</td><td>Quelles parties du lit se règlent et par quelle commande ?</td></tr>
<tr><td>Hauteur</td><td>Quelles sont les positions possibles et correspondent-elles à l’accompagnement prévu ?</td></tr>
<tr><td>Charge admissible</td><td>Quelle limite figure dans la notice du modèle exact ?</td></tr>
<tr><td>Alimentation</td><td>Quelles consignes appliquer et quelles fonctions restent possibles en cas de panne ?</td></tr>
<tr><td>Accessoires</td><td>Les accessoires proposés sont-ils compatibles avec ce lit et ce matelas ?</td></tr>
</tbody></table>
<h2>Mesurer le couchage, le cadre et les passages</h2>
<p>La taille du matelas ne représente pas l’encombrement complet du lit. Vérifiez le cadre, les panneaux, les roulettes et les accessoires. Mesurez les portes, les couloirs, l’ascenseur éventuel et l’espace de circulation autour du couchage. Signalez les marches et l’étage avant la confirmation du transport.</p>
<p>L’aidant doit pouvoir circuler et intervenir sans déplacer constamment les meubles. Déterminez aussi l’emplacement du fauteuil, de la table de lit et des autres équipements. Le fournisseur doit confirmer les dimensions et la faisabilité de l’accès ; une mesure générale trouvée en ligne ne remplace pas la fiche du modèle.</p>
<h2>Vérifier le matelas et les accessoires avec l’équipe soignante</h2>
<p>Le matelas doit correspondre aux dimensions et aux articulations du lit. Demandez les conditions de nettoyage, l’état de la housse et les caractéristiques du support fourni. Si votre proche bouge peu ou présente un risque d’escarres, faites évaluer la solution par l’équipe soignante. Un matelas ne remplace pas les autres mesures de prévention prescrites.</p>
<p>Les barrières, la potence ou les autres aides ne s’ajoutent pas automatiquement. Demandez si elles conviennent à la situation de la personne et si elles sont compatibles avec l’ensemble lit-matelas. Les risques liés à l’utilisation des barrières doivent faire l’objet d’une évaluation adaptée.</p>
${illustration("comment-choisir-lit-medicalise-convalescence", 1)}
<h2>Prévoir une installation sûre et une prise en main</h2>
<p>À la livraison, vérifiez le modèle et les accessoires avec le devis. Faites expliquer l’immobilisation du lit, les commandes, le passage des câbles et les consignes de la notice. Ne supposez pas qu’un lit électrique possède une batterie ou une fonction de secours : faites préciser la procédure applicable à cette référence.</p>
<p>Demandez aussi les modalités de nettoyage, de contrôle et d’entretien du matériel loué. Gardez la notice et le contact d’assistance accessibles. Une panne, un réglage qui ne fonctionne plus ou un accessoire abîmé doit être signalé ; n’effectuez pas de modification artisanale.</p>
<h2>Comparer la location et l’achat pendant la convalescence</h2>
<p>Pour comparer les formules, additionnez le coût du lit, du matelas, des accessoires, du transport, de l’installation et de la reprise. Précisez la durée minimale, la caution éventuelle et les conditions de prolongation. Pour un achat, demandez la garantie et l’organisation de l’entretien.</p>
<p>Faites confirmer toute prise en charge éventuelle auprès de l’organisme concerné et les justificatifs nécessaires. Aucun remboursement ni prix universel ne doit être déduit d’un exemple de devis. Une proposition utile correspond au modèle et aux prestations dont votre famille a besoin.</p>
<h2>La liste à vérifier avant de confirmer</h2>
<ul><li>Modèle exact, fonctions disponibles et charge admissible.</li><li>Compatibilité du matelas et des accessoires retenus.</li><li>Mesures de la chambre et accès pour la livraison.</li><li>Prix total, durée, caution et modalités de prolongation.</li><li>Démonstration, notice, contact d’assistance et procédure en cas de panne.</li><li>Conditions de reprise à la fin de la location.</li></ul>
<p>SOS Santé reçoit votre demande et vérifie les possibilités selon le matériel, la ville et la disponibilité. Pour une offre concrète, indiquez l’adresse, les accès, la date souhaitée et les caractéristiques nécessaires. Confirmez chaque prestation avant d’organiser le retour de votre proche.</p>`,
    faqs: [
      { question: "Un lit médicalisé est-il nécessaire après chaque opération ?", answer: "Non. Le besoin dépend de l’autonomie, de l’accompagnement et des recommandations de l’équipe soignante. La décision ne se prend pas sur le seul fait d’être en convalescence." },
      { question: "Faut-il choisir un lit manuel ou électrique ?", answer: "Comparez les manipulations nécessaires, les capacités de la personne et de l’aidant, puis les fonctions et les contraintes du modèle proposé. Demandez une démonstration avant de confirmer." },
      { question: "Le matelas est-il toujours compris dans la location ?", answer: "Cela dépend de l’offre. Faites préciser la référence du matelas, sa compatibilité, les accessoires et les prestations incluses dans le devis." },
      { question: "Que faire si la convalescence se prolonge ?", answer: "Contactez le fournisseur pour confirmer les conditions de prolongation et faites réévaluer le matériel avec l’équipe soignante si les besoins de votre proche ont changé." },
    ],
  },
  "fauteuil-roulant-adapte": {
    html: `
<p>Pour choisir un fauteuil roulant, évaluez l’autonomie de la personne, l’aide disponible et les passages du logement. Comparez ensuite les dimensions, les appuis et les possibilités de manipulation. Manuel, de transfert et électrique correspondent à des usages différents ; un modèle pliable ou léger n’est pas automatiquement adapté à tous les domiciles.</p>
<h2>Partir de la personne et de ses déplacements</h2>
<p>Précisez si le fauteuil servira ponctuellement ou plusieurs heures par jour, à l’intérieur ou lors des sorties. La personne peut-elle se propulser, utiliser une commande et participer aux transferts ? Qui sera présent pour l’accompagner ? Ces informations aident à comparer les modèles sans se limiter à leur prix.</p>
<p>Une utilisation prolongée, des besoins de maintien, des douleurs ou des difficultés de transfert nécessitent un avis professionnel adapté. L’Organisation mondiale de la Santé insiste sur l’importance de l’évaluation individuelle, de l’adaptation, de l’apprentissage et du suivi lors de la fourniture d’un fauteuil.</p>
${illustration("fauteuil-roulant-adapte", 1)}
<h2>Comparer les principaux types de fauteuils roulants</h2>
<table><thead><tr><th>Type</th><th>Usage à examiner</th><th>Points à vérifier</th></tr></thead><tbody>
<tr><td>Manuel à grandes roues</td><td>Propulsion par la personne lorsque ses capacités le permettent, ou aide d’un accompagnant.</td><td>Accès aux mains courantes, effort nécessaire, poids et circulation dans le logement.</td></tr>
<tr><td>De transfert à petites roues</td><td>Déplacements poussés par un accompagnant.</td><td>Aide disponible, confort, freins et compatibilité avec les trajets prévus.</td></tr>
<tr><td>Électrique</td><td>Déplacements commandés par la personne selon ses capacités.</td><td>Évaluation de la commande, espace de manœuvre, recharge et conditions d’utilisation.</td></tr>
<tr><td>Confort, inclinable ou à bascule</td><td>Besoins d’assise et de positionnement à évaluer individuellement.</td><td>Réglages exacts, appuis, encombrement et accompagnement professionnel.</td></tr>
</tbody></table>
<p>Les caractéristiques « pliable », « léger » ou « renforcé » peuvent se combiner avec plusieurs types de fauteuils. Elles ne suffisent pas à définir le bon choix. Vérifiez chaque référence : un fauteuil compact une fois plié peut rester trop large pendant son utilisation.</p>
<h2>Vérifier l’assise, les appuis et la charge admissible</h2>
<p>Distinguez la largeur du siège de la largeur totale du fauteuil. Faites examiner la profondeur et la hauteur d’assise, le dossier, les accoudoirs et les repose-pieds. La charge maximale doit être lue sur la fiche du modèle exact. En cas de besoins posturaux particuliers, demandez une évaluation plutôt que de choisir un coussin ou un appui au hasard.</p>
<p>Les accessoires doivent permettre une installation adaptée et rester compatibles avec le fauteuil. Demandez comment manipuler les éléments amovibles, actionner les freins et plier le modèle. Vérifiez également le poids que le proche ou l’aidant devra effectivement déplacer.</p>
<h2>Mesurer les accès et préparer les transferts</h2>
<p>Mesurez les passages utiles des portes et des couloirs, puis l’espace dans la chambre, près des sanitaires et devant l’ascenseur. Repérez les seuils, tapis et autres obstacles. Comparez ces données à la largeur hors tout et à l’espace de manœuvre indiqué pour le fauteuil.</p>
<p>Préparez les approches du lit et des autres sièges avec un accompagnement adapté. Un fauteuil ne remplace pas l’aide humaine nécessaire aux transferts. Signalez les escaliers avant la livraison ; n’improvisez pas de franchissement ou de portage. Si possible, demandez un essai dans les conditions d’usage réelles.</p>
${illustration("types-fauteuils-roulants-domicile", 1)}
<h2>Choisir une formule de location ou d’achat</h2>
<p>Une location peut être examinée pour une durée temporaire ou un besoin encore évolutif. Pour une utilisation durable, comparez aussi l’entretien, la garantie et la possibilité d’adaptation. Aucune formule ne convient automatiquement à toutes les personnes : la disponibilité du modèle et les conditions du devis comptent.</p>
<p>Faites préciser les accessoires, la livraison, la caution éventuelle, la durée minimale et la reprise. Pour un fauteuil électrique, demandez les consignes de recharge, de stockage et de suivi. Ne déduisez pas la prise en charge financière d’un exemple ou d’un tarif publié ailleurs.</p>
<h2>Les informations à transmettre pour une proposition utile</h2>
<ul><li>Ville, adresse et accès au logement.</li><li>Usage quotidien ou ponctuel, intérieur ou extérieur.</li><li>Autonomie de la personne et aide disponible.</li><li>Mesures des passages et contraintes de manipulation.</li><li>Caractéristiques nécessaires selon les recommandations reçues.</li><li>Durée envisagée, date souhaitée et prestations attendues.</li></ul>
<p>SOS Santé prépare les demandes selon le besoin et les disponibilités. Avant de confirmer, vérifiez la référence, les accessoires et les conditions de livraison. Gardez le contact de suivi et signalez toute difficulté d’utilisation afin de faire réexaminer la solution.</p>`,
    faqs: [
      { question: "Quelle différence entre un fauteuil manuel et un fauteuil de transfert ?", answer: "Un fauteuil manuel à grandes roues peut permettre une propulsion autonome si la personne en a les capacités. Un fauteuil de transfert à petites roues est généralement poussé par un accompagnant. Vérifiez les caractéristiques du modèle proposé." },
      { question: "Un fauteuil pliable passe-t-il dans toutes les portes ?", answer: "Non. Il faut comparer la largeur du fauteuil déplié aux passages utiles du logement et prévoir l’espace de manœuvre. La largeur d’assise seule ne suffit pas." },
      { question: "Comment choisir pour une assise prolongée ?", answer: "Faites évaluer l’installation, le confort, les appuis et les besoins de positionnement par un professionnel. Le choix ne doit pas reposer uniquement sur une photo ou un coussin présenté comme confortable." },
      { question: "Que demander avant de louer un fauteuil ?", answer: "La référence exacte, les accessoires, la disponibilité, le prix total, la livraison, la caution éventuelle, les conditions de prolongation et la reprise doivent être précisés dans le devis." },
    ],
  },
  "etapes-organiser-soins-domicile": {
    html: `
<p>Organiser des soins à domicile demande de préciser les besoins, de répartir les rôles et de confirmer les interventions avant le retour du proche. Ces sept étapes aident la famille à préparer les documents, le matériel, les accès et le suivi. Les décisions de traitement restent du ressort des professionnels de santé concernés.</p>
<h2>1. Décrire les besoins et écouter votre proche</h2>
<p>Notez ce que la personne fait seule, les difficultés observées et les moments où une présence devient nécessaire. Distinguez les actes de soins, l’aide aux tâches quotidiennes et les équipements utiles. Demandez aussi les préférences de votre proche : horaires, habitudes et participation de la famille à l’organisation.</p>
<p>Précisez la durée estimée, les périodes sans accompagnant et les relais déjà disponibles. Après une hospitalisation, préparez ce point avec l’équipe de sortie. Si un besoin n’est pas clair, demandez une évaluation plutôt que d’associer automatiquement une prestation ou un appareil à la situation.</p>
${illustration("etapes-organiser-soins-domicile", 0)}
<h2>2. Réunir les documents et choisir un contact familial</h2>
<p>Gardez accessibles les prescriptions et les consignes utiles à la coordination. Préparez l’adresse, les coordonnées du contact familial, la date souhaitée et les contraintes d’accès. Ne transmettez que les informations nécessaires à chaque intervenant, avec l’accord de la personne concernée selon la situation.</p>
<p>Un contact familial identifié facilite les échanges, sans exclure les autres proches. Notez qui confirme les rendez-vous, qui réceptionne le matériel et qui suit les changements. Un document simple partagé avec les personnes concernées limite les oublis et les messages contradictoires.</p>
<h2>3. Clarifier les missions et les responsabilités</h2>
<p>Une aide quotidienne, une présence de garde-malade et un acte infirmier ne correspondent pas aux mêmes missions. Faites préciser les tâches, les horaires et les qualifications requises. Les actes réservés aux professionnels de santé doivent être réalisés par les intervenants habilités.</p>
<p>SOS Santé peut recevoir une demande et coordonner les possibilités avec des prestataires partenaires. Chaque prestataire reste responsable de sa prestation. Confirmez les personnes attendues, les modalités de contact et les limites de l’accompagnement avant le démarrage.</p>
<h2>4. Vérifier le matériel nécessaire</h2>
<p>Listez les équipements déjà présents et ceux qui restent à prévoir. Un lit médicalisé, un fauteuil ou un autre dispositif doit correspondre au besoin, au logement et aux recommandations reçues. Pour un traitement prescrit, les choix cliniques et les réglages appartiennent à l’équipe soignante.</p>
<p>Demandez les caractéristiques exactes, les accessoires compatibles et les conditions d’entretien. Une location, un achat et une intervention à domicile doivent être confirmés séparément : la disponibilité d’un produit ne garantit pas celle d’un prestataire ou d’une date.</p>
${illustration("preparer-soins-domicile-famille", 0)}
<h2>5. Préparer le logement et la réception</h2>
<p>Vérifiez les portes, les couloirs, l’ascenseur et l’emplacement du matériel. Dégagez les passages et identifiez la personne qui sera présente à la réception. Signalez les contraintes avant de confirmer le transport ; les modalités d’accès peuvent modifier l’organisation et le devis.</p>
<p>Demandez une démonstration des équipements livrés et gardez les notices accessibles. Faites expliquer les coordonnées du support et les consignes prévues en cas de panne. L’installation d’un appareil ne remplace pas les explications médicales nécessaires à son utilisation.</p>
<h2>6. Confirmer le devis et le planning</h2>
<table><thead><tr><th>À confirmer</th><th>Informations utiles</th></tr></thead><tbody>
<tr><td>Interventions</td><td>Missions, intervenant, horaires, fréquence et tarif.</td></tr>
<tr><td>Matériel</td><td>Référence, accessoires, durée et coût total.</td></tr>
<tr><td>Livraison</td><td>Date confirmée, accès et prestations d’installation.</td></tr>
<tr><td>Changements</td><td>Annulation, remplacement, prolongation et reprise.</td></tr>
<tr><td>Contacts</td><td>Référent familial, prestataires et assistance technique.</td></tr>
</tbody></table>
<p>Construisez un planning lisible avec les passages, les relais familiaux et les moments sans présence. Prévoyez les absences et les changements possibles. Les tarifs, les disponibilités et les prises en charge éventuelles doivent être confirmés auprès des interlocuteurs concernés, sans les déduire d’une offre générale.</p>
<h2>7. Suivre les premiers jours et réévaluer les besoins</h2>
<p>Après le démarrage, vérifiez avec votre proche si les horaires, le matériel et la répartition des tâches conviennent. Notez les informations utiles aux intervenants et les questions à transmettre à l’équipe soignante. Une modification de l’autonomie peut nécessiter une nouvelle évaluation de l’accompagnement.</p>
<p>Gardez les contacts et les procédures convenues à portée de main. Une aggravation de l’état de santé nécessite un avis médical adapté ; une demande commerciale de matériel ne remplace pas les urgences. Pour les aspects pratiques, signalez rapidement une absence, une panne ou une prestation à ajuster.</p>
<h2>Préparer une demande claire</h2>
<ul><li>Ville, adresse et date souhaitée.</li><li>Besoins observés et recommandations utiles.</li><li>Interventions, horaires et relais familiaux envisagés.</li><li>Matériel disponible et équipements à demander.</li><li>Contraintes du logement et personne présente à la réception.</li><li>Questions sur le devis, le suivi et les modifications.</li></ul>
<p>Cette préparation aide à obtenir une proposition correspondant à la situation réelle. Confirmez chaque élément avec l’interlocuteur responsable avant d’organiser le retour à domicile et faites évoluer le dispositif avec les besoins de votre proche.</p>`,
    faqs: [
      { question: "Par quoi commencer avant un retour à domicile ?", answer: "Précisez les besoins avec votre proche et l’équipe qui le suit, puis distinguez les soins, l’aide quotidienne et le matériel. Réunissez les documents et les contraintes pratiques avant de demander les prestations." },
      { question: "Qui coordonne les échanges dans la famille ?", answer: "Un contact familial identifié peut suivre les rendez-vous, le planning et la réception du matériel. Son rôle et les informations à partager doivent être convenus avec votre proche et les autres personnes concernées." },
      { question: "Le matériel et les soins sont-ils automatiquement réservés ensemble ?", answer: "Non. La disponibilité, les conditions et le tarif de chaque équipement ou intervention doivent être confirmés séparément auprès de l’interlocuteur responsable." },
      { question: "Comment adapter l’organisation après les premiers jours ?", answer: "Faites le point avec votre proche, notez les difficultés et échangez avec les intervenants. Les changements de besoins médicaux doivent être évalués par l’équipe soignante ; les horaires et les modalités pratiques peuvent ensuite être réajustés." },
    ],
  },
};
