// Nooit testen tegen de live site met een nagemaakte Googlebot-user-agent of met herhaalde polling.
// Dat heeft op 9-11-2026 een Vercel Security Checkpoint (403) veroorzaakt. Test alleen lokaal op poort 3000.

// Checks a running build against the content files.
// Usage: pnpm build && pnpm start   (in another terminal)
//        pnpm verify                [BASE_URL=http://localhost:3000]
//
// Reads content/*.ts directly (Node 24 strips the types), so prices, routes and
// "binnenkort" features always come from the same source as the site.

import { spawnSync } from "node:child_process"
import { readdir, readFile } from "node:fs/promises"
import { getFeature, roadmap } from "../content/features.ts"
import { helper, whatsappUrl } from "../content/helper.ts"
import { productDemo } from "../content/product-demo.ts"
import { mailTime, monthlyHours, workdays } from "../content/mail-time.ts"
import { privacyPage } from "../content/pages.ts"
import { pilot, showPilot } from "../content/pilot.ts"
import { founding, foundingSpots, plans, setupFee } from "../content/pricing.ts"
import { sportscholen } from "../content/sportscholen.ts"
import {
  company,
  companyAddressLine,
  companyLegalNote,
  companyLine,
  companySummary,
  routes,
  site,
  socials,
  subprocessors,
} from "../content/site.ts"

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "")
const SITE = "https://mailmind.nl"
const PAGES = routes.map((r) => r.path)
const DASHBOARD_LOGIN = "https://dashboard.mailmind.nl/accounts/login/"
const REDIRECTS = {
  "/login": DASHBOARD_LOGIN,
  "/pricing": "/prijzen",
  "/security": "/veiligheid",
  "/about": "/over",
}
const FORBIDDEN = [
  "oauth",
  "webhook",
  "24/7",
  "unlimited",
  "onbeperkt",
  "trusted by",
  "autonomous",
  "autonoom",
  "multi-tenant",
]
const SPOTS = foundingSpots()
const ALLOWED_PRICES = new Set(
  [...plans.map((p) => p.monthlyPriceEur), ...(SPOTS.open ? [founding.monthlyPriceEur] : []), setupFee.amountEur].filter(
    (p) => p !== null,
  ),
)
const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8"

let failures = 0
const check = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `  — ${detail}` : ""}`)
  if (!ok) failures++
}

async function get(path, accept = BROWSER_ACCEPT, userAgent) {
  const headers = { Accept: accept, ...(userAgent && { "User-Agent": userAgent }) }
  const res = await fetch(BASE + path, { headers, redirect: "manual" })
  return { status: res.status, headers: res.headers, body: await res.text() }
}

const withoutScripts = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ")
const visibleText = (html) =>
  withoutScripts(html)
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z#0-9]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
const jsonLdBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])

function checkForbidden(label, text) {
  const lower = text.toLowerCase()
  const hits = FORBIDDEN.filter((word) => lower.includes(word))
  check(hits.length === 0, `${label}: no forbidden words`, hits.join(", "))
}

function checkPrices(label, text) {
  const found = [...text.matchAll(/€\s?(\d{1,3}(?:\.\d{3})*)/g)].map((m) => Number(m[1].replace(/\./g, "")))
  const wrong = found.filter((p) => !ALLOWED_PRICES.has(p))
  check(wrong.length === 0, `${label}: prices match content/pricing.ts`, `unexpected €${wrong.join(", €")}`)
}

// Every rendered title of a "binnenkort" feature must sit in its FeatureTitle wrapper with the badge.
function checkSoonBadgesHtml(label, html) {
  const markup = withoutScripts(html).replace(/<!-- -->/g, "")
  const problems = []
  for (const feature of roadmap) {
    let from = 0
    for (;;) {
      const i = markup.indexOf(feature.title, from)
      if (i === -1) break
      from = i + feature.title.length
      const before = markup.slice(Math.max(0, i - 300), i)
      // Skip occurrences inside attributes (meta descriptions, aria-labels).
      if (/="[^"]*$/.test(before)) continue
      const wrapped = before.includes(`data-feature="${feature.id}"`) && before.includes('data-status="binnenkort"')
      const badge = markup.slice(from, from + 400).includes("Binnenkort")
      if (!wrapped || !badge) problems.push(feature.title)
    }
  }
  check(problems.length === 0, `${label}: "binnenkort" features carry the badge`, problems.join(", "))
}

// In plain text (llms.txt, Markdown, JSON-LD) a "binnenkort" feature title must be labelled.
function checkSoonLabelsText(label, text) {
  const problems = []
  for (const feature of roadmap) {
    let from = 0
    for (;;) {
      const i = text.indexOf(feature.title, from)
      if (i === -1) break
      from = i + feature.title.length
      if (!/^\s*\(binnenkort/i.test(text.slice(from, from + 20))) problems.push(feature.title)
    }
  }
  check(problems.length === 0, `${label}: "binnenkort" features are labelled`, problems.join(", "))
}

// ── sitemap.xml ──
{
  const { status, body } = await get("/sitemap.xml")
  check(status === 200, "sitemap.xml returns 200", `got ${status}`)
  for (const page of PAGES) {
    const loc = page === "/" ? `${SITE}/` : `${SITE}${page}`
    check(body.includes(`<loc>${loc}</loc>`), `sitemap lists ${page}`)
  }
  for (const old of Object.keys(REDIRECTS)) check(!body.includes(`${SITE}${old}<`), `sitemap does not list ${old}`)
  const urls = body.match(/<url>/g)?.length ?? 0
  const lastmods = body.match(/<lastmod>\d{4}-\d{2}-\d{2}/g)?.length ?? 0
  check(urls === PAGES.length && lastmods === urls, "every sitemap entry has lastModified", `${lastmods}/${urls}`)
}

// ── Redirects ──
for (const [from, to] of Object.entries(REDIRECTS)) {
  const { status, headers } = await get(from)
  const location = headers.get("location") ?? ""
  check(status === 308 || status === 301, `${from} is a permanent redirect`, `got ${status}`)
  check(location === to || location === BASE + to, `${from} redirects to ${to}`, location)
}

// ── robots.txt ──
{
  const { status, body } = await get("/robots.txt")
  check(status === 200, "robots.txt returns 200", `got ${status}`)
  check(body.includes(`Sitemap: ${SITE}/sitemap.xml`), "robots.txt points to the sitemap")
}

// ── llms.txt ──
{
  const { status, body } = await get("/llms.txt")
  check(status === 200, "llms.txt returns 200", `got ${status}`)
  check(/^# MailMind\n/.test(body), "llms.txt starts with an H1")
  check(/\n> .+/.test(body), "llms.txt has a blockquote summary")
  for (const page of PAGES) {
    const url = page === "/" ? `${SITE}/` : `${SITE}${page}`
    check(body.includes(`](${url})`), `llms.txt links to ${page}`)
  }
  checkForbidden("llms.txt", body)
  checkPrices("llms.txt", body)
  checkSoonLabelsText("llms.txt", body)
}

// ── Homepage JSON-LD ──
{
  const { body } = await get("/")
  const blocks = jsonLdBlocks(body)
  check(blocks.length === 1, "homepage has one JSON-LD script", `${blocks.length}`)
  if (blocks[0]) {
    const data = JSON.parse(blocks[0])
    const graph = data["@graph"] ?? [data]
    const app = graph.find((n) => n["@type"] === "SoftwareApplication")
    const org = graph.find((n) => n["@type"] === "Organization")
    const faq = graph.find((n) => n["@type"] === "FAQPage")
    check(app?.applicationCategory === "BusinessApplication", "SoftwareApplication present")
    const offerPrices = (app?.offers ?? []).map((o) => o.price).filter((p) => p !== undefined)
    const expected = [...plans.map((p) => p.monthlyPriceEur).filter((p) => p !== null), ...(SPOTS.open ? [founding.monthlyPriceEur] : [])]
    check(
      JSON.stringify([...offerPrices].sort()) === JSON.stringify([...expected].sort()),
      "JSON-LD offer prices match content/pricing.ts",
      `got ${offerPrices.join(", ")}, expected ${expected.join(", ")}`,
    )
    check(org?.contactPoint?.email === "rens@mailmind.nl", "Organization contactPoint is rens@mailmind.nl")
    check(Boolean(faq?.mainEntity?.length), "FAQPage present")
    checkForbidden("JSON-LD", blocks[0])
    checkSoonLabelsText("JSON-LD", blocks[0])
  }
}

// ── Pages: metadata and content ──
const ogTitles = new Set()
const ogDescriptions = new Set()
const meta = (html, attr, name) =>
  html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1]
for (const page of PAGES) {
  const { status, body } = await get(page)
  check(status === 200, `${page} returns 200`, `got ${status}`)
  const canonical = page === "/" ? `${SITE}/` : `${SITE}${page}`
  check(body.includes(`<link rel="canonical" href="${canonical}"/>`), `${page} has canonical ${canonical}`)
  check(body.includes('<html lang="nl"'), `${page} has html lang="nl"`)
  // iOS: viewport-fit=cover makes env(safe-area-inset-*) work; theme-color matches the page background.
  const viewportMeta = meta(body, "name", "viewport") ?? ""
  check(/viewport-fit=cover/.test(viewportMeta) && /width=device-width/.test(viewportMeta), `${page} viewport has viewport-fit=cover`, viewportMeta)
  check(meta(body, "name", "theme-color") === "#0a0f1e", `${page} theme-color is #0a0f1e`, meta(body, "name", "theme-color"))
  check(/<html[^>]*data-scroll-behavior="smooth"/.test(body), `${page} html has data-scroll-behavior="smooth"`)
  check(body.includes('<meta property="og:locale" content="nl_NL"/>'), `${page} has og:locale nl_NL`)
  // Link previews (WhatsApp, LinkedIn, Slack): absolute image URL, size, type and alt.
  const ogImage = meta(body, "property", "og:image") ?? ""
  check(ogImage.startsWith(`${SITE}/`), `${page} og:image is an absolute ${SITE} URL`, ogImage)
  check(meta(body, "property", "og:image:width") === "1200", `${page} og:image:width is 1200`)
  check(meta(body, "property", "og:image:height") === "630", `${page} og:image:height is 630`)
  check(meta(body, "property", "og:image:type") === "image/png", `${page} og:image:type is image/png`)
  check(Boolean(meta(body, "property", "og:image:alt")), `${page} has og:image:alt`)
  check(meta(body, "name", "twitter:card") === "summary_large_image", `${page} twitter:card is summary_large_image`)
  const ogTitle = meta(body, "property", "og:title") ?? ""
  const ogDescription = meta(body, "property", "og:description") ?? ""
  check(Boolean(ogTitle) && !ogTitles.has(ogTitle), `${page} has its own og:title`, ogTitle)
  check(Boolean(ogDescription) && !ogDescriptions.has(ogDescription), `${page} has its own og:description`)
  ogTitles.add(ogTitle)
  ogDescriptions.add(ogDescription)
  check((withoutScripts(body).match(/<h1[\s>]/g) ?? []).length === 1, `${page} has exactly one h1`)
  const text = visibleText(body)
  checkForbidden(page, text)
  checkPrices(page, text)
  checkSoonBadgesHtml(page, body)
}

