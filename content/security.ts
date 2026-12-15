// Teksten voor /veiligheid. Subverwerkers staan in content/site.ts.
// [[functie-id]] wordt de functietitel met automatische "Binnenkort"-badge.

export const security = {
  hero: {
    eyebrow: "Veiligheid en privacy",
    title: "Duidelijk over *je data.*",
    intro: "Wat MailMind met je mail doet, waar die staat en wie erbij betrokken is.",
  },
  control: {
    eyebrow: "Controle",
    title: "Een mens *beslist.*",
    points: [
      {
        title: "Een mens beoordeelt elk concept",
        text: "Er gaat geen antwoord de deur uit zonder jouw klik. In Semi-Live krijgt de klant direct een automatische ontvangstbevestiging.",
      },
      { title: "Beslislog per mail", text: "Bij elke mail zie je waarom MailMind hem zo heeft ingedeeld en welk concept hij voorstelt." },
      {
        title: "Controle op toezeggingen",
        text: "MailMind controleert concepten op toezeggingen over geld of uitgevoerde handelingen.",
      },
      {
        title: "Gevoelige mail naar een mens",
        text: "Opzeggingen, betalingen en klachten gaan altijd naar een mens. Ontbreekt het antwoord in de kennisbank, dan maakt MailMind geen concept.",
      },
      { title: "Spam- en phishingfilter", text: "Spam en phishing worden eruit gefilterd." },
      {
        title: "Tweestapsverificatie",
        text: "Inloggen op het dashboard kan met een extra code uit een app op je telefoon. Voor beheerders is dat verplicht.",
      },
    ],
  },
  data: {
    eyebrow: "Data",
    title: "Waar je data *staat.*",
    points: [
      { title: "Opslag in de EU", text: "Je mail wordt opgeslagen op servers in Helsinki (Finland). Back-ups staan in een tweede datacenter in Duitsland. Beide datacenters liggen in de EU." },
      {
        title: "Bewaartermijn",
        text: "Afgehandelde mail wordt na 12 maanden automatisch verwijderd, met bijlagen. Dat is per bedrijf in te stellen van 3 tot 24 maanden. Mail die nog openstaat, blijft staan.",
      },
      {
        title: "Elke nacht een back-up",
        text: "Elke nacht gaat er een versleutelde back-up naar een tweede datacenter. Back-ups worden na maximaal 30 dagen verwijderd.",
      },
      {
        title: "AI-verwerking via de OpenAI API",
        text: "Voor het sorteren en de concepten verwerkt OpenAI de tekst; dat kan in de Verenigde Staten gebeuren, op basis van standaardcontractbepalingen. OpenAI gebruikt deze gegevens niet om modellen te trainen.",
      },
      { title: "Geen eigen AI-model", text: "MailMind leert van de antwoorden die je goedkeurt, niet door een model op jouw mail te trainen." },
      { title: "Mailbox via IMAP", text: "MailMind koppelt met je bestaande mailbox via IMAP." },
      {
        title: "Inzage tijdens de inrichting",
        text: "Tijdens de inrichting bekijk ik (Rens) je mail. Dat is nodig om categorieën, kennisbank en doorstuurregels goed in te stellen. Dit is vastgelegd in de verwerkersovereenkomst.",
      },
    ],
  },
  subprocessors: {
    eyebrow: "Subverwerkers",
    title: "Wie er *betrokken* is.",
    intro: "Deze partijen verwerken gegevens voor MailMind.",
  },
}
