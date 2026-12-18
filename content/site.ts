// Algemene gegevens van MailMind. Teksten en gegevens aanpassen kan hier,
// zonder iets aan de layout te veranderen.

import { helper } from "./helper"
import { formatEuro, founding, foundingOpen } from "./pricing"

export const site = {
  name: "MailMind",
  url: "https://mailmind.nl",
  email: "rens@mailmind.nl",
  dashboardUrl: "https://dashboard.mailmind.nl",
  dashboardLoginUrl: "https://dashboard.mailmind.nl/accounts/login/",
  locale: "nl_NL",
  title: "MailMind — je inbox gesorteerd, jij beslist",
  description:
    "MailMind sorteert je zakelijke mail, stuurt door naar de juiste collega en schrijft conceptantwoorden uit je kennisbank. Voor het MKB, met sportscholen als eerste branche. Er gaat geen antwoord de deur uit zonder jouw klik.",
  shortDescription: "AI-e-mailassistent voor het MKB, met sportscholen als eerste branche. MailMind sorteert en schrijft concepten, jij beslist.",
  demoResponseTime: "binnen 2 werkdagen",
}

// Bedrijfsgegevens uit de KvK-inschrijving. Gebruikt door de footer, /contact, de
// privacyverklaring, de JSON-LD, llms.txt en de Markdown-versies.
// Een leeg veld wordt nergens getoond, ook niet als label.
export const company = {
  tradeName: "MailMind",
  owner: "R. van Arkelen",
  legalForm: "eenmanszaak",
  kvk: "42213617",
  vatId: "NL005589616B57",
  founder: { name: "Rens van Arkelen", jobTitle: "Oprichter" },
  address: {
    street: "Akelei 33",
    postalCode: "4007 TC",
    city: "Tiel",
    country: "Nederland",
    countryCode: "NL",
  },
}

/** "handelsnaam van R. van Arkelen (eenmanszaak)" */
export const companyLegalNote = `handelsnaam van ${company.owner} (${company.legalForm})`
/** "MailMind is een handelsnaam van R. van Arkelen (eenmanszaak)" */
export const companyDescription = `${company.tradeName} is een ${companyLegalNote}`
/** "Akelei 33, 4007 TC Tiel" */
export const companyAddressLine = `${company.address.street}, ${company.address.postalCode} ${company.address.city}`
/** Short parts for one-line use: ["MailMind", "KvK 42213617", "btw NL005589616B57", "Akelei 33, 4007 TC Tiel"]. */
export const companyLineParts = [
  company.tradeName,
  company.kvk && `KvK ${company.kvk}`,
  company.vatId && `btw ${company.vatId}`,
  companyAddressLine,
].filter(Boolean) as string[]
/** "MailMind · KvK 42213617 · btw NL005589616B57 · Akelei 33, 4007 TC Tiel" */
export const companyLine = companyLineParts.join(" · ")
/** "KvK 42213617, btw-id NL005589616B57" */
export const companyRegistration = [company.kvk && `KvK ${company.kvk}`, company.vatId && `btw-id ${company.vatId}`]
  .filter(Boolean)
  .join(", ")
/** For llms.txt and Markdown: "MailMind is een handelsnaam van …, Akelei 33, 4007 TC Tiel, KvK 42213617, btw-id NL005589616B57." */
export const companySummary = [companyDescription, companyAddressLine, companyRegistration].filter(Boolean).join(", ") + "."

export type Route = {
  path: string
  title: string
  /** Optional: full <title> and og:title instead of "<title> | MailMind". */
  documentTitle?: string
  description: string
  lastModified: string
  priority: number
}

