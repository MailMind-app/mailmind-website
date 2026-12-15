import Link from "next/link"
import { PageHero } from "@/components/primitives/page-hero"
import { SectionHeading } from "@/components/primitives/section-heading"
import { CtaBand } from "@/components/sections/cta-band"
import { PointGrid } from "@/components/sections/point-grid"
import { SubprocessorList } from "@/components/sections/subprocessors"
import { security as c } from "@/content/security"
import { metadataFor } from "@/lib/site"

export const metadata = metadataFor("/veiligheid")

export default function SecurityPage() {
  return (
    <>
      <PageHero eyebrow={c.hero.eyebrow} title={c.hero.title} intro={c.hero.intro} />

      <PointGrid id="controle" eyebrow={c.control.eyebrow} title={c.control.title} points={c.control.points} />

      <PointGrid id="data" eyebrow={c.data.eyebrow} title={c.data.title} points={c.data.points} />

      <section className="section-y border-t border-line" aria-labelledby="subverwerkers-title">
        <div className="container-site">
          <SectionHeading
            id="subverwerkers-title"
            eyebrow={c.subprocessors.eyebrow}
            title={c.subprocessors.title}
            intro={c.subprocessors.intro}
          />
          <div className="mt-10">
            <SubprocessorList />
          </div>
          <p className="mt-6 text-sm text-subtle">
            Meer over je rechten en hoe we met persoonsgegevens omgaan staat in de{" "}
            <Link href="/privacy" className="text-accent-text underline underline-offset-2 hover:text-fg">
              privacyverklaring
            </Link>
            .
          </p>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
