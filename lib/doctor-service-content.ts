import { getCityBySlug, type CitySlug } from "./cities";
import type { CareServiceResolvedSeo } from "./care-service-seo";

const LOCAL_CONTEXT: Record<CitySlug, string> = {
  casablanca:
    "À Casablanca, précisez le quartier, les accès à l’immeuble et, si la visite suit une sortie d’établissement, les documents déjà disponibles. Le local du Boulevard Anoual organise la demande ; la consultation est réalisée par le médecin partenaire.",
  agadir:
    "À Agadir, indiquez si la visite concerne le centre, Inezgane, Dcheira ou Aït Melloul. La demande est suivie depuis le local de Lerac ; le médecin partenaire confirme séparément son secteur et son créneau.",
  rabat:
    "Pour Rabat, Salé ou Témara, indiquez la commune et le quartier dès le premier contact. La coordination passe par le numéro national de Casablanca ; une visite n’est confirmée qu’après accord d’un médecin disponible dans votre secteur.",
  marrakech:
    "À Marrakech, précisez votre quartier, les indications d’accès et le créneau souhaité. Les accès à la Médina ou à une résidence peuvent demander des indications complémentaires. La coordination est assurée par le numéro national de Casablanca.",
  tanger:
    "À Tanger, précisez le quartier, notamment le centre, Malabata ou Boukhalef, ainsi que les accès au logement. Le numéro national de Casablanca centralise la demande et vérifie la disponibilité d’un médecin partenaire dans votre secteur.",
};