// ── Prijzen shows every price from content/pricing.ts ──
{
  const text = visibleText((await get("/prijzen")).body)
  for (const price of ALLOWED_PRICES) check(text.includes(`€${price}`), `/prijzen shows €${price}`)
}

// ── Privacy and veiligheid list the subprocessors ──
for (const page of ["/privacy", "/veiligheid"]) {
  const text = visibleText((await get(page)).body)
  for (const sp of subprocessors) {
    check(text.includes(sp.name), `${page} lists ${sp.name}`)
    check(text.includes(sp.location), `${page} shows the location of ${sp.name}`)
  }
  check(!/nog bevestigd/i.test(text), `${page} has no unconfirmed locations`)
}
check(
  subprocessors.every((sp) => !/bevestigd/i.test(sp.location)),
  "content/site.ts: every subprocessor has a confirmed location",
)

// ── Open Graph image: PNG, 1200×630, under 300 KB (WhatsApp skips larger images) ──
{
  const res = await fetch(`${BASE}/opengraph-image`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  check(res.status === 200 && res.headers.get("content-type") === "image/png", "opengraph-image returns a PNG")
  // PNG IHDR: width and height are big-endian uint32 at byte 16 and 20.
  const view = new DataView(bytes.buffer)
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  check(width === 1200 && height === 630, "opengraph-image is 1200×630", `${width}×${height}`)
  check(bytes.length < 300 * 1024, "opengraph-image is under 300 KB", `${Math.round(bytes.length / 1024)} KB`)
}

// ── Helper avatars: served as WebP with alpha, within the size limits ──
{
  const AVATARS = ["rens-zwaai", "rens-zwaai-base", "rens-zwaai-hand", "rens-duim", "rens-denk", "rens-laptop", "rens-scan", "rens-peek", "rens-head"]
  const sizes = {}
  for (const name of AVATARS) {
    const res = await fetch(`${BASE}/avatar/${name}.webp`)
    const bytes = new Uint8Array(await res.arrayBuffer())
    sizes[name] = bytes.length
    const ascii = (from, to) => String.fromCharCode(...bytes.slice(from, to))
    // RIFF....WEBPVP8X with the alpha flag (0x10) in the first feature byte.
    const isWebp = ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
    const hasAlpha = ascii(12, 16) === "VP8X" && (bytes[20] & 0x10) !== 0
    check(res.status === 200 && isWebp, `${name}.webp exists and is a WebP`, `status ${res.status}`)
    check(hasAlpha, `${name}.webp has transparency`)
    if (!name.startsWith("rens-zwaai-")) {
      check(bytes.length < 40 * 1024, `${name}.webp is under 40 KB`, `${(bytes.length / 1024).toFixed(1)} KB`)
    }
  }
  const pair = sizes["rens-zwaai-base"] + sizes["rens-zwaai-hand"]
  check(pair < 50 * 1024, "rens-zwaai-base + rens-zwaai-hand are under 50 KB together", `${(pair / 1024).toFixed(1)} KB`)
}

// ── /bedankt and 404: noindex, not in the sitemap ──
{
  const sitemap = (await get("/sitemap.xml")).body
  const robotsMeta = (html) => html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? ""
  for (const path of ["/bedankt", "/bedankt?type=vraag"]) {
    const { status, body } = await get(path)
    check(status === 200, `${path} returns 200`, `got ${status}`)
    check(robotsMeta(body).includes("noindex"), `${path} has noindex`, robotsMeta(body))
  }
  check(!sitemap.includes("/bedankt"), "sitemap does not list /bedankt")
  const missing = await get("/bestaat-niet")
  check(missing.status === 404, "unknown page returns 404", `got ${missing.status}`)
  check(robotsMeta(missing.body).includes("noindex"), "404 page has noindex", robotsMeta(missing.body))
  check(/rens-scan/.test(missing.body), "404 page shows rens-scan")
  check(!/not-found|bestaat-niet|404/.test(sitemap), "sitemap does not list the 404 page")
}

// ── Helper: WhatsApp only with a number, no forbidden words ──
{
  const expected = "https://wa.me/31645686593?text="
  const url = whatsappUrl(helper.whatsapp, helper.options.whatsapp.prefill)
  check(url?.startsWith(expected) === true, "WhatsApp link goes to wa.me/31645686593", url ?? "null")
  check(
    url === `${expected}${encodeURIComponent(helper.options.whatsapp.prefill)}`,
    "WhatsApp link carries the URL-encoded prefill",
  )
  check(whatsappUrl("", helper.options.whatsapp.prefill) === null, "no WhatsApp link when helper.whatsapp is empty")
  const windowSource = await readFile(new URL("../components/helper/helper-window.tsx", import.meta.url), "utf8")
  check(
    /const whatsapp = whatsappUrl\(helper\.whatsapp/.test(windowSource) && /\{whatsapp && \(/.test(windowSource),
    "WhatsApp option is only rendered when helper.whatsapp is set",
  )
  const helperSource = await readFile(new URL("../content/helper.ts", import.meta.url), "utf8")
  checkForbidden("content/helper.ts", helperSource)
}

// ── Product demo on the homepage: only real features, "Live" only as "Binnenkort", labelled fictitious ──
{
  const source = await readFile(new URL("../content/product-demo.ts", import.meta.url), "utf8")
  checkForbidden("content/product-demo.ts", source)

  const standaloneLive = /(?<!Semi-)\bLive\b/
  const offenders = []
  const walk = (value, parent) => {
    if (typeof value === "string") {
      const isBadgedName = parent?.name === value && parent?.badge === "Binnenkort"
      if (standaloneLive.test(value) && !value.includes("Binnenkort") && !isBadgedName) offenders.push(value)
    } else if (Array.isArray(value)) value.forEach((v) => walk(v, parent))
    else if (value && typeof value === "object") Object.values(value).forEach((v) => walk(v, value))
  }
  walk(productDemo)
  check(offenders.length === 0, 'content/product-demo.ts: "Live" only together with "Binnenkort"', offenders.join(" | "))
  const live = productDemo.modes.find((m) => m.id === "live")
  check(
    live?.badge === "Binnenkort" && live.text.startsWith("Binnenkort") && !getFeature("live-modus").when && !/\b20\d\d\b/.test(live.text),
    "demo: Live has only the Binnenkort badge, no date",
  )
  const notExisting = productDemo.usesFeatures.filter((id) => getFeature(id).status !== "bestaat")
  check(notExisting.length === 0, "demo only shows features with status bestaat", notExisting.join(", "))

  const html = (await get("/")).body
  const marker = html.indexOf('data-product-demo=""')
  const from = html.indexOf(">", marker) + 1
  const to = html.lastIndexOf("<", html.indexOf("data-product-demo-caption", marker))
  const region = marker === -1 ? "" : visibleText(html.slice(from, to))
  check(visibleText(html).includes("fictieve gegevens"), 'homepage shows the label "fictieve gegevens"')
  check(
    productDemo.mails.every((m) => region.includes(m.subject)) && region.includes("Hoi Lotte"),
    "homepage HTML has the static demo: four mails and the first concept",
  )
  const liveHits = [...region.matchAll(/(?<!Semi-)\bLive\b/g)]
  check(
    liveHits.length > 0 && liveHits.every((m) => region.slice(m.index, m.index + 40).includes("Binnenkort")),
    'demo HTML: "Live" only with "Binnenkort"',
    `${liveHits.length} occurrence(s)`,
  )
  checkForbidden("demo HTML", region)
  checkPrices("demo HTML", region)
  check(!html.includes("dashboard-screenshot"), "old dashboard screenshot is gone")
}

// ── Markdown content negotiation ──
{
  const home = await get("/", "text/markdown")
  check(home.status === 200, "GET / (markdown) returns 200", `got ${home.status}`)
  check(home.headers.get("content-type")?.startsWith("text/markdown"), "GET / (markdown) has Content-Type text/markdown")
  check(/\bAccept\b/.test(home.headers.get("vary") ?? ""), "GET / (markdown) has Vary: Accept")
  check(home.body.startsWith("# "), "GET / (markdown) body is Markdown")
  checkForbidden("Markdown /", home.body)
  checkPrices("Markdown /", home.body)
  checkSoonLabelsText("Markdown /", home.body)

  const missing = await get("/bestaat-niet", "text/markdown")
  check(missing.status === 404, "404 (markdown) returns 404", `got ${missing.status}`)
  check(missing.body.startsWith("# Pagina niet gevonden"), "404 (markdown) body is Markdown")

  const html = await get("/")
  check(html.headers.get("content-type")?.startsWith("text/html"), "GET / (browser) still returns HTML")
  const ranked = await get("/", "text/markdown;q=0.5, text/html")
  check(ranked.headers.get("content-type")?.startsWith("text/html"), "HTML wins when ranked above Markdown")
  const knownPage = await get("/prijzen", "text/markdown")
  check(knownPage.status === 200, "known page with Markdown Accept is not a 404", `got ${knownPage.status}`)
}

// ── Canonical URLs: one per indexable page, query strings point to the clean URL ──
{
  const canonicals = (html) => [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1])
  const robotsOf = ({ headers, body }) => `${body.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? ""} ${headers.get("x-robots-tag") ?? ""}`

  // Every sitemap URL is clean, resolves without redirect, is indexable and is its own canonical.
  const sitemap = (await get("/sitemap.xml")).body
  const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])
  check(locs.length === PAGES.length, "sitemap: one URL per route", `${locs.length} URLs, ${PAGES.length} routes`)
  check(new Set(locs).size === locs.length, "sitemap: no duplicate URLs")
  for (const loc of locs) {
    const url = new URL(loc)
    check(
      url.origin === SITE && !url.search && !url.hash && (url.pathname === "/" || !url.pathname.endsWith("/")),
      `sitemap: ${loc} is a clean ${SITE} URL`,
    )
    const res = await get(url.pathname)
    check(res.status === 200, `sitemap: ${loc} returns 200 (no redirect)`, `got ${res.status}`)
    check(!/noindex/i.test(robotsOf(res)), `sitemap: ${loc} is not noindex`, robotsOf(res))
    const found = canonicals(res.body)
    check(found.length === 1 && found[0] === loc, `${loc} has exactly one canonical, pointing to itself`, found.join(", ") || "none")
  }
  check(!/llms|\.md</.test(sitemap), "sitemap: no llms.txt or Markdown versions")

  // Query strings never become their own canonical.
  const withQuery = {
    "/?v=4": `${SITE}/`,
    "/?utm_source=test": `${SITE}/`,
    "/prijzen?utm_source=test": `${SITE}/prijzen`,
    "/bedankt": `${SITE}/bedankt`,
    "/bedankt?type=vraag": `${SITE}/bedankt`,
  }
  for (const [path, expected] of Object.entries(withQuery)) {
    const found = canonicals((await get(path)).body)
    check(found.length === 1 && found[0] === expected, `${path} has canonical ${expected}`, found.join(", ") || "none")
  }
  const notFound = await get("/bestaat-niet")
  check(canonicals(notFound.body).length === 0, "404 page has no canonical")
  const robotTags = [...notFound.body.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1])
  check(robotTags.length === 1 && robotTags[0] === "noindex", "404 page has only noindex", robotTags.join(" | "))

  // Text versions: not indexed, and they name the real page.
  const homeLink = `<${SITE}/>; rel="canonical"`
  const versions = [
    ["Markdown /", await get("/", "text/markdown")],
    ["Markdown /?v=4", await get("/?v=4", "text/markdown")],
    ["llms.txt", await get("/llms.txt")],
  ]
  for (const [label, res] of versions) {
    check(res.headers.get("link") === homeLink, `${label}: Link header is the canonical of the homepage`, res.headers.get("link") ?? "none")
    check(/noindex/i.test(res.headers.get("x-robots-tag") ?? ""), `${label}: X-Robots-Tag noindex`, res.headers.get("x-robots-tag") ?? "none")
  }
  const markdown404 = await get("/bestaat-niet", "text/markdown")
  check(/noindex/i.test(markdown404.headers.get("x-robots-tag") ?? ""), "Markdown 404: X-Robots-Tag noindex")
  check(markdown404.headers.get("link") === null, "Markdown 404: no canonical header")

  // The noindex of the text versions must never reach the HTML of the same URL.
  check((await get("/")).headers.get("x-robots-tag") === null, "HTML /: no X-Robots-Tag")
  check((await get("/", "text/markdown;q=0.5, text/html")).headers.get("x-robots-tag") === null, "HTML / (Markdown ranked lower): no X-Robots-Tag")
  check((await get("/prijzen", "text/markdown")).headers.get("x-robots-tag") === null, "/prijzen with Markdown Accept (serves HTML): no X-Robots-Tag")
}