// Openbare pagina's. Gebruikt door de sitemap, llms.txt, de Markdown-versie en de proxy.
// Werk lastModified bij als de inhoud van een pagina verandert.
export const routes: Route[] = [
  {
    path: "/",
    title: "Home",
    description: site.description,
    lastModified: "2026-12-15",
    priority: 1,
  },
  {
    path: "/hoe-het-werkt",
    title: "Hoe het werkt",
    description:
      "Zo werkt MailMind: mailbox koppelen via IMAP, samen de kennisbank vullen, en jij keurt elk concept goed. Met de roadmap van wat er binnenkort bij komt.",
    lastModified: "2026-12-15",
    priority: 0.9,
  },
  {
    path: "/sportscholen",
    title: "Voor sportscholen",
    description:
      "MailMind voor sportscholen: proeflessen, roosters en abonnementsvragen krijgen een concept; opzeggingen, betalingen en klachten gaan altijd naar een mens.",
    lastModified: "2026-11-12",
    priority: 0.9,
  },
  {
    path: "/prijzen",
    title: "Prijzen",
    description:
      "MailMind-prijzen excl. btw: Starter €149 per maand, Professional €249 per maand, of op maat." +
      (foundingOpen ? ` Founding-aanbod voor de eerste ${founding.spotsTotal} klanten: ${formatEuro(founding.monthlyPriceEur)} per maand.` : ""),
    lastModified: "2026-11-12",
    priority: 0.9,
  },
  {
    path: "/veiligheid",
    title: "Veiligheid en privacy",
    description:
      "Een mens keurt elk concept goed, met een beslislog per mail. Opslag in de EU (Finland en Duitsland). AI-verwerking via OpenAI, mogelijk in de VS.",
    lastModified: "2026-12-18",
    priority: 0.8,
  },
  {
    path: "/demo",
    title: "Demo aanvragen",
    description: "Vraag een demo aan en zie hoe MailMind met de mail van jouw sportschool of bedrijf omgaat.",
    lastModified: "2026-11-01",
    priority: 0.9,
  },
  {
    path: "/over",
    title: "Over MailMind",
    documentTitle: "Over MailMind | Rens van Arkelen",
    description:
      "MailMind is opgericht door Rens van Arkelen. Je inbox gesorteerd en je antwoorden klaar, met altijd een mens aan het roer.",
    lastModified: "2026-11-15",
    priority: 0.6,
  },
  {
    path: "/contact",
    title: "Contact",
    description: "Neem contact op met MailMind via rens@mailmind.nl, of vraag direct een demo aan.",
    lastModified: "2026-11-05",
    priority: 0.6,
  },
  {
    path: "/privacy",
    title: "Privacyverklaring",
    description:
      "Hoe we met je gegevens omgaan, onze subverwerkers en je rechten. Opslag in de EU (Finland en Duitsland). AI-verwerking via OpenAI, mogelijk in de VS.",
    lastModified: "2026-12-18",
    priority: 0.4,
  },
]

export const mainNav = [
  { href: "/hoe-het-werkt", label: "Hoe het werkt" },
  { href: "/sportscholen", label: "Sportscholen" },
  { href: "/prijzen", label: "Prijzen" },
  { href: "/veiligheid", label: "Veiligheid" },
]

// Socials: één regel per kanaal; weghalen of toevoegen kan hier. Footer, /over, /contact,
// llms.txt en de Markdown-versies lezen deze lijst. `profile: true` komt als sameAs in de JSON-LD.
// WhatsApp gebruikt het nummer van de hulpknop (content/helper.ts) en verdwijnt als dat leeg is.
export type Social = { id: string; name: string; url: string; label: string; profile: boolean }

const whatsappDigits = helper.whatsapp.replace(/\D/g, "")

export const socials: Social[] = [
  { id: "linkedin", name: "LinkedIn", url: "https://www.linkedin.com/company/mailmind-nl/", label: "MailMind op LinkedIn", profile: true },
  { id: "instagram", name: "Instagram", url: "https://www.instagram.com/mailmind/", label: "MailMind op Instagram", profile: true },
  { id: "facebook", name: "Facebook", url: "https://www.facebook.com/profile.php?id=61595258214786", label: "MailMind op Facebook", profile: true },
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/@mailmind", label: "MailMind op TikTok", profile: true },
  ...(whatsappDigits
    ? [{ id: "whatsapp", name: "WhatsApp", url: `https://wa.me/${whatsappDigits}`, label: "App Rens via WhatsApp", profile: false }]
    : []),
]

/** Platform-URL's voor sameAs in de JSON-LD (zonder WhatsApp). */
export const socialProfiles = socials.filter((s) => s.profile).map((s) => s.url)
/** For llms.txt and Markdown: "LinkedIn (https://…), Instagram (https://…), …" */
export const socialSummary = socials.map((s) => `${s.name} (${s.url})`).join(", ")