export function getDoctorServiceContent(citySlug: CitySlug): {
  seo: CareServiceResolvedSeo;
  faqs: { question: string; answer: string }[];
} {
  const city = getCityBySlug(citySlug)!;
  return {
    seo: {
      heroSubheadline: `Vous cherchez un médecin à domicile à ${city.name} ? Décrivez votre demande pour vérifier un créneau et les honoraires d’un médecin partenaire. La visite est confirmée après son accord.`,
      seoIntroHeading: `Demander une visite médicale à domicile à ${city.name}`,
      seoIntro: LOCAL_CONTEXT[citySlug],
      whyChoose: [
        {
          number: "01",
          title: "Une demande précise",
          text: `Indiquez votre quartier à ${city.name}, l’âge du patient et le motif général de la demande. Évitez d’envoyer des documents médicaux sans que le professionnel vous les demande.`,
        },
        {
          number: "02",
          title: "Un créneau confirmé",
          text: "L’équipe vérifie les disponibilités. Le médecin confirme le secteur, l’horaire et la possibilité de réaliser la visite avant tout rendez-vous.",
        },
        {
          number: "03",
          title: "Des honoraires annoncés",
          text: "Demandez le montant de la consultation, les éventuels frais de déplacement et les modalités de règlement avant de valider.",
        },
      ],
      valueProps: [
        {
          title: "Consultation à domicile",
          text: "Le médecin partenaire évalue si votre demande peut être prise en charge à domicile. Il reste responsable de la consultation et de ses décisions médicales.",
          accent: "mint",
        },
        {
          title: "Suivi après hospitalisation",
          text: "Si une visite vous a été recommandée, précisez les consignes de sortie et le calendrier souhaité. La coordination ne remplace pas le suivi de votre médecin traitant.",
          accent: "lavender",
        },
        {
          title: "Accompagnement d’un proche",
          text: "Préparez les informations utiles et indiquez la personne à contacter pour organiser l’accès au logement et le rendez-vous.",
          accent: "peach",
        },
        {
          title: "Nuits et week-ends",
          text: "Ces créneaux dépendent des médecins disponibles. Demandez une confirmation pour la date précise ; aucune permanence médicale n’est présumée.",
          accent: "rose",
        },
        {
          title: "Documents de consultation",
          text: "Si vous avez besoin d’un justificatif ou de documents pour votre couverture santé, demandez au médecin ce qu’il peut établir dans votre situation.",
          accent: "sky",
        },
      ],
      expertise: {
        title: `Les informations à préparer pour une visite à ${city.name}`,
        paragraphs: [
          LOCAL_CONTEXT[citySlug],
          "Préparez l’adresse complète, les indications d’accès, un numéro joignable et les créneaux possibles. Les prescriptions, comptes rendus ou traitements en cours sont à présenter au médecin lorsqu’ils sont utiles à la consultation.",
        ],
        bullets: [
          "Âge du patient et motif général de la visite",
          "Adresse, étage, ascenseur et contact sur place",
          "Date souhaitée et contraintes de disponibilité",
          "Documents déjà disponibles à présenter au médecin",
        ],
      },
      benefits: [
        {
          title: "Un interlocuteur pour organiser la demande",
          paragraphs: [
            "SOS Santé reçoit votre demande et recherche un professionnel partenaire disponible. Le médecin vous confirme les conditions de sa visite. Une demande envoyée ne constitue pas un rendez-vous réservé.",
          ],
        },
        {
          title: "Un devis adapté au déplacement",
          paragraphs: [
            `À ${city.name}, le montant dépend notamment du secteur, du créneau et des conditions du professionnel. Les honoraires et les frais éventuels doivent être précisés avant votre accord.`,
          ],
        },
      ],
      specialties: [
        {
          title: "Patient âgé ou personne ayant des difficultés à se déplacer",
          paragraphs: [
            "Indiquez les besoins d’accompagnement et la présence éventuelle d’un proche. Le médecin confirme si une visite à domicile est adaptée à la demande.",
          ],
        },
        {
          title: "Enfant ou demande particulière",
          paragraphs: [
            "Précisez l’âge de l’enfant ou la nature de la demande. Tous les médecins ne proposent pas les mêmes prises en charge : vérifiez leur accord avant de confirmer.",
          ],
        },
      ],
      trust: {
        title: "Coordination et responsabilité médicale",
        paragraphs: [
          "SOS Santé organise la mise en relation ; la consultation est assurée par le médecin partenaire. Demandez ses coordonnées professionnelles et les conditions de la visite. Les actes, prescriptions et documents relèvent de sa décision.",
        ],
      },
      community: {
        title: `Couverture à vérifier à ${city.name}`,
        paragraphs: [
          LOCAL_CONTEXT[citySlug],
          "La disponibilité, le secteur et les horaires sont confirmés pour chaque demande. Pour une urgence vitale, contactez directement les services d’urgence officiels sans attendre une réponse par formulaire ou WhatsApp.",
        ],
      },
    },
    faqs: [
      {
        question: `Quel est le prix d’un médecin à domicile à ${city.name} ?`,
        answer:
          "Les honoraires sont communiqués après vérification du secteur, du créneau et de la disponibilité. Demandez le coût total, déplacement compris, avant de valider la visite.",
      },
      {
        question: `Quel délai prévoir pour une visite à ${city.name} ?`,
        answer:
          "Le délai dépend du médecin disponible et de votre adresse. Nous vous communiquons un créneau après vérification ; aucun délai fixe n’est garanti avant cette confirmation.",
      },
      {
        question: "Une visite est-elle possible la nuit ou le week-end ?",
        answer:
          "Selon les disponibilités du professionnel. Indiquez la date et l’heure recherchées pour obtenir une réponse précise, avec les honoraires correspondants.",
      },
      {
        question: "Puis-je demander une visite pour un enfant ?",
        answer:
          "Indiquez son âge et le motif général de la demande. Le médecin confirme s’il peut le recevoir à domicile ou s’il faut une autre orientation.",
      },
      {
        question:
          "Le médecin peut-il établir des documents pour ma mutuelle ou la CNSS ?",
        answer:
          "Demandez directement au professionnel quels justificatifs il peut fournir. Leur établissement dépend de la consultation et des conditions de votre organisme ; aucun remboursement n’est garanti par SOS Santé.",
      },
    ],
  };
}
