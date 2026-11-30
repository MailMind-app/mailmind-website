// Pilotbewijs Sportschool Bushido (Tiel). Schriftelijk akkoord van de eigenaar op 24-11-2026
// voor naam en pilotcijfers. De pilot is gestopt: alles in de verleden tijd, nooit als lopende klant.
// Geen citaten, geen logo, geen Review-schema, geen aantallen opzeggingen of proefaanvragen per maand.
// scripts/verify-site.mjs bewaakt dit. Alles wat Bushido noemt hangt aan showPilot.

export type PilotResult = {
  label: string
  value: string
  note?: string
}

export const pilot = {
  toestemming: true,
  title: "Getest bij *Sportschool Bushido* in Tiel.",
  intro:
    "De pilot liep van mei tot november 2026. MailMind las de algemene mailbox van Sportschool Bushido, sorteerde elke mail en zette antwoorden klaar. Een medewerker las elk antwoord na en verstuurde het zelf.",
  results: [
    { label: "Mails gesorteerd", value: "513", note: "per maand" },
    { label: "Spam en reclame eruit gefilterd", value: "1 op 3", note: "van alle binnengekomen mail" },
    {
      label: "Typtijd van de medewerker",
      value: "±3 → ±1,5 uur",
      note: "per week; schatting van de medewerker, alleen over typen",
    },
    { label: "Achterstand na een vakantie", value: "70 mails", note: "in één dag weggewerkt, alles stond al gesorteerd" },
  ] as PilotResult[],
  points: [
    "Elke opzegging kreeg een klaarstaand antwoord en ging altijd via een medewerker.",
    "Proefaanvragen kregen een klaarstaand antwoord met de eigen lestijden en prijzen.",
    "MailMind zag dat antwoorden van de sportschool niet aankwamen bij Hotmail en Outlook, nog voordat de sportschool het zelf merkte. Het lag aan een instelling van het domein en was binnen een dag opgelost.",
  ],
  footnote:
    "Tellingen gemeten over 30 dagen in oktober–november 2026. Cijfers uit één pilot; bij jouw sportschool kan het anders uitpakken.",
  homeLine: "Van mei tot november 2026 liep de pilot bij Sportschool Bushido in Tiel.",
  pricingLine: "Van mei tot november 2026 getest bij Sportschool Bushido in Tiel.",
  pricingLink: { label: "Bekijk de resultaten", href: "/sportscholen#pilot" },
  llms: "MailMind is van mei tot november 2026 getest in een pilot bij Sportschool Bushido in Tiel.",
}

export const showPilot = pilot.toestemming && pilot.results.length > 0