// ── Markdown variant never reaches an HTML visitor: Markdown first, then Googlebot on the same URL ──
{
  const GOOGLEBOT_ACCEPT = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
  const GOOGLEBOT_UA =
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.0.0 Safari/537.36"
  for (const [path, canonical] of [["/", `${SITE}/`], ["/prijzen", `${SITE}/prijzen`]]) {
    for (let round = 1; round <= 3; round++) {
      const label = `${path} round ${round}`
      const md = await get(path, "text/markdown")
      if (path === "/") {
        check(md.headers.get("content-type")?.startsWith("text/markdown"), `${label}: Markdown request gets Markdown`, md.headers.get("content-type"))
        check(/\bAccept\b/.test(md.headers.get("vary") ?? ""), `${label}: Markdown has Vary: Accept`, md.headers.get("vary"))
        check(md.headers.get("cache-control") === "private, no-store", `${label}: Markdown is private, no-store`, md.headers.get("cache-control"))
      }
      const bot = await get(path, GOOGLEBOT_ACCEPT, GOOGLEBOT_UA)
      check(bot.status === 200, `${label}: Googlebot gets 200`, `got ${bot.status}`)
      check(bot.headers.get("content-type")?.startsWith("text/html"), `${label}: Googlebot gets HTML`, bot.headers.get("content-type"))
      check(/^<!doctype html/i.test(bot.body), `${label}: Googlebot body is HTML`, bot.body.slice(0, 40))
      check(!/noindex/i.test(bot.headers.get("x-robots-tag") ?? ""), `${label}: Googlebot gets no X-Robots-Tag noindex`, bot.headers.get("x-robots-tag"))
      check(!/<meta name="robots" content="[^"]*noindex/.test(bot.body), `${label}: Googlebot gets no noindex meta`)
      const found = [...bot.body.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1])
      check(found.length === 1 && found[0] === canonical, `${label}: Googlebot gets canonical ${canonical}`, found.join(", ") || "none")
    }
  }
}