export type FooterLink = { href: string; label: string; plain?: boolean }

// `plain`: gewone link, geen client-side navigatie (/login is een redirect naar het dashboard).
export const footerNav: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/hoe-het-werkt", label: "Hoe het werkt" },
      { href: "/sportscholen", label: "Sportscholen" },
      { href: "/prijzen", label: "Prijzen" },
      { href: "/veiligheid", label: "Veiligheid" },
      { href: "/demo", label: "Demo aanvragen" },
    ],
  },
  {
    title: "Bedrijf",
    links: [
      { href: "/over", label: "Over" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy & AVG" },
      { href: "/login", label: "Inloggen", plain: true },
    ],
  },
]

/** WhatsApp-link uit de socials (nummer van de hulpknop), of undefined als dat nummer leeg is. */
export const whatsapp = socials.find((s) => s.id === "whatsapp")

/** Onder het logo in de footer. */
export const footerTagline = "Je inbox gesorteerd. Je antwoorden klaar. Jij beslist."

export const footerContact = {
  title: "Contact",
  whatsapp,
  responseTime: helper.responseTime,
}

/** Laatste deel van de onderste footerregel, met link naar het cookiedeel van /privacy. */
export const footerCookies = { label: "Geen trackingcookies", href: "/privacy#cookies" }

export type SubprocessorGroup = "dienst" | "website"
export type Subprocessor = { name: string; role: string; location: string; group: SubprocessorGroup }

/** Kopjes boven de subverwerkers op /veiligheid, /privacy en in llms.txt, in deze volgorde. `notes`: alinea's direct onder de tabel. */
export const subprocessorGroups: { id: SubprocessorGroup; title: string; notes?: string[] }[] = [
  {
    id: "dienst",
    title: "Voor de MailMind-dienst",
    notes: [
      "De mailbox van je bedrijf staat bij de aanbieder die je bedrijf zelf heeft gekozen. Die aanbieder is geen subverwerker van MailMind.",
      "Gaan gegevens naar een land buiten de Europese Economische Ruimte, dan gebeurt dat op basis van de standaardcontractbepalingen van de Europese Commissie of een adequaatheidsbesluit.",
    ],
  },
  { id: "website", title: "Alleen voor deze website" },
]

// De groep "dienst" volgt het privacybeleid van het dashboard, punt 4 (besluit 17-12):
// https://dashboard.mailmind.nl/dashboard/privacybeleid/
export const subprocessors: Subprocessor[] = [
  {
    group: "dienst",
    name: "Hetzner Online GmbH",
    role: "Servers in een datacenter in Helsinki, Finland, en back-ups in een datacenter in Duitsland.",
    location: "EU (Finland en Duitsland)",
  },
  {
    group: "dienst",
    name: "OpenAI Ireland Ltd.",
    role: "Verwerking van mailtekst voor sorteren en concepten. Verwerking kan in de Verenigde Staten plaatsvinden, op basis van standaardcontractbepalingen. Gegevens via de API worden niet gebruikt om modellen te trainen.",
    location: "Ierland; verwerking ook in de Verenigde Staten mogelijk",
  },
  {
    group: "dienst",
    name: "Brevo (Sendinblue SAS)",
    role: "Verstuurt meldingen en mail vanuit het dashboard, en antwoorden voor bedrijven zonder eigen verzendserver.",
    location: "EU",
  },
  {
    group: "dienst",
    name: "Microsoft Ireland Operations Ltd.",
    role: "Onze eigen mailbox, waar supportberichten en meldingen aan MailMind binnenkomen.",
    location: "EU/EFTA (Nederland); verwerking ook in de Verenigde Staten mogelijk",
  },
  {
    group: "website",
    name: "Vercel Inc.",
    role: "Hosting van de website. Functies draaien in Frankfurt; levering via het wereldwijde netwerk van Vercel.",
    location: "Frankfurt (EU); wereldwijd netwerk",
  },
  {
    group: "website",
    name: "Resend",
    role: "Verzending van formulierberichten naar MailMind.",
    location: "EU (Ierland)",
  },
]
