import { formatEuro, founding, foundingOpen, setupFee } from "./pricing"

// [[functie-id]] in een antwoord wordt de functietitel, met badge waar nodig.
export type FaqItem = {
  question: string
  answer: string
  /** Waar de vraag getoond wordt. */
  pages: ("home" | "prijzen" | "sportscholen")[]
  /** Alleen tonen zolang het founding-aanbod loopt (content/pricing.ts). */
  foundingOnly?: boolean
}

export const faq: FaqItem[] = [
  {
    question: "Verstuurt MailMind zelf mail?",
    answer:
      "Er gaat geen antwoord de deur uit zonder jouw klik. Training is de inrichtingsfase: ik bekijk je mail en richt MailMind in, en jij beantwoordt je mail in die tijd zelf. Er gaat dan niets naar de klant. In Semi-Live krijgt de klant direct een automatische ontvangstbevestiging en verstuurt MailMind het antwoord pas na de klik van een medewerker. In de [[live-modus]] verstuurt MailMind per categorie zelf, alleen voor mailtypes die aantoonbaar goed gaan, met noodstop.",
    pages: ["home", "sportscholen"],
  },
  {
    question: "Hoe koppel ik mijn mailbox?",
    answer:
      "Via IMAP, met de gegevens van je bestaande zakelijke mailbox. Je blijft je eigen mailbox gebruiken.",
    pages: ["home"],
  },
  {
    question: "Wat gebeurt er met opzeggingen, betalingen en klachten?",
    answer:
      "Die gaan altijd eerst naar een mens. Bij een opzegging zet MailMind pas een concept klaar als een collega de mail heeft, op basis van eerdere antwoorden. Mail waarvoor het antwoord niet in de kennisbank staat, krijgt geen concept en gaat naar een mens.",
    pages: ["home", "sportscholen"],
  },
  {
    question: "Waar wordt mijn data opgeslagen?",
    answer:
      "Je mail wordt opgeslagen op servers in Helsinki (Finland). Back-ups staan in een tweede datacenter in Duitsland. Beide datacenters liggen in de EU. Voor het sorteren en de concepten verwerkt OpenAI de tekst; dat kan in de Verenigde Staten gebeuren, op basis van standaardcontractbepalingen. OpenAI gebruikt deze gegevens niet om modellen te trainen.",
    pages: ["home"],
  },
  {
    question: "Wat telt mee in mijn mailvolume?",
    answer: "Elke binnenkomende mail die MailMind verwerkt. Spam en bounces tellen niet mee.",
    pages: ["prijzen"],
  },
  {
    question: "Waarvoor zijn de opstartkosten?",
    answer: `Voor de inrichting: ik bekijk je mail en stel categorieën, kennisbank en doorstuurregels in, zodat MailMind vanaf de eerste dag past bij jouw bedrijf. De opstartkosten zijn eenmalig ${formatEuro(setupFee.amountEur)} exclusief btw.${foundingOpen ? ` Ook bij het founding-aanbod voor de eerste ${founding.spotsTotal} klanten betaal je deze eenmalige opstartkosten.` : ""}`,
    pages: ["prijzen"],
  },
  {
    question: "Zit ik ergens aan vast?",
    answer:
      "Het founding-aanbod is maandelijks opzegbaar, en de prijs staat 12 maanden vast. Neem voor de voorwaarden van de andere pakketten contact op.",
    pages: ["prijzen"],
    foundingOnly: true,
  },
  {
    question: "Is MailMind ook voor andere bedrijven dan sportscholen?",
    answer:
      "MailMind is gestart bij sportscholen, maar de categorieën en de kennisbank stel je per bedrijf in. Vraag een demo aan, dan kijken we samen of het bij jouw mail past.",
    pages: ["prijzen"],
  },
]

export function faqFor(page: FaqItem["pages"][number]): FaqItem[] {
  return faq.filter((item) => item.pages.includes(page) && (foundingOpen || !item.foundingOnly))
}