// ── Founding counter: numbers from content/pricing.ts, offer gone everywhere once all spots are taken ──
{
  check(
    foundingSpots({ ...founding, spotsTaken: 1 }).label === "Nog 4 van de 5 plekken beschikbaar",
    'founding counter with spotsTaken 1: "Nog 4 van de 5 plekken beschikbaar"',
    foundingSpots({ ...founding, spotsTaken: 1 }).label,
  )
  check(!foundingSpots({ ...founding, spotsTaken: 5 }).open, "founding offer closed at spotsTaken 5")
  check(!foundingSpots({ ...founding, spotsTaken: 7 }).open, "founding offer closed above spotsTotal")

  // The live build (current spotsTaken): counter on /prijzen and the homepage, one dot per spot.
  for (const page of ["/prijzen", "/"]) {
    const html = (await get(page)).body
    const text = visibleText(html)
    const taken = (html.match(/data-spot="taken"/g) ?? []).length
    const free = (html.match(/data-spot="free"/g) ?? []).length
    if (SPOTS.open) {
      check(text.includes(SPOTS.label), `${page}: founding counter "${SPOTS.label}"`)
      check(taken === SPOTS.taken && free === SPOTS.left, `${page}: ${SPOTS.taken} dot(s) taken, ${SPOTS.left} free`, `${taken} taken, ${free} free`)
    } else {
      check(!/founding/i.test(text) && taken + free === 0, `${page}: no founding offer (all spots taken)`)
    }
    check(!/nog maar/i.test(text), `${page}: no "nog maar" urgency`)
  }

  // The founding card on /prijzen names both the monthly price and the one-off setup fee.
  if (founding.spotsTaken < founding.spotsTotal) {
    const html = (await get("/prijzen")).body
    const card = html.match(/<div[^>]*data-founding-offer=""[\s\S]*?<\/ul>/)?.[0] ?? ""
    const text = visibleText(card)
    check(
      text.includes(`€${founding.monthlyPriceEur}`) && text.includes(`€${setupFee.amountEur}`),
      `/prijzen founding card names €${founding.monthlyPriceEur} and €${setupFee.amountEur}`,
      text,
    )
  }

  // Every text outside the components, loaded with spotsTaken overridden (no second build needed).
  const textsWith = (taken) => {
    const run = spawnSync(
      process.execPath,
      ["--no-warnings", "--import", "./scripts/lib/register-content-hooks.mjs", "scripts/lib/founding-texts.mjs"],
      { cwd: new URL("..", import.meta.url), env: { ...process.env, FOUNDING_SPOTS_TAKEN: String(taken) }, encoding: "utf8" },
    )
    if (run.status !== 0) throw new Error(`founding-texts.mjs failed:\n${run.stderr}`)
    return JSON.parse(run.stdout)
  }
  const mentions = (text) => /founding/i.test(text) || /eerste \d+ klanten/i.test(text) || text.includes(`€${founding.monthlyPriceEur}`)
  const open = textsWith(1)
  check(open.open && open.spots.label === "Nog 4 van de 5 plekken beschikbaar", "override spotsTaken 1: offer open, 4 of 5 left")
  for (const [label, text] of Object.entries(open.texts)) check(mentions(text), `spotsTaken 1: ${label} names the founding offer`)
  const closed = textsWith(5)
  check(!closed.open, "override spotsTaken 5: offer closed")
  for (const [label, text] of Object.entries(closed.texts)) check(!mentions(text), `spotsTaken 5: no founding offer in ${label}`)
  const offers = JSON.parse(closed.texts["JSON-LD"])["@graph"].find((n) => n["@type"] === "SoftwareApplication").offers
  check(
    offers.length === plans.length && offers.every((o) => plans.some((p) => p.name === o.name)),
    "spotsTaken 5: JSON-LD keeps exactly the regular plans",
    offers.map((o) => o.name).join(", "),
  )
  check(
    plans.every((p) => p.monthlyPriceEur === null || closed.texts["llms.txt"].includes(`€${p.monthlyPriceEur}`)),
    "spotsTaken 5: llms.txt keeps the regular prices",
  )
  const pricingComponents = await Promise.all(
    ["../components/sections/pricing-plans.tsx", "../components/home/pricing-teaser.tsx"].map((f) => readFile(new URL(f, import.meta.url), "utf8")),
  )
  check(
    pricingComponents.every((src) => /\{foundingOpen && \(/.test(src)),
    "pricing components render the founding card only while foundingOpen",
  )
}

// ── Mailtijd-calculator: formula, defaults on the pages, no savings claims ──
{
  check(monthlyHours({ mailsPerDay: 25, minutesPerMail: 4 }) === 35, "calculator: 25 × 4 × 21 / 60 = 35 hours")
  check(workdays(35) === 4.5, "calculator: 35 hours ≈ 4,5 workdays", `${workdays(35)}`)
  check(mailTime.days(workdays(35)) === "Dat is ongeveer 4,5 werkdagen", "calculator: “Dat is ongeveer 4,5 werkdagen”", mailTime.days(workdays(35)))
  check(monthlyHours({ mailsPerDay: 150, minutesPerMail: 15 }) === 788 && workdays(788) === 98.5, "calculator: 150 × 15 → 788 hours, 98,5 workdays")
  check(mailTime.mails.defaultValue === 25 && mailTime.minutes.defaultValue === 4, "calculator defaults: 25 mails, 4 minutes")
  check(
    mailTime.mails.min === 5 && mailTime.mails.max === 150 && mailTime.mails.step === 5 &&
      mailTime.minutes.min === 1 && mailTime.minutes.max === 15 && mailTime.minutes.step === 1,
    "calculator ranges: 5–150 step 5, 1–15 step 1",
  )
  check(
    mailTime.sportschool.mailsPerDay === 30 && mailTime.sportschool.minutesPerMail === 3,
    "calculator on /sportscholen: 30 mails, 3 minutes",
  )
  const pagesWithCalculator = { "/": "±35 uur per maand", "/prijzen": "±35 uur per maand", "/sportscholen": "±32 uur per maand" }
  for (const [page, hours] of Object.entries(pagesWithCalculator)) {
    const html = (await get(page)).body
    const text = visibleText(html)
    check(html.includes("data-mail-time=") && text.includes(hours), `${page}: calculator shows ${hours}`)
    check(text.includes(mailTime.note), `${page}: calculator note “Geen garantie of belofte”`)
  }
  check(
    visibleText((await get("/prijzen")).body).includes("Bij ±525 mails per maand past Professional."),
    "/prijzen: “Bij ±525 mails per maand past Professional.”",
  )

  const SAVINGS = /bespaar|besparing|bespaart/i
  for (const file of ["../content/mail-time.ts", "../components/sections/mail-time-calculator.tsx", "../components/sections/mail-time.tsx"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8")
    check(!SAVINGS.test(source), `${file.slice(3)}: no savings words (bespaar, besparing, bespaart)`, source.match(SAVINGS)?.[0])
    check(!/\d+\s?%/.test(source), `${file.slice(3)}: no percentages`)
  }
  for (const page of Object.keys(pagesWithCalculator)) {
    check(!SAVINGS.test(visibleText((await get(page)).body)), `${page}: no savings words on the page`)
  }
}

// ── Bedrijfsgegevens: KvK-nummer en adres uit content/site.ts, geen leeg btw-label ──
{
  const KVK = "42213617"
  const ADDRESS = "Akelei 33, 4007 TC Tiel"
  const VAT = "NL005589616B57"
  const CONTROLLER = `MailMind, handelsnaam van R. van Arkelen (eenmanszaak), ${ADDRESS}, KvK ${KVK}, btw-id ${VAT}, rens@mailmind.nl`
  check(company.kvk === KVK, `content/site.ts: KvK-nummer is ${KVK}`, company.kvk)
  check(company.vatId === VAT, `content/site.ts: btw-id is ${VAT}`, company.vatId)
  check(/^NL\d{9}B\d{2}$/.test(company.vatId), "content/site.ts: btw-id is NL + 9 digits + B + 2 digits", company.vatId)
  check(companyAddressLine === ADDRESS, `content/site.ts: adres is ${ADDRESS}`, companyAddressLine)
  check(companyLegalNote === "handelsnaam van R. van Arkelen (eenmanszaak)", "content/site.ts: handelsnaam van R. van Arkelen (eenmanszaak)")
  check(companyLine === `MailMind · KvK ${KVK} · btw ${VAT} · ${ADDRESS}`, "content/site.ts: company line", companyLine)
  if (!company.vatId) check(!/btw/i.test(companyLine) && !/btw/i.test(companySummary), "no btw-id in the company line while vatId is empty")

  const footerOf = (html) => html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ""
  // "exclusief btw" / "excl. btw:" bij prijzen is prima; een btw-label of -nummer zonder waarde niet.
  // "Btw:" met hoofdletter is een label, "excl. btw:" niet (vandaar zonder i-vlag).
  const VAT_LABEL = /[Bb]tw-?(id|ID|nummer)|[Bb]tw-identificatienummer|(?<!\. )\bBtw\s*:|\b[Vv][Aa][Tt]\s?[Ii][Dd]\b/
  const PLACEHOLDER = /nog bevestigd|\bTODO\b|volgt na de KvK|nog niet bekend|nog in te vullen|\[(adres|kvk)[^\]]*\]|xxxx/i
  for (const page of [...PAGES, "/bestaat-niet"]) {
    const html = (await get(page)).body
    const text = visibleText(html)
    const footer = visibleText(footerOf(html))
    check(footer.includes(companyLine), `${page}: footer shows "${companyLine}"`, footer.slice(-120))
    check(footer.includes(`KvK ${KVK}`), `${page}: footer has KvK ${KVK}`)
    check(footer.includes(`btw ${VAT}`), `${page}: footer has btw ${VAT}`)
    if (!company.vatId) {
      check(!/btw/i.test(footer), `${page}: footer has no btw while vatId is empty`)
      check(!VAT_LABEL.test(text), `${page}: no btw-id label while vatId is empty`, text.match(VAT_LABEL)?.[0])
    }
    check(!PLACEHOLDER.test(text), `${page}: no placeholders for company details`, text.match(PLACEHOLDER)?.[0])
    check(!/<(dt|dd)[^>]*>\s*<\/(dt|dd)>/.test(withoutScripts(html)), `${page}: no empty labels or values`)
    check(!/\bKvK\b(?!\s*\d{8})/.test(text), `${page}: every "KvK" has a number`)
  }

  // /contact: the company details block is visible with every field.
  {
    const html = (await get("/contact")).body
    const block = html.match(/<section[^>]*data-company-details=""[\s\S]*?<\/section>/)?.[0] ?? ""
    const text = visibleText(block)
    check(Boolean(block) && !/\bhidden\b|sr-only/.test(block.slice(0, block.indexOf(">"))), "/contact: company details block is shown")
    for (const value of ["MailMind", "Handelsnaam van R. van Arkelen (eenmanszaak)", ADDRESS, `KvK ${KVK}`, "rens@mailmind.nl"]) {
      check(text.includes(value), `/contact: company details show "${value}"`, text)
    }
    if (!company.vatId) check(!/btw/i.test(text), "/contact: no btw row while vatId is empty")
    check(/<dt[^>]*>Btw-id<\/dt>\s*<dd[^>]*>NL005589616B57<\/dd>/.test(block), `/contact: company details show "Btw-id: ${VAT}"`)
  }

  // /privacy: controller with the full company details, "Laatst bijgewerkt" matches the sitemap date.
  {
    const text = visibleText((await get("/privacy")).body)
    check(text.includes(`Verantwoordelijk voor de verwerking: ${CONTROLLER}.`), "/privacy: controller with KvK, btw-id and address", CONTROLLER)
    check(text.includes(VAT), `/privacy: company details include ${VAT}`)
    const months = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"]
    const [y, m, d] = routes.find((r) => r.path === "/privacy").lastModified.split("-").map(Number)
    const date = `${d} ${months[m - 1]} ${y}`
    check(text.includes(`Laatst bijgewerkt: ${date}`), `/privacy: "Laatst bijgewerkt: ${date}" matches lastModified`)
    // The "Wijzigingen" section points to the date where it actually is: below it, at the bottom.
    const changes = text.indexOf("Onderaan deze pagina zie je bij")
    check(!/datum bovenaan/i.test(text), '/privacy: no "datum bovenaan" (the date is at the bottom)')
    check(changes !== -1 && text.indexOf("Laatst bijgewerkt:") > changes, '/privacy: "Laatst bijgewerkt" sits below the "Wijzigingen" text')
  }

  // JSON-LD Organization: PostalAddress and KvK identifier, no vatID while empty.
  {
    const block = jsonLdBlocks((await get("/")).body)[0] ?? "{}"
    const org = (JSON.parse(block)["@graph"] ?? []).find((n) => n["@type"] === "Organization") ?? {}
    const a = org.address ?? {}
    check(
      a["@type"] === "PostalAddress" && a.streetAddress === "Akelei 33" && a.postalCode === "4007 TC" &&
        a.addressLocality === "Tiel" && a.addressCountry === "NL",
      "JSON-LD: Organization address is a PostalAddress in Tiel, NL",
      JSON.stringify(a),
    )
    const id = org.identifier ?? {}
    check(id["@type"] === "PropertyValue" && id.propertyID === "KvK" && id.value === KVK, `JSON-LD: identifier KvK ${KVK}`, JSON.stringify(id))
    if (!company.vatId) check(!("vatID" in org) && !/vatID|btw/i.test(block), "JSON-LD: no vatID while vatId is empty")
    check(org.vatID === VAT, `JSON-LD: Organization vatID is ${VAT}`, org.vatID)
  }

  // llms.txt and the Markdown versions carry the same short line.
  {
    const llms = (await get("/llms.txt")).body
    const md = (await get("/", "text/markdown")).body
    const md404 = (await get("/bestaat-niet", "text/markdown")).body
    for (const [label, body] of [["llms.txt", llms], ["Markdown /", md], ["Markdown 404", md404]]) {
      check(body.includes(companySummary), `${label}: company details`, companySummary)
      check(body.includes(`KvK ${KVK}`) && body.includes(ADDRESS), `${label}: KvK ${KVK} and ${ADDRESS}`)
      check(body.includes(`btw-id ${VAT}`), `${label}: btw-id ${VAT}`)
      if (!company.vatId) check(!VAT_LABEL.test(body), `${label}: no btw-id label while vatId is empty`)
    }
  }
  check(site.email === "rens@mailmind.nl", "content/site.ts: e-mail is rens@mailmind.nl")
}

// ── Homepage: the security line (lock + "Meer over veiligheid") says mail is not used for training ──
{
  const html = (await get("/")).body
  const line = html.match(/<p[^>]*>(?:(?!<\/p>)[\s\S])*?<\/p>\s*<a[^>]*href="\/veiligheid"[^>]*>(?:(?!<\/a>)[\s\S])*?Meer over veiligheid/)?.[0] ?? ""
  check(visibleText(line).includes("niet gebruikt om AI te trainen"), 'homepage security line: "niet gebruikt om AI te trainen"', visibleText(line))
}

// The source list of the BANNED block below, shared with later blocks (built once, there).
let ALL_SOURCES = []

// ── Verwerkersovereenkomst: Training als inrichtingsfase, inzage tijdens de inrichting, subverwerkers gesplitst ──
{
  const INSIGHT =
    "Tijdens de inrichting bekijk ik (Rens) je mail. Dat is nodig om categorieën, kennisbank en doorstuurregels goed in te stellen. Dit is vastgelegd in de verwerkersovereenkomst."
  const GROUP_TITLES = ["Voor de MailMind-dienst", "Alleen voor deze website"]
  const BANNED = [
    ["jullie antwoorden zelf vanuit je eigen mailprogramma", /jullie antwoorden zelf vanuit je eigen mailprogramma/i],
    ["variant: antwoord(t) zelf vanuit het/je eigen mailprogramma", /antwoord\w* (nog )?zelf vanuit (je|het) eigen mailprogramma/i],
    ["zolang de overeenkomst loopt", /zolang de overeenkomst loopt/i],
    // Besluiten 10-11: concept bij opzeggingen na doorsturen, founding betaalt de opstartkosten, Live zonder datum.
    ["schrijft hier geen antwoord", /schrijft hier geen antwoord/i],
    ["kwijtgescholden", /kwijtgescholden/i],
    ["geen opstartkosten", /geen opstartkosten/i],
    ["gratis inrichting", /gratis inrichting/i],
    ["begin 2027", /begin 2027/i],
    // Besluiten 12-11: geen EU-only-claim (OpenAI kan in de VS verwerken), roadmap zonder datums.
    ["verwerkt in de EU", /verwerkt in de EU/i],
    ["blijft in de EU", /blijft in de EU/i],
    ["alleen in Europa", /alleen in Europa/i],
    ["alleen in de EU", /alleen in de EU/i],
    ["kwartaal met jaartal (Q1 2027)", /\bQ[1-4] 20\d\d\b/],
  ]

  // Everything a visitor, crawler or LLM can get: full HTML (incl. the RSC payload), llms.txt, Markdown versions,
  // and the content source files themselves.
  const sources = []
  for (const page of [...PAGES, "/bedankt", "/bestaat-niet"]) sources.push([`${page} (HTML)`, (await get(page)).body])
  sources.push(["llms.txt", (await get("/llms.txt")).body])
  sources.push(["Markdown /", (await get("/", "text/markdown")).body])
  sources.push(["Markdown 404", (await get("/bestaat-niet", "text/markdown")).body])
  const contentDir = new URL("../content/", import.meta.url)
  for (const file of (await readdir(contentDir)).filter((f) => f.endsWith(".ts"))) {
    sources.push([`content/${file}`, await readFile(new URL(file, contentDir), "utf8")])
  }
  ALL_SOURCES = sources
  for (const [phrase, pattern] of BANNED) {
    const hits = sources.filter(([, text]) => pattern.test(text)).map(([label]) => label)
    check(hits.length === 0, `nowhere: "${phrase}"`, hits.join(", "))
  }

  // Every piece of text that matches the pattern, as [label, text]: each <section> (or the whole page when the match
  // sits outside one), each meta description, each JSON-LD string, and each heading block in llms.txt and Markdown.
  const unitsWith = (pattern) =>
    sources
      .filter(([label]) => !label.startsWith("content/"))
      .flatMap(([label, body]) => {
        if (!label.endsWith("(HTML)")) return body.split(/^(?=#{1,6} )/m).map((block) => [label, block])
        const markup = withoutScripts(body)
        const outside = visibleText(markup.replace(/<section[\s\S]*?<\/section>/g, " "))
        return [
          ...[...markup.matchAll(/<section[\s\S]*?<\/section>/g)].map((m) => [label, visibleText(m[0])]),
          ...(pattern.test(outside) ? [[label, visibleText(markup)]] : []),
          ...[...markup.matchAll(/<meta[^>]*content="([^"]*)"/g)].map((m) => [`${label} meta`, m[1]]),
          ...jsonLdBlocks(body).flatMap((b) => [...b.matchAll(/"(?:[^"\\]|\\.)*"/g)].map((m) => [`${label} JSON-LD`, m[0]])),
        ]
      })
      .filter(([, text]) => pattern.test(text))

  // Storage location (15-12): wherever "Helsinki" is named, the back-ups in "Duitsland" are named in the same section.
  {
    const units = unitsWith(/Helsinki/)
    const missing = units.filter(([, text]) => !text.includes("Duitsland")).map(([label]) => label)
    check(units.length > 0 && missing.length === 0, 'everywhere "Helsinki" is named, "Duitsland" (back-ups) is named in the same section', missing.join(", ") || "no mention found")
  }

  // Two-step verification is live (15-12): never next to "Binnenkort" (also the text of the soon badge) or "In ontwikkeling".
  {
    const units = unitsWith(/tweestapsverificatie|\b2fa\b/i)
    const soon = units.filter(([, text]) => /binnenkort|in ontwikkeling/i.test(text)).map(([label]) => label)
    check(units.length > 0 && soon.length === 0, 'nowhere "Tweestapsverificatie" or "2FA" with "Binnenkort", "In ontwikkeling" or a soon badge', soon.join(", ") || "no mention found")
    check(getFeature("2fa").status === "bestaat", 'content/features.ts: "2fa" has status "bestaat"')

    // Not mandatory for customers (15-12): no "verplicht" in the same card, list item, paragraph or text line.
    // HTML is split at the end of each block, but a <dt> stays with its <dd> and a heading with the text below it.
    const TFA = /tweestapsverificatie|\b2fa\b|extra code/i
    const blocks = sources.flatMap(([label, body]) => {
      if (label.startsWith("content/")) return body.split(/^ *\},?\r?$/m).map((block) => [label, block])
      if (!label.endsWith("(HTML)")) return body.split("\n").map((line) => [label, line])
      return [
        ...withoutScripts(body).split(/<\/(?:dd|li|p|section|div)>/).map((block) => [label, visibleText(block)]),
        ...[...body.matchAll(/<meta[^>]*content="([^"]*)"/g)].map((m) => [`${label} meta`, m[1]]),
        ...jsonLdBlocks(body).flatMap((b) => [...b.matchAll(/"(?:[^"\\]|\\.)*"/g)].map((m) => [`${label} JSON-LD`, m[0]])),
      ]
    }).filter(([, text]) => TFA.test(text))
    const mandatory = blocks.filter(([, text]) => /verplicht/i.test(text)).map(([label]) => label)
    check(blocks.length > 0 && mandatory.length === 0, 'nowhere "verplicht" in the same card or sentence as "Tweestapsverificatie", "2FA" or "extra code"', [...new Set(mandatory)].join(", ") || "no mention found")
  }

  // /veiligheid (15-12): two-step verification, retention and back-up cards. The terms come from the privacy statement.
  {
    const html = (await get("/veiligheid")).body
    const cards = (id) => {
      const section = html.match(new RegExp(`<section[^>]*aria-labelledby="${id}-title"[\\s\\S]*?</section>`))?.[0] ?? ""
      return [...section.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => ({ title: visibleText(m[1]), text: visibleText(m[2]) }))
    }
    const follows = (list, before, titles) => {
      const i = list.findIndex((c) => c.title === before)
      return i !== -1 && titles.every((title, n) => list[i + 1 + n]?.title === title)
    }
    const control = cards("controle")
    const data = cards("data")
    check(follows(control, "Spam- en phishingfilter", ["Tweestapsverificatie"]), '/veiligheid: card "Tweestapsverificatie" after "Spam- en phishingfilter"', control.map((c) => c.title).join(" | "))
    check(follows(data, "Opslag in de EU", ["Bewaartermijn", "Elke nacht een back-up"]), '/veiligheid: cards "Bewaartermijn" and "Elke nacht een back-up" after "Opslag in de EU"', data.map((c) => c.title).join(" | "))

    const retention = privacyPage.sections.find((s) => s.title === "Hoe lang we gegevens bewaren").paragraphs.join(" ")
    const term = retention.match(/afgehandeld, bewaren we standaard (\d+) maanden/)?.[1]
    const [, min, max] = retention.match(/van (\d+) tot (\d+) maanden/) ?? []
    const backup = retention.match(/maximaal (\d+) dagen in een back-up/)?.[1]
    const textOf = (title) => data.find((c) => c.title === title)?.text ?? ""
    check(
      Boolean(term && min && max) && textOf("Bewaartermijn").includes(`na ${term} maanden`) && textOf("Bewaartermijn").includes(`van ${min} tot ${max} maanden`),
      `/veiligheid: "Bewaartermijn" matches the privacy statement (${term} months, ${min} to ${max})`,
      textOf("Bewaartermijn"),
    )
    check(
      Boolean(backup) && textOf("Elke nacht een back-up").includes(`maximaal ${backup} dagen`),
      `/veiligheid: "Elke nacht een back-up" matches the privacy statement (${backup} days)`,
      textOf("Elke nacht een back-up"),
    )
    const banned = [/\brestic\b/i, /storage ?box/i, /falkenstein/i, /verwerkt in de EU/i, /in ontwikkeling/i].filter((p) => p.test(html)).map(String)
    check(banned.length === 0, '/veiligheid: no "restic", "Storage Box", "Falkenstein", "verwerkt in de EU" or "In ontwikkeling"', banned.join(", "))
  }

  check(visibleText((await get("/hoe-het-werkt")).body).includes("inrichtingsfase"), '/hoe-het-werkt mentions "inrichtingsfase"')

  // Setup: Rens sets MailMind up, the customer supplies the facts and checks them.
  const SETUP = "Rens richt MailMind in: categorieën, kennisbank en doorstuurregels. Jij levert je tijden, prijzen en vaste afspraken aan en controleert of het klopt."
  for (const page of ["/hoe-het-werkt", "/sportscholen"]) {
    check(visibleText((await get(page)).body).includes(SETUP), `${page}: who does what during the setup`)
  }

  // ── Opstarten /sportscholen (1-13): text checks 1-7 and 13 here, layout checks 8-12 in the Chrome block ──
  {
    const html = (await get("/sportscholen")).body
    const text = visibleText(html)
    for (const item of sportscholen.onboarding.items) {
      const missing = [item.title, item.text, item.meta].filter((part) => !text.includes(part))
      check(missing.length === 0, `/sportscholen Opstarten: step "${item.title}" shows title, text and label`, missing.join(" | "))
    }
    const setupCount = text.split(sportscholen.onboarding.intro).length - 1
    check(sportscholen.onboarding.intro === SETUP && setupCount === 1, "/sportscholen Opstarten: the intro (who does what) appears exactly once", `${setupCount}x`)
    check(!text.includes("Rens bekijkt je mail en richt MailMind in"), '/sportscholen: no "Rens bekijkt je mail en richt MailMind in"')
    const oldTitles = ["Start in Training", "Kennisbank en inrichting"].filter((t) => text.includes(t))
    check(oldTitles.length === 0, '/sportscholen: no "Start in Training" or "Kennisbank en inrichting"', oldTitles.join(", "))
    // 13: the labels use the accent badge, never the orange "soon" tone (that means "not available yet").
    const stepsList = html.match(/<section[^>]*id="opstarten"[\s\S]*?(<ol[^>]*>[\s\S]*?<\/ol>)/)?.[1] ?? ""
    const metas = [...stepsList.matchAll(/<div[^>]*data-step-meta[^>]*>[\s\S]*?<\/div>/g)].map((m) => m[0])
    check(
      metas.length === sportscholen.onboarding.items.length &&
        !/text-warning|bg-warning-soft/.test(stepsList) &&
        metas.every((m) => m.includes("text-accent-text")),
      "/sportscholen Opstarten: labels in the accent tone, no orange soon tone in the list",
      `${metas.length} label(s)`,
    )
  }

  // Roadmap: features with status "binnenkort" carry no year or quarter, only the badge.
  const DATE = /\bQ[1-4]\b|\b20\d\d\b|\bbegin 20|\bkwartaal\b/i
  for (const f of roadmap) {
    check(!f.when && !DATE.test(`${f.title} ${f.description}`), `roadmap "${f.id}": no year or quarter`, f.when ?? f.description)
  }
  for (const [label, text] of sources.filter(([l]) => l === "llms.txt" || l.startsWith("Markdown"))) {
    const dated = text.split("\n").filter((line) => /\(binnenkort/i.test(line) && DATE.test(line))
    check(dated.length === 0, `${label}: "binnenkort" lines without a date`, dated.join(" | "))
  }
  {
    const dated = sources
      .filter(([l]) => l.endsWith("(HTML)"))
      .filter(([, html]) => /Binnenkort\s*(·|&middot;|<!-- -->\s*·)/.test(html))
      .map(([l]) => l)
    check(dated.length === 0, 'HTML: the "Binnenkort" badge carries no date', dated.join(", "))
  }

  // No double period in visible text, llms.txt, Markdown or JSON-LD (an ellipsis "..." is fine).
  {
    const DOUBLE = /(?<!\.)\.\.(?!\.)/
    const texts = sources
      .filter(([l]) => !l.startsWith("content/"))
      .flatMap(([label, body]) =>
        label.endsWith("(HTML)")
          ? [[label, visibleText(body)], ...jsonLdBlocks(body).map((b) => [`${label} JSON-LD`, b])]
          : [[label, body]],
      )
    const hits = texts
      .filter(([, text]) => DOUBLE.test(text))
      .map(([label, text]) => `${label}: …${text.slice(Math.max(0, text.search(DOUBLE) - 30), text.search(DOUBLE) + 5)}`)
    check(hits.length === 0, 'nowhere a double period ".."', hits.join(" | "))
  }

  for (const page of ["/veiligheid", "/privacy"]) {
    const html = (await get(page)).body
    const text = visibleText(html)
    for (const title of GROUP_TITLES) {
      const headings = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1].replace(/&amp;/g, "&"))
      check(headings.includes(title), `${page} has the heading "${title}"`, headings.join(" | "))
    }
    check(text.includes(INSIGHT), `${page} has the sentence about insight during the setup`)
    check(text.includes("Verenigde Staten"), `${page} names "Verenigde Staten"`)
    // Hetzner stays in the subprocessor list under the service group; only the short texts drop the name.
    {
      const service = visibleText(html.match(/data-subprocessor-group="dienst"[\s\S]*?<\/table>/)?.[0] ?? "")
      check(service.includes("Hetzner Online GmbH"), `${page}: "Hetzner Online GmbH" under "Voor de MailMind-dienst"`)
      check(service.includes("Servers in een datacenter in Helsinki, Finland, en back-ups in een datacenter in Duitsland."), `${page}: Hetzner's role names the datacenter in Helsinki and the back-ups in Germany`)
    }
    if (page === "/privacy") {
      check(
        text.includes("Na het einde van de overeenkomst kies je binnen 30 dagen of je je gegevens terugkrijgt of dat we ze wissen. Daarna wissen we alles van je bedrijf, behalve een vastlegging zonder persoonsgegevens dat we gewist hebben. In back-ups staan je gegevens dan nog maximaal 30 dagen."),
        "/privacy: retention after the agreement matches the verwerkersovereenkomst",
      )
    }
    // Each subprocessor sits under its own group heading.
    for (const sp of subprocessors) {
      const block = html.match(new RegExp(`data-subprocessor-group="${sp.group}"[\\s\\S]*?</table>`))?.[0] ?? ""
      check(visibleText(block).includes(sp.name), `${page}: ${sp.name} is listed under ${sp.group}`)
    }
  }
}

// ── Subverwerkers gelijk aan het dashboard (besluit 17-12): Brevo erbij, Microsoft alleen voor de eigen mailbox van MailMind ──
// The texts are written out here on purpose: reading them from content/site.ts would let a removed row or sentence pass.
{
  const BREVO = {
    name: "Brevo (Sendinblue SAS)",
    role: "Verstuurt meldingen en mail vanuit het dashboard, en antwoorden voor bedrijven zonder eigen verzendserver.",
    location: "EU",
  }
  const MICROSOFT = {
    name: "Microsoft Ireland Operations Ltd.",
    role: "Onze eigen mailbox, waar supportberichten en meldingen aan MailMind binnenkomen.",
    location: "EU/EFTA (Nederland); verwerking ook in de Verenigde Staten mogelijk",
  }
  const SERVICE = ["Hetzner Online GmbH", "OpenAI Ireland Ltd.", BREVO.name, MICROSOFT.name]
  const NOTE =
    "De mailbox van je bedrijf staat bij de aanbieder die je bedrijf zelf heeft gekozen. Die aanbieder is geen subverwerker van MailMind."
  // Literally the dashboard's sentence about the basis for transfers (18-12).
  const TRANSFER =
    "Gaan gegevens naar een land buiten de Europese Economische Ruimte, dan gebeurt dat op basis van de standaardcontractbepalingen van de Europese Commissie of een adequaatheidsbesluit."

  // Per group: the rows as [name, role, location], and the text between its table and the next group or the section end.
  const groupsOf = (html) =>
    [...withoutScripts(html).matchAll(/data-subprocessor-group="(\w+)"([\s\S]*?)<\/table>([\s\S]*?)(?=<div[^>]*data-subprocessor-group=|<\/section>)/g)].map((m) => ({
      id: m[1],
      rows: [...m[2].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
        .map((row) => [...row[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((cell) => visibleText(cell[1])))
        .slice(1),
      below: visibleText(m[3]),
    }))

  const lists = {}
  for (const page of ["/privacy", "/veiligheid"]) {
    const html = (await get(page)).body
    const groups = groupsOf(html)
    const captions = [...html.matchAll(/<caption[^>]*>([\s\S]*?)<\/caption>/g)].map((m) => visibleText(m[1]))
    check(captions.includes("Subverwerkers van MailMind: Voor de MailMind-dienst"), `${page}: caption "Subverwerkers van MailMind: Voor de MailMind-dienst"`, captions.join(" | "))
    lists[page] = groups.map(({ id, rows }) => ({ id, rows }))
    const service = groups.find((g) => g.id === "dienst") ?? { rows: [], below: "" }
    const names = service.rows.map((r) => r[0])
    check(names.join("|") === SERVICE.join("|"), `${page}: service group is Hetzner, OpenAI, Brevo, Microsoft, in that order`, names.join(", ") || "no rows found")
    for (const sp of [BREVO, MICROSOFT]) {
      const row = service.rows.find((r) => r[0] === sp.name) ?? []
      check(row[1] === sp.role && row[2] === sp.location, `${page}: role and location of ${sp.name} match the dashboard`, row.join(" | ") || "row missing")
    }
    check(service.below.startsWith(NOTE), `${page}: "Die aanbieder is geen subverwerker van MailMind." directly below the service table`, service.below.slice(0, 120) || "nothing below the table")
    check(service.below === `${NOTE} ${TRANSFER}`, `${page}: the sentence about transfers outside the EEA directly below it`, service.below.slice(NOTE.length) || "sentence missing")
  }
  check(
    lists["/privacy"].length === 2 && JSON.stringify(lists["/privacy"]) === JSON.stringify(lists["/veiligheid"]),
    "/privacy and /veiligheid show the same list of subprocessors",
  )

  const llms = (await get("/llms.txt")).body
  check(llms.includes(`- ${BREVO.name} (${BREVO.location}): ${BREVO.role}`), "llms.txt: Brevo with role and location")
  check(llms.includes(NOTE), 'llms.txt: "Die aanbieder is geen subverwerker van MailMind."')
  check(llms.includes(TRANSFER), "llms.txt: the sentence about transfers outside the EEA")

  // The service group also holds Microsoft, which never handles customer mail: no "(je mail)" in its heading or caption.
  const yourMail = ALL_SOURCES.filter(([, text]) => text.includes("(je mail)")).map(([label]) => label)
  check(ALL_SOURCES.length > 0 && yourMail.length === 0, 'nowhere "(je mail)"', yourMail.join(", "))

  // Microsoft never in the same table row or sentence as customer mail, except in the denial.
  const DENIAL = /Niet voor de mail van je bedrijf\.?/g
  const CUSTOMER_MAIL = /klantmail|\bje mail\b|mail van (je bedrijf|klanten)|Exchange/i
  const sentences = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z‘“"])/)
  const units = ALL_SOURCES.flatMap(([label, body]) => {
    if (!label.endsWith("(HTML)")) return body.split("\n").flatMap((line) => (line.startsWith("- ") ? [line] : sentences(line))).map((t) => [label, t])
    const markup = withoutScripts(body)
    return [
      ...[...markup.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map((m) => visibleText(m[0])),
      ...markup.split(/<\/(?:p|li|dd|dt|td|th|h[1-6]|div|section)>/).flatMap((block) => sentences(visibleText(block))),
      ...[...markup.matchAll(/<meta[^>]*content="([^"]*)"/g)].flatMap((m) => sentences(m[1])),
      ...jsonLdBlocks(body).flatMap((b) => [...b.matchAll(/"(?:[^"\\]|\\.)*"/g)].flatMap((m) => sentences(m[0]))),
    ].map((t) => [label, t])
  }).filter(([, text]) => text.includes("Microsoft"))
  const wrong = units.filter(([, text]) => CUSTOMER_MAIL.test(text.replace(DENIAL, "")))
  check(
    units.length > 0 && wrong.length === 0,
    'nowhere "Microsoft" in the same row or sentence as customer mail',
    wrong.map(([label, text]) => `${label}: ${text.slice(0, 100)}`).join(" | ") || "no mention found",
  )
}

// ── Pilotbewijs Bushido (akkoord 24-11): verleden tijd, alleen op /sportscholen#pilot, homepage, founding-kaart en llms.txt ──
{
  check(showPilot, "pilot: showPilot is true")
  check(pilot.intro.includes("liep van mei tot november 2026"), 'pilot: intro says "liep van mei tot november 2026"')

  {
    const html = (await get("/sportscholen")).body
    const text = visibleText(html)
    check(html.includes('id="pilot"'), '/sportscholen: section has id="pilot"')
    check(text.includes("Getest bij Sportschool Bushido in Tiel."), '/sportscholen: "Getest bij Sportschool Bushido in Tiel."')
    check(text.includes(pilot.intro), "/sportscholen: pilot intro")
    for (const r of pilot.results) {
      check(text.includes(r.label) && text.includes(r.value), `/sportscholen: pilot result "${r.label}" = "${r.value}"`)
    }
    for (const point of pilot.points) check(text.includes(point), `/sportscholen: pilot point "${point.slice(0, 40)}…"`)
    check(text.includes(pilot.footnote), "/sportscholen: pilot footnote")
  }
  check(visibleText((await get("/")).body).includes(pilot.homeLine), "/: pilot line in the sportschool block")
  {
    const html = (await get("/prijzen")).body
    const text = visibleText(html)
    check(text.includes(pilot.pricingLine), "/prijzen: pilot line in the founding card")
    check(text.includes(pilot.pricingLink.label), `/prijzen: link "${pilot.pricingLink.label}"`)
    check(html.includes('href="/sportscholen#pilot"'), '/prijzen: link to "/sportscholen#pilot"')
  }
  check((await get("/llms.txt")).body.includes(pilot.llms), "llms.txt: pilot sentence")

  // Bushido only where it belongs.
  for (const page of ["/hoe-het-werkt", "/veiligheid", "/demo", "/contact", "/privacy", "/over", "/bedankt", "/bestaat-niet"]) {
    check(!visibleText((await get(page)).body).includes("Bushido"), `${page}: no "Bushido" in the visible text`)
  }
  for (const file of ["mail-time.ts", "product-demo.ts"]) {
    const source = await readFile(new URL(`../content/${file}`, import.meta.url), "utf8")
    check(!/bushido|pilot/i.test(source), `content/${file}: no "Bushido" and no "pilot"`, source.match(/bushido|pilot/i)?.[0])
  }

  // No review markup and no Bushido in any JSON-LD block.
  {
    const hits = ALL_SOURCES.filter(([l]) => l.endsWith("(HTML)")).flatMap(([label, html]) =>
      jsonLdBlocks(html)
        .flatMap((block) => ["Bushido", "Review", "aggregateRating", "ratingValue"].filter((w) => block.includes(w)))
        .map((w) => `${label}: ${w}`),
    )
    check(hits.length === 0, 'JSON-LD: no "Bushido", "Review", "aggregateRating" or "ratingValue"', hits.join(", "))
  }

  // No image of Bushido: no file under public/ and no src, srcset or href with "bushido".
  {
    const files = await readdir(new URL("../public/", import.meta.url), { recursive: true })
    const named = files.filter((f) => /bushido/i.test(f))
    check(named.length === 0, 'public/: no file with "bushido" in the name', named.join(", "))
    const ATTR = /\b(src|srcset|href)="[^"]*bushido/i
    const hits = ALL_SOURCES.filter(([l, html]) => l.endsWith("(HTML)") && ATTR.test(html)).map(([l]) => l)
    check(hits.length === 0, 'HTML: no src, srcset or href with "bushido"', hits.join(", "))
  }

  const PILOT_BANNED = [
    ["the names Ginger, Dante or Jos", /\b(Ginger|Dante|Jos)\b/],
    ["zelf (iets) bouwen", /zelf (iets |software )?(met AI )?(bouwen|bouwt|gebouwd|maken)/i],
    ["eigen omgeving/programma", /eigen (omgeving|programma)/i],
    ["onze eerste (pilot)klant", /onze eerste (pilot)?klant/i],
    ["Bushido gebruikt / werkt met / is klant", /Bushido (gebruikt|werkt met|is (een )?klant)/i],
    ["klanten zoals Sportschool Bushido", /klant(en)? (zoals|als) Sportschool Bushido/i],
    ["number of cancellations or trial requests (79/36 before)", /\b(79|36)\b[^.<]{0,60}(opzegging|proef)/i],
    ["number of cancellations or trial requests (79/36 after)", /(opzegging|proef)[^.<]{0,60}\b(79|36)\b/i],
  ]
  for (const [phrase, pattern] of PILOT_BANNED) {
    const hits = ALL_SOURCES.filter(([, text]) => pattern.test(text)).map(([label]) => label)
    check(hits.length === 0, `nowhere: ${phrase}`, hits.join(", "))
  }
  {
    const hits = ALL_SOURCES.filter(([, text]) => text.includes("1,5 uur") && !text.includes("schatting")).map(([l]) => l)
    check(hits.length === 0, 'typing time "1,5 uur" only as an estimate ("schatting")', hits.join(", "))
  }
  check(founding.spotsTaken === 0, "founding.spotsTaken is 0", `${founding.spotsTaken}`)
}

// ── Footer and socials: links from content/site.ts, no platform scripts, cookie anchor, sameAs ──
{
  const PLATFORM = /<(script|iframe)\b[^>]*\bsrc="[^"]*(linkedin\.com|instagram\.com|facebook\.com|facebook\.net|tiktok\.com)/i
  const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
  const escapeHtml = (s) => s.replace(/&/g, "&amp;")
  check(socials.length >= 5, "content/site.ts: five socials (LinkedIn, Instagram, Facebook, TikTok, WhatsApp)", socials.map((s) => s.id).join(", "))
  check(
    socials.find((s) => s.id === "whatsapp")?.url === `https://wa.me/${helper.whatsapp.replace(/\D/g, "")}`,
    "content/site.ts: WhatsApp uses the number of the helper",
  )
  for (const page of [...PAGES, "/bestaat-niet"]) {
    const html = (await get(page)).body
    const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ""
    for (const s of socials) {
      check(footer.includes(`href="${escapeHtml(s.url)}"`), `${page}: footer links to ${s.name}`, s.url)
    }
    const socialLinks = [...withoutScripts(html).matchAll(/<a\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((tag) => socials.some((s) => attr(tag, "href") === escapeHtml(s.url)))
    for (const tag of socialLinks) {
      const href = attr(tag, "href")
      check(attr(tag, "rel") === "noopener noreferrer", `${page}: ${href} has rel="noopener noreferrer"`, tag)
      check(attr(tag, "target") === "_blank", `${page}: ${href} opens in a new tab`, tag)
      const iconOnly = attr(tag, "data-social") !== undefined
      if (iconOnly) check(Boolean(attr(tag, "aria-label")), `${page}: icon button ${href} has an aria-label`, tag)
    }
    check(!PLATFORM.test(html), `${page}: no <script> or <iframe> from LinkedIn, Instagram, Facebook or TikTok`, html.match(PLATFORM)?.[0])
    const line = visibleText(html.match(/<p[^>]*data-company-line=""[\s\S]*?<\/p>/)?.[0] ?? "")
    check(
      line.startsWith(`© ${new Date().getFullYear()} ${companyLine}`) && line.endsWith("· Geen trackingcookies"),
      `${page}: footer bottom line with © and "Geen trackingcookies"`,
      line,
    )
    check(/<a[^>]*href="\/privacy#cookies"[^>]*>Geen trackingcookies<\/a>/.test(footer), `${page}: "Geen trackingcookies" links to /privacy#cookies`)
  }
  // Icon buttons: one per social, each with its own aria-label, on every page footer and on /over and /contact.
  for (const page of ["/", "/over", "/contact"]) {
    const html = (await get(page)).body
    const lists = html.match(/data-social-links=""/g)?.length ?? 0
    check(lists === (page === "/" ? 1 : 2), `${page}: social icon row ${page === "/" ? "in the footer" : "in the footer and on the page"}`, String(lists))
    for (const s of socials) {
      check(html.includes(`aria-label="${s.label}"`), `${page}: aria-label "${s.label}"`)
    }
  }
  check(/\sid="cookies"/.test((await get("/privacy")).body), '/privacy has an element with id="cookies"')

  const block = jsonLdBlocks((await get("/")).body)[0] ?? "{}"
  const org = (JSON.parse(block)["@graph"] ?? []).find((n) => n["@type"] === "Organization") ?? {}
  const sameAs = org.sameAs ?? []
  for (const s of socials.filter((s) => s.profile)) check(sameAs.includes(s.url), `JSON-LD sameAs: ${s.name}`, JSON.stringify(sameAs))
  check(!sameAs.some((u) => u.includes("wa.me")), "JSON-LD sameAs: no WhatsApp", JSON.stringify(sameAs))
  check(sameAs.length === 4, "JSON-LD sameAs: the four platforms", JSON.stringify(sameAs))

  const llms = (await get("/llms.txt")).body
  const md = (await get("/", "text/markdown")).body
  const md404 = (await get("/bestaat-niet", "text/markdown")).body
  for (const [label, body] of [["llms.txt", llms], ["Markdown /", md], ["Markdown 404", md404]]) {
    for (const s of socials) check(body.includes(s.url), `${label}: names ${s.name}`, s.url)
  }
}

// ── /over: story, quote with photo, three cards, contact block; logo in the footer; founder ──
{
  const html = (await get("/over")).body
  const text = visibleText(html)
  const ALT = "Rens van Arkelen, oprichter van MailMind"
  check(/<title>Over MailMind \| Rens van Arkelen<\/title>/.test(html), '/over: title "Over MailMind | Rens van Arkelen"')
  check(
    meta(html, "name", "description") ===
      "MailMind is opgericht door Rens van Arkelen. Je inbox gesorteerd en je antwoorden klaar, met altijd een mens aan het roer.",
    "/over: meta description",
    meta(html, "name", "description"),
  )
  check(/<h1[^>]*>Over <span class="accent-text">MailMind<\/span><\/h1>/.test(html), '/over: h1 "Over MailMind" with MailMind in the accent gradient')
  check(text.includes("vlak voor het slapengaan"), "/over: the quote")
  check(text.includes("“Het idee kwam op een avond") && text.includes("echte sportschool.”"), "/over: quote has typographic quotation marks")
  check(text.includes("Oprichter MailMind"), '/over: "Oprichter MailMind"')
  check(!/Wie erachter zit/i.test(text), '/over: no heading "Wie erachter zit" any more')

  // Exactly one photo of Rens: the small round one directly after the quote, with name and role beside it.
  const main = withoutScripts(html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? html)
  const photos = [...main.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((tag) => /rens/i.test(tag) || tag.includes(`alt="${ALT}"`))
  check(photos.length === 1, "/over: exactly one photo of Rens", String(photos.length))
  const figure = main.match(/<figure[^>]*data-over-quote=""[\s\S]*?<\/figure>/)?.[0] ?? ""
  const caption = figure.match(/<\/blockquote>\s*<figcaption[\s\S]*?<\/figcaption>/)?.[0] ?? ""
  const face = caption.match(/<img\b[^>]*>/)?.[0] ?? ""
  check(Boolean(caption), "/over: the caption follows the quote directly")
  check(/rens-face/.test(face) && face.includes(`alt="${ALT}"`), `/over: round photo after the quote with alt "${ALT}"`, face)
  check(/\brounded-full\b/.test(face) && /\bsize-14\b/.test(face), "/over: the photo is round, 56 px", face)
  check(/\swidth="56"/.test(face) && /\sheight="56"/.test(face) && /\bobject-cover\b/.test(face), "/over: the photo is 56×56, object-fit cover", face)
  // Fixed 1x/2x/3x files straight from the original: no next/image optimizer, so no second compression.
  const FACE_SET = { "1x": "/over/rens-face-56.webp", "2x": "/over/rens-face-112.webp", "3x": "/over/rens-face-168.webp" }
  const srcset = face.match(/\ssrcSet="([^"]*)"/i)?.[1] ?? ""
  for (const [density, path] of Object.entries(FACE_SET)) {
    check(srcset.includes(`${path} ${density}`), `/over: photo srcset has ${density} (${path})`, srcset)
    const res = await fetch(BASE + path)
    const bytes = Buffer.from(await res.arrayBuffer())
    const width = bytes.readUInt16LE(26) & 0x3fff
    const height = bytes.readUInt16LE(28) & 0x3fff
    const size = Number(path.match(/-(\d+)\.webp$/)[1])
    check(res.status === 200 && width === size && height === size, `${path} exists and is ${size}×${size}`, `status ${res.status}, ${width}×${height}`)
  }
  check(face.includes(`src="${FACE_SET["1x"]}"`) && !/_next\/image/.test(face), "/over: photo is served as is, not through the image optimizer", face)
  check(visibleText(caption).includes("Rens van Arkelen Oprichter MailMind"), '/over: "Rens van Arkelen" and "Oprichter MailMind" beside the photo', visibleText(caption))
  check(!/%2Frens\.[^&"]*webp/.test(html), "/over: the large 4:5 photo is gone")
  const overDir = new URL("../public/over/", import.meta.url)
  const files = await readdir(overDir)
  check(
    [...files].sort().join(",") === "rens-face-112.webp,rens-face-168.webp,rens-face-56.webp",
    "public/over: only the three face files (nothing unused)",
    files.join(", "),
  )
  check(!files.some((f) => f.endsWith(".png")), "public/over: no original PNG", files.join(", "))
  for (const file of files) {
    const bytes = await readFile(new URL(file, overDir))
    const isWebp = bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP"
    const chunks = []
    for (let i = 12; isWebp && i + 8 <= bytes.length; ) {
      const size = bytes.readUInt32LE(i + 4)
      chunks.push(bytes.subarray(i, i + 4).toString("latin1"))
      i += 8 + size + (size & 1)
    }
    const metaChunks = chunks.filter((c) => ["EXIF", "XMP ", "ICCP"].includes(c))
    check(isWebp && metaChunks.length === 0 && !bytes.includes(Buffer.from("Exif\0\0")), `public/over/${file}: WebP without EXIF or other metadata`, chunks.join(", "))
  }

  // Three cards and the contact block.
  for (const title of ["Altijd een mens aan het roer", "Ik richt het zelf voor je in", "Je praat altijd met mij"]) {
    check(/<h2[^>]*>/.test(html) && html.includes(`>${title}</h2>`), `/over: card "${title}"`)
  }
  const contact = html.match(/<section[^>]*data-over-contact=""[\s\S]*?<\/section>/)?.[0] ?? ""
  const wa = socials.find((s) => s.id === "whatsapp")
  check(contact.includes("Vragen? Je praat direct met mij."), "/over: contact block heading")
  check(Boolean(wa) && new RegExp(`<a[^>]*href="${wa.url}"[^>]*>App Rens`).test(contact), '/over: contact block "App Rens" links to WhatsApp')
  check(contact.includes('href="mailto:rens@mailmind.nl"'), "/over: contact block links to rens@mailmind.nl")
  check(contact.includes('data-social-links=""'), "/over: contact block has the social icons")
  check(visibleText(contact).includes(helper.responseTime), `/over: contact block says "${helper.responseTime}"`)
  check(!/<img\b/.test(contact), "/over: contact block has no image")

  // Organization JSON-LD: founder.
  const org = (JSON.parse(jsonLdBlocks((await get("/")).body)[0] ?? "{}")["@graph"] ?? []).find((n) => n["@type"] === "Organization") ?? {}
  check(
    org.founder?.["@type"] === "Person" && org.founder?.name === "Rens van Arkelen" && org.founder?.jobTitle === "Oprichter",
    'JSON-LD: Organization founder is the Person "Rens van Arkelen", Oprichter',
    JSON.stringify(org.founder),
  )

  // llms.txt carries the new /over texts.
  const llms = (await get("/llms.txt")).body
  for (const phrase of ["vlak voor het slapengaan", "Altijd een mens aan het roer", "Ik richt het zelf voor je in", "Je praat altijd met mij"]) {
    check(llms.includes(phrase), `llms.txt: /over text "${phrase}"`)
  }

  // Footer: logo linking to the homepage and the tagline, on every page.
  for (const page of [...PAGES, "/bestaat-niet"]) {
    const footer = (await get(page)).body.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ""
    const brand = footer.match(/<div[^>]*data-footer-brand=""[\s\S]*?<\/p>/)?.[0] ?? ""
    check(/<a[^>]*href="\/"[^>]*>[\s\S]*?mailmind-logo/.test(brand), `${page}: footer logo links to /`)
    check(visibleText(brand).includes("Je inbox gesorteerd. Je antwoorden klaar. Jij beslist."), `${page}: footer tagline under the logo`)
  }
}

// ── Homepage hero: animated example (final state in the HTML), no envelope, new notes ──
{
  const html = (await get("/")).body
  const hero = html.match(/<section[^>]*data-hero=""[\s\S]*?<\/section>/)?.[0] ?? ""
  const demo = hero.match(/<div[^>]*data-hero-demo=""[^>]*>/)?.[0] ?? ""
  const heroText = visibleText(hero)
  check(heroText.includes("dan zet ik je op de lijst"), 'hero: the full draft is in the HTML ("dan zet ik je op de lijst")')
  check(heroText.includes("Hoi Lotte, leuk dat je mee wilt doen! Zaterdag om 10:00 is er een groepsles"), "hero: the draft starts as written in content/home.ts")
  check(heroText.includes("Verstuurd ✓ na jouw klik"), 'hero: "Verstuurd ✓ na jouw klik" in the HTML')
  check(heroText.includes("Ontvangstbevestiging verstuurd") && heroText.includes("Bron: Rooster · kennisbank"), "hero: receipt line and draft source")
  check(!/\b(Goedkeuren|Verbeteren|Afwijzen)\b/.test(heroText), "hero: only the Versturen button, no old actions")
  check(/role="img"/.test(demo), 'hero example has role="img"', demo)
  check(
    demo.includes(
      'aria-label="Voorbeeld: een proefles-mail krijgt direct een ontvangstbevestiging en een conceptantwoord uit de kennisbank. Het antwoord gaat pas weg na jouw klik."',
    ),
    "hero example has the aria-label",
    demo,
  )
  check(!/data-anim/.test(demo), "hero example: the server renders the final state (no data-anim)")
  const inner = hero.slice(hero.indexOf(demo))
  check(/^<div[^>]*data-hero-demo=""[^>]*><div aria-hidden="true">/.test(inner), "hero example: its contents are aria-hidden")
  check(!/<(button|a)\b|tabindex=/i.test(inner.slice(0, inner.indexOf("</section>"))), "hero example: no focusable button, link or cursor")
  // The old envelope outline and its travelling light are gone; the dot grid stays.
  check(!/M112 72 H528/.test(hero) && !/stroke-dasharray|sweep/.test(hero), "hero: no envelope outline or light")
  check(/<div[^>]*data-signal-field=""[^>]*><\/div>/.test(hero), "hero: dot grid without an SVG inside")
  check(!/<svg[^>]*viewBox="0 0 640 520"/.test(hero), "hero: no envelope SVG")
  // Notes under the buttons.
  const notes = visibleText(hero.match(/<ul[^>]*>[\s\S]*?<\/ul>/)?.[0] ?? "")
  check(notes.includes("Werkt met je eigen mailbox"), 'hero notes: "Werkt met je eigen mailbox"', notes)
  check(notes.includes("Opzeggingen en betalingen gaan altijd naar een mens"), 'hero notes: "Opzeggingen en betalingen gaan altijd naar een mens"', notes)
  // Storage and AI facts stay on the homepage, at the security line with the lock.
  const text = visibleText(html)
  check(text.includes("Opslag in de EU (Finland en Duitsland)"), 'homepage security line: "Opslag in de EU (Finland en Duitsland)"')
  check(text.includes("niet gebruikt om AI te trainen"), 'homepage still says "niet gebruikt om AI te trainen"')
}

// ── Footer: no horizontal scroll at 320, 360 and 390 px (Chrome; PW_CHANNEL=msedge for Edge) ──
{
  const { chromium } = await import("playwright-core")
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome", headless: true })
  for (const width of [320, 360, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    for (const path of ["/", "/over", "/contact", "/privacy"]) {
      await page.goto(`${BASE}${path}`, { waitUntil: "load" })
      const r = await page.evaluate(() => {
        const footer = document.querySelector("footer")
        const inner = window.innerWidth
        const wide = [...footer.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().right > inner + 0.5)
          .slice(0, 3)
          .map((el) => `<${el.tagName.toLowerCase()}> ${(el.textContent ?? "").trim().slice(0, 30)}`)
        return { inner, scroll: document.documentElement.scrollWidth, footer: footer.scrollWidth - footer.clientWidth, wide }
      })
      check(
        r.scroll <= r.inner && r.footer <= 0 && r.wide.length === 0,
        `${width}px ${path}: footer has no horizontal scroll`,
        `scrollWidth ${r.scroll} > ${r.inner}; ${r.wide.join(" | ")}`,
      )
      if (path === "/over") check(r.scroll <= r.inner, `${width}px /over: page has no horizontal scroll`, `scrollWidth ${r.scroll} > ${r.inner}`)
      if (path === "/") {
        const hero = await page.evaluate(() => {
          const el = document.querySelector("[data-hero]")
          return { right: Math.max(...[...el.querySelectorAll("*")].map((n) => n.getBoundingClientRect().right)), inner: window.innerWidth }
        })
        check(r.scroll <= r.inner, `${width}px /: page has no horizontal scroll`, `scrollWidth ${r.scroll} > ${r.inner}`)
        check(hero.right <= hero.inner + 0.5, `${width}px /: nothing in the hero sticks out`, `${hero.right} > ${hero.inner}`)
      }
    }
    await page.close()
  }

  // Hero example: with reduced motion the final state is shown at once and nothing is animated.
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto(`${BASE}/`, { waitUntil: "load" })
    await page.waitForTimeout(1500)
    const s = await page.evaluate(() => {
      const demo = document.querySelector("[data-hero-demo]")
      const op = (sel) => [...demo.querySelectorAll(sel)].map((n) => Number(getComputedStyle(n).opacity))
      const byText = (text) => [...demo.querySelectorAll("span")].find((n) => n.textContent === text)
      return {
        anim: demo.hasAttribute("data-anim"),
        words: op("p span span").filter((o) => o !== 1).length,
        done: Number(getComputedStyle(byText("Verstuurd ✓ na jouw klik")).opacity),
        idle: Number(getComputedStyle(byText("Versturen")).opacity),
      }
    })
    check(!s.anim, "hero example, reduced motion: the animation does not start")
    check(s.words === 0, "hero example, reduced motion: the whole draft is visible", `${s.words} words hidden`)
    check(s.done === 1 && s.idle === 0, 'hero example, reduced motion: the button shows "Verstuurd ✓ na jouw klik"', JSON.stringify(s))
    await page.close()
  }

  // Hero example with motion: it starts after load, and its height never changes during the loop (CLS 0).
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(`${BASE}/`, { waitUntil: "load" })
    const heights = new Set()
    let started = false
    for (let t = 0; t < 10000; t += 500) {
      const r = await page.evaluate(() => {
        const demo = document.querySelector("[data-hero-demo]")
        return { h: Math.round(demo.getBoundingClientRect().height), anim: demo.hasAttribute("data-anim") }
      })
      heights.add(r.h)
      started ||= r.anim
      await page.waitForTimeout(500)
    }
    check(started, "hero example: the animation runs after load")
    check(heights.size === 1, "hero example: its height stays the same during the whole loop", [...heights].join(", "))
    await page.close()
  }
  // Opstarten /sportscholen (8-12): labels line up at 1280 px, stay inside their card at 390 px; /hoe-het-werkt has no labels.
  {
    const measure = async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      await page.goto(`${BASE}/sportscholen`, { waitUntil: "load" })
      await page.evaluate(() => document.querySelector("#opstarten ol").scrollIntoView({ block: "center" }))
      await page.waitForTimeout(1500)
      const r = await page.evaluate(() => {
        const cards = [...document.querySelectorAll("#opstarten ol > li")].map((li) => {
          const card = li.getBoundingClientRect()
          const label = li.querySelector("[data-step-meta] > span")?.getBoundingClientRect()
          return {
            height: card.height,
            labelTop: label?.top ?? null,
            inside: !!label && label.left >= card.left && label.right <= card.right && label.top >= card.top && label.bottom <= card.bottom,
          }
        })
        return { cards, inner: window.innerWidth, scroll: document.documentElement.scrollWidth }
      })
      await page.close()
      return r
    }
    const spread = (values) => Math.max(...values) - Math.min(...values)
    const wide = await measure(1280)
    const tops = wide.cards.map((c) => c.labelTop)
    check(
      wide.cards.length === 4 && tops.every((t) => t !== null) && spread(tops) <= 2,
      "1280px /sportscholen Opstarten: the four labels sit at the same height (within 2 px)",
      tops.map((t) => t?.toFixed(1)).join(", "),
    )
    const heights = wide.cards.map((c) => c.height)
    check(wide.cards.length === 4 && spread(heights) <= 2, "1280px /sportscholen Opstarten: the four cards are equally tall (within 2 px)", heights.map((h) => h.toFixed(1)).join(", "))
    const narrow = await measure(390)
    check(narrow.scroll <= narrow.inner, "390px /sportscholen: page has no horizontal scroll", `scrollWidth ${narrow.scroll} > ${narrow.inner}`)
    check(
      narrow.cards.length === 4 && narrow.cards.every((c) => c.inside),
      "390px /sportscholen Opstarten: every label stays inside its own card",
      narrow.cards.map((c) => c.inside).join(", "),
    )
    const how = (await get("/hoe-het-werkt")).body
    const lists = [...how.matchAll(/<ol[^>]*>[\s\S]*?<\/ol>/g)].map((m) => m[0]).filter((ol) => ol.includes("step-number"))
    check(
      lists.length > 0 && lists.every((ol) => !ol.includes("data-step-meta") && !ol.includes("rounded-full border px-2.5")),
      "/hoe-het-werkt: numbered-list cards carry no label (no badge in the list)",
      `${lists.length} list(s)`,
    )
  }
  await browser.close()
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed")
process.exit(failures ? 1 : 0)
