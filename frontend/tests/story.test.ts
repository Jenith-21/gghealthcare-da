import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { paidOrDash } from "../src/components/gg/bits"
import { billPerVisit, changePctLabel, countArrow, formatCount, moneyArrow } from "../src/lib/gg/format"
import { addDays, buildDataset, classifyType, horizonTreatment, inRange, roundTo, type Visit } from "../src/lib/gg/prepare"
import { bubbleDetail, gynaeBridge, gynaeFunnel, gynaeLabel, maternityCheck, newReturning, salesMix, salesStory, serviceValues, topChange, topDecile, visitMix } from "../src/lib/gg/story"

const here = path.dirname(fileURLToPath(import.meta.url))
const dataset = buildDataset(
  readFileSync(path.resolve(here, "../public/data/appointments.csv"), "utf8"),
  readFileSync(path.resolve(here, "../public/data/gg_website_fees.csv"), "utf8"),
)
const year = { start: "2025-12-01", end: "2026-11-30" }
const priorYear = { start: "2024-12-01", end: "2025-11-30" }
const decMay = { start: "2025-12-01", end: "2026-05-31" }
const decMayPrior = { start: "2024-12-01", end: "2025-05-31" }

function within(actual: number, expected: number) {
  const scale = Math.max(Math.abs(expected), 1)
  expect(Math.abs(actual - expected) / scale).toBeLessThanOrEqual(0.01)
}

function charged(visits: Visit[]) {
  return visits.filter((visit) => visit.basis !== "No invoice found" && visit.payer !== "No charge")
}

function average(visits: Visit[]) {
  return visits.length ? visits.reduce((sum, visit) => sum + visit.revenue, 0) / visits.length : null
}

describe("gynaecology treatments, full years", () => {
  const view = gynaeBridge(dataset.visits, year, priorYear)
  const row = (type: string) => view.types.find((item) => item.type === type)

  it("matches the treatments, with payer inside the row", () => {
    within(view.change, -99702)
    const scan = row("Combined Consultation and Ultrasound")
    const initial = row("Gynaecology Consultation (initial)")
    const follow = row("Follow Up Gynaecology Consultation (in person)")
    const remote = row("Follow Up Gynaecology Consultation (remote)")
    expect(countArrow(scan?.visitsPrev ?? 0, scan?.visitsCur ?? 0)).toBe("660 → 640")
    expect(changePctLabel(scan?.visitsPrev ?? 0, scan?.visitsCur ?? 0)).toBe("−3.0%")
    expect(moneyArrow(scan?.revPrev ?? 0, scan?.revCur ?? 0)).toBe("£448,112 → £523,705")
    expect(changePctLabel(scan?.revPrev ?? 0, scan?.revCur ?? 0)).toBe("+16.9%")
    within(scan?.change ?? 0, 75594)
    expect(scan?.selfPayVisits).toBe(364)
    within(scan?.selfPayAvg ?? 0, 720)
    expect(scan?.insuredVisits).toBe(276)
    within(scan?.insuredAvg ?? 0, 948)
    const scanVisits = dataset.visits.filter((visit) => visit.service === "Gynaecology" && inRange(visit.date, year) && gynaeLabel(visit) === "Combined Consultation and Ultrasound")
    const scanBilled = charged(scanVisits)
    expect(scan?.billVisits).toBe(scanBilled.length)
    expect(scan?.billRevenue).toBeCloseTo(scanBilled.reduce((sum, visit) => sum + visit.revenue, 0), 5)
    expect(scan?.billSelfPay).toBeCloseTo(average(scanBilled.filter((visit) => visit.payer === "Self-pay")) ?? NaN, 5)
    expect(scan?.billInsured).toBeCloseTo(average(scanBilled.filter((visit) => visit.payer === "Insured")) ?? NaN, 5)
    expect(scanBilled.some((visit) => visit.payer === "No charge" || visit.basis === "No invoice found")).toBe(false)
    expect(billPerVisit(1, 588, 588, null)).toBe("£588 (£588 / —)")
    expect(countArrow(initial?.visitsPrev ?? 0, initial?.visitsCur ?? 0)).toBe("482 → 291")
    expect(changePctLabel(initial?.visitsPrev ?? 0, initial?.visitsCur ?? 0)).toBe("−39.6%")
    expect(moneyArrow(initial?.revPrev ?? 0, initial?.revCur ?? 0)).toBe("£269,776 → £172,046")
    expect(changePctLabel(initial?.revPrev ?? 0, initial?.revCur ?? 0)).toBe("−36.2%")
    within(initial?.change ?? 0, -97730)
    expect(initial?.selfPayVisits).toBe(216)
    within(initial?.selfPayAvg ?? 0, 482)
    expect(initial?.insuredVisits).toBe(74)
    within(initial?.insuredAvg ?? 0, 919)
    expect(countArrow(follow?.visitsPrev ?? 0, follow?.visitsCur ?? 0)).toBe("272 → 181")
    expect(changePctLabel(follow?.visitsPrev ?? 0, follow?.visitsCur ?? 0)).toBe("−33.5%")
    expect(moneyArrow(follow?.revPrev ?? 0, follow?.revCur ?? 0)).toBe("£169,614 → £92,962")
    expect(changePctLabel(follow?.revPrev ?? 0, follow?.revCur ?? 0)).toBe("−45.2%")
    within(follow?.change ?? 0, -76652)
    expect(remote?.visitsPrev).toBe(40)
    expect(remote?.visitsCur).toBe(71)
    within(remote?.change ?? 0, 9040)
    expect(view.types.some((item) => item.type.startsWith("Insured"))).toBe(false)
    expect(view.types.map((item) => item.revCur)).toEqual([...view.types.map((item) => item.revCur)].sort((a, b) => b - a))
    expect(view.total.type).toBe("Total")
    expect(view.total.fee).toBeNull()
    expect(view.types.some((item) => item.type === "Total")).toBe(false)
    expect(view.total.visitsPrev).toBe(view.types.reduce((sum, item) => sum + item.visitsPrev, 0))
    expect(view.total.visitsCur).toBe(view.types.reduce((sum, item) => sum + item.visitsCur, 0))
    expect(view.total.revPrev).toBeCloseTo(view.types.reduce((sum, item) => sum + item.revPrev, 0), 5)
    expect(view.total.revCur).toBeCloseTo(view.types.reduce((sum, item) => sum + item.revCur, 0), 5)
    const allBilled = charged(dataset.visits.filter((visit) => visit.service === "Gynaecology" && inRange(visit.date, year)))
    expect(view.total.billVisits).toBe(allBilled.length)
    expect(view.total.billRevenue).toBeCloseTo(allBilled.reduce((sum, visit) => sum + visit.revenue, 0), 5)
    expect(view.total.billSelfPay).toBeCloseTo(average(allBilled.filter((visit) => visit.payer === "Self-pay")) ?? NaN, 5)
    expect(view.total.billInsured).toBeCloseTo(average(allBilled.filter((visit) => visit.payer === "Insured")) ?? NaN, 5)
    expect(changePctLabel(0, 4)).toBe("new")
    expect(changePctLabel(0, 0)).toBe("—")
  })
})

describe("gynae funnel, Dec–May against the previous Dec–May", () => {
  const view = gynaeFunnel(dataset.visits, decMay, dataset.maxDate)

  it("counts the same new patients and the same return rate", () => {
    expect(view.previous.patients).toBe(472)
    expect(view.current.patients).toBe(344)
    expect(roundTo(view.previous.returnRate, 1)).toBe(32.6)
    expect(roundTo(view.current.returnRate, 1)).toBe(32.6)
    expect(Math.round(view.previous.followOn)).toBe(279)
    expect(Math.round(view.current.followOn)).toBe(291)
    expect(view.topOfFunnel).toBe(true)
    expect(view.verdict).toContain("top of the funnel")
  })

  it("splits the cohort by entry type", () => {
    const count = (cohort: typeof view.current, label: string) => cohort.entries.find((entry) => entry.label === label)?.patients ?? 0
    expect(count(view.previous, "Insured initials")).toBe(62)
    expect(count(view.current, "Insured initials")).toBe(28)
    expect(count(view.previous, "Self-pay initials")).toBe(165)
    expect(count(view.current, "Self-pay initials")).toBe(93)
    expect(count(view.previous, "Self-pay consult + scan")).toBe(148)
    expect(count(view.current, "Self-pay consult + scan")).toBe(153)
    expect(count(view.previous, "Insured consult + scan")).toBe(97)
    expect(count(view.current, "Insured consult + scan")).toBe(70)
  })
})

describe("gynae funnel, last 12 months uses the same eligible months", () => {
  const view = gynaeFunnel(dataset.visits, year, dataset.maxDate)

  it("matches Dec–May against the previous Dec–May", () => {
    expect(view.currentWindow).toEqual(decMay)
    expect(view.previousWindow).toEqual(decMayPrior)
    expect(view.previous.patients).toBe(472)
    expect(view.current.patients).toBe(344)
    expect(view.caption).toContain("1 Dec 2025 – 31 May 2026")
    expect(view.caption).toContain("1 Dec 2024 – 31 May 2025")
  })
})

describe("new and returning patients, full year", () => {
  const view = newReturning(dataset.visits, year, dataset.minDate, priorYear)

  it("matches the patient and revenue split", () => {
    expect(view.current[0].patients).toBe(1596)
    expect(Math.round(view.current[0].revenue)).toBe(1154296)
    expect(view.current[1].patients).toBe(478)
    expect(Math.round(view.current[1].revenue)).toBe(548467)
    expect(view.previous).toBeNull()
  })
})

describe("best customers across all data", () => {
  const view = topDecile(dataset.visits, null)

  it("matches the top 10%", () => {
    expect(view).toBeTruthy()
    if (!view) return
    expect(view.patients).toBe(416)
    expect(roundTo(view.revenueShare, 1)).toBe(46.4)
    expect(Math.round(view.minimum)).toBe(1838)
    expect(Math.round(view.average)).toBe(4251)
    expect(roundTo(view.visits, 1)).toBe(5.8)
    expect(view.tenure).toBe(181)
    expect(view.firstService.find((row) => row.service === "Gynaecology")?.patients).toBe(299)
    expect(view.payers.find((row) => row.payer === "Insured")?.patients).toBe(233)
    expect(view.payers.find((row) => row.payer === "Self-pay")?.patients).toBe(181)
  })
})

describe("best customers in a period, against the previous period", () => {
  const current = topDecile(dataset.visits, year)
  const previous = topDecile(dataset.visits, priorYear)

  it("ranks each period on its own revenue and rounds the tenth down", () => {
    expect(current).toBeTruthy()
    expect(previous).toBeTruthy()
    if (!current || !previous) return
    expect(current.patients).toBe(Math.floor(current.cohort * 0.1))
    expect(previous.patients).toBe(Math.floor(previous.cohort * 0.1))
    expect(current.patients).toBe(207)
    expect(previous.patients).toBe(238)
    expect(roundTo(current.revenueShare, 1)).toBe(42.4)
    expect(roundTo(previous.revenueShare, 1)).toBe(45.3)
    expect(Math.round(current.minimum)).toBe(1721)
    expect(Math.round(previous.minimum)).toBe(1617)
    expect(Math.round(current.average)).toBe(3485)
    expect(Math.round(previous.average)).toBe(3679)
    expect(roundTo(current.visits, 1)).toBe(4.1)
    expect(roundTo(previous.visits, 1)).toBe(4.7)
    expect(Math.round(current.tenure ?? 0)).toBe(70)
    expect(Math.round(previous.tenure ?? 0)).toBe(64)
    expect(topChange(current.patients, previous.patients, "percent")).toEqual({ text: "13.0%", direction: "down" })
    expect(topChange(roundTo(current.revenueShare, 1), roundTo(previous.revenueShare, 1), "points")).toEqual({ text: "2.9 pts", direction: "down" })
    expect(topChange(Math.round(current.minimum), Math.round(previous.minimum), "percent")).toEqual({ text: "6.4%", direction: "up" })
    expect(topChange(Math.round(current.average), Math.round(previous.average), "percent")).toEqual({ text: "5.3%", direction: "down" })
    expect(topChange(roundTo(current.visits, 1), roundTo(previous.visits, 1), "percent")).toEqual({ text: "12.8%", direction: "down" })
    expect(topChange(Math.round(current.tenure ?? 0), Math.round(previous.tenure ?? 0), "days")).toEqual({ text: "6 days", direction: "up" })
  })
})

describe("best customers on the story card and in a fixed window", () => {
  const story = salesStory(dataset.visits, dataset.priceItems, year, dataset.minDate, dataset.maxDate)
  const all = topDecile(dataset.visits, null)

  it("keeps the story-card sentence on all data", () => {
    const sentence = story.sentences.find((line) => line.toLowerCase().includes("top 10%"))
    expect(all).toBeTruthy()
    expect(story.sentences.length).toBeLessThanOrEqual(5)
    expect(story.sentences.every((line) => line.trim().split(/\s+/).filter(Boolean).length <= 25)).toBe(true)
    expect(story.sentences.some((line) => line.startsWith("The gynae hole is new consultations"))).toBe(true)
    expect(story.sentences).toContain("Each visit is billed 6.6% more on average (tests and procedures added on the day).")
    expect(sentence).toContain("46.4%")
    expect(sentence).toContain("Gynaecology")
    expect(sentence).toContain("71.9%")
    expect(all?.patients).toBe(416)
    expect(Math.round(all?.minimum ?? 0)).toBe(1838)
    expect(Math.round(all?.average ?? 0)).toBe(4251)
    expect(roundTo(all?.visits ?? 0, 1)).toBe(5.8)
    expect(all?.tenure).toBe(181)
  })

  it("scores both cohorts on the first 180 days, and only patients who have that window", () => {
    const values = serviceValues(dataset.visits, year, priorYear, dataset.maxDate)
    const history = new Map<string, typeof dataset.visits>()
    for (const visit of dataset.visits) {
      const list = history.get(visit.patientId) ?? []
      list.push(visit)
      history.set(visit.patientId, list)
    }
    const expected = (window: { start: string; end: string }) => {
      const people = dataset.visits.filter((visit) => visit.isFirstVisit && visit.service === "Gynaecology" && visit.firstVisitDate >= window.start && visit.firstVisitDate <= window.end && addDays(visit.date, 180) <= dataset.maxDate)
      const total = people.reduce((sum, person) => {
        const end = addDays(person.date, 180)
        const revenue = (history.get(person.patientId) ?? []).reduce((inner, visit) => (visit.date >= person.date && visit.date <= end ? inner + visit.revenue : inner), 0)
        return sum + revenue
      }, 0)
      return { patients: people.length, average: people.length ? total / people.length : 0 }
    }
    const current = expected(year)
    const previous = expected(priorYear)
    const gynae = values.find((row) => row.service === "Gynaecology")
    const everyone = dataset.visits.filter((visit) => visit.isFirstVisit && visit.service === "Gynaecology" && visit.firstVisitDate >= year.start && visit.firstVisitDate <= year.end)
    expect(current.patients).toBeGreaterThanOrEqual(30)
    expect(current.patients).toBeLessThan(everyone.length)
    expect(gynae?.patients).toBe(current.patients)
    expect(gynae?.averageValue).toBeCloseTo(current.average, 5)
    expect(gynae?.previousAverage).toBeCloseTo(previous.average, 5)
    expect(values.every((row) => row.patients >= 30)).toBe(true)
  })

  it("adds up what the top 10% spent, by service line", () => {
    const spend = all?.spend.reduce((sum, row) => sum + row.revenue, 0) ?? 0
    expect(Math.round(spend)).toBe(Math.round((all?.patients ?? 0) * (all?.average ?? 0)))
    expect(all?.spend[0]?.service).toBe("Gynaecology")
  })
})

describe("maternity packages across all data", () => {
  const view = maternityCheck(dataset.visits, { start: dataset.minDate, end: dataset.maxDate }, dataset.minDate, dataset.maxDate)

  it("is about 46 patients and a median in the £8–13k band", () => {
    within(view.patients, 46)
    expect(view.median ?? 0).toBeGreaterThanOrEqual(8000)
    expect(view.median ?? 0).toBeLessThanOrEqual(13000)
  })
})

describe("price list mix, full year", () => {
  const view = salesMix(dataset.visits, dataset.priceItems, year)

  it("lists unsold fee-page treatments as rarely sold", () => {
    const names = view.rare.map((row) => row.name)
    for (const name of ["Erectile Dysfunction Package", "Sexual Health Package for Men", "Well-Man Package", "Testicular Ultrasound", "Male Fertility Package", "Asthma Review Package"]) {
      expect(names).toContain(name)
    }
  })

  it("maps insured and self-pay types onto the same fee-page treatment", () => {
    expect(classifyType("Insured Gynaecology Consultation and Ultrasound").treatment).toBe("Combined Consultation and Ultrasound")
    expect(classifyType("Combined Gynaecology Consultation and Ultrasound (deposit)").treatment).toBe("Combined Consultation and Ultrasound")
    expect(classifyType("Gynaecology Initial Consultation (deposit)").treatment).toBe("Gynaecology Consultation")
    expect(classifyType("Insured Gynaecology Consultation (Initial)").treatment).toBe("Gynaecology Consultation")
    expect(classifyType("Remote Insured Follow up Consultation").treatment).toBe("Follow Up Gynaecology Consultation")
    expect(classifyType("Ultrasound: Kidney  (deposit)").treatment).toBe("Kidney Ultrasound")
    expect(classifyType("Ultrasound: Thyroid").treatment).toBe("Thyroid Ultrasound")
    expect(classifyType("Physiotherapy Baby/Child MOT").treatment).toBe("Baby/Child MOT (60 min)")
    expect(classifyType("Dietitian Premium Package (1initial, 3 follow up consultation)").treatment).toBe("Premium Package (initial + 3 follow-ups)")
    expect(classifyType("Insured Physiotherapy Initial/ Follow up", true).visitKind).toBe("Initial")
    expect(classifyType("Insured Physiotherapy Initial/ Follow up", false).visitKind).toBe("Follow-up")
    const unmatched = view.unmatched.map((row) => row.type)
    expect(unmatched).toContain("Hospital operation / delivery")
    expect(unmatched).toContain("Pathology add-on")
    expect(unmatched.some((name) => name.startsWith("Insured"))).toBe(false)
    expect(unmatched).not.toContain("Maternity Care Package")
    expect(unmatched).not.toContain("Combined Consultation and Ultrasound")
    expect(unmatched.some((name) => /nipt|horizon/i.test(name))).toBe(false)
    expect(horizonTreatment(80, dataset.priceItems)).toBe("Horizon 27 panel")
    expect(horizonTreatment(149, dataset.priceItems)).toBe("Horizon 27 panel")
    expect(horizonTreatment(200, dataset.priceItems)).toBe("Horizon 4 panel")
    expect(horizonTreatment(550, dataset.priceItems)).toBe("Horizon 274 panel")
    expect(horizonTreatment(640, dataset.priceItems)).toBe("Horizon 613 custom panel")
    expect((view.rows.find((row) => row.name === "Horizon 27 panel")?.visits ?? 0)).toBeGreaterThan(0)
  })

  it("compares Combined Consultation and Ultrasound with the year before", () => {
    const scan = view.rows.find((row) => row.name === "Combined Consultation and Ultrasound")
    expect(scan).toBeTruthy()
    expect(countArrow(scan!.visitsPrev, scan!.visits)).toBe("660 → 640")
    expect(changePctLabel(scan!.visitsPrev, scan!.visits)).toBe("−3.0%")
    expect(moneyArrow(scan!.revPrev, scan!.revenue)).toBe("£448,112 → £523,705")
    expect(changePctLabel(scan!.revPrev, scan!.revenue)).toBe("+16.9%")
    const listed = view.rows.reduce((sum, row) => sum + row.revenue, 0)
    const unmatched = view.unmatched.reduce((sum, row) => sum + row.revenue, 0)
    const total = dataset.visits.filter((row) => inRange(row.date, year)).reduce((sum, row) => sum + row.revenue, 0)
    expect(Math.round(listed + unmatched)).toBe(Math.round(total))
    expect(view.rows.find((row) => row.name === "Initial Consultation (60 min)")?.label).toBe("Physiotherapy – Initial (60 min)")
    expect(view.rows.find((row) => row.name === "Follow-up Consultation (45 min)")?.label).toBe("Physiotherapy – Follow-up (45 min)")
    expect(view.rows.find((row) => row.name === "Initial Consultation")?.label).toBe("Dietitian – Initial consultation")
    const gynae = view.sections.find((section) => section.section === "Gynaecology")
    const firstZero = gynae?.rows.findIndex((row) => row.visits === 0) ?? -1
    expect(firstZero).toBeGreaterThan(0)
    expect(gynae?.rows.slice(firstZero).every((row) => row.visits === 0)).toBe(true)
  })

  it("shows a dash, not a history note, when a listed item had no visits", () => {
    const empty = view.rows.find((row) => row.name === "Erectile Dysfunction Package")
    expect(empty?.visits).toBe(0)
    expect(empty?.medianPaid).toBeNull()
    expect(empty?.paidVsList).toBeNull()
    expect(paidOrDash(0, null, formatCount)).toBe("—")
    expect(paidOrDash(0, null, (value) => `${value}%`)).toBe("—")
    const story = salesStory(dataset.visits, dataset.priceItems, year, dataset.minDate, dataset.maxDate)
    const rare = story.list.rows.filter((row) => row.visits < 5)
    expect(story.list.rare).toHaveLength(rare.length)
    expect(story.listTitle).toBe(`${formatCount(rare.length)} price-list items had fewer than 5 visits`)
  })
})

describe("recurring bubble detail, full years", () => {
  const detail = bubbleDetail(dataset.visits, "Combined Consultation and Ultrasound", year, priorYear)

  it("opens Combined Consultation and Ultrasound on the year window", () => {
    expect(detail).toBeTruthy()
    if (!detail) return
    expect(detail.visits).toBe(640)
    expect(detail.previousVisits).toBe(660)
    expect(detail.bill).toBe("£818 (£720 / £948)")
    expect(detail.fee).toBe(450)
    const next = detail.next.slice(0, -1).map((row) => row.treatment)
    expect(next).toContain("Follow Up Gynaecology Consultation")
    expect(next).toContain("Breast Ultrasound (both)")
    expect(next).toContain("Abdominal Ultrasound")
    expect(detail.next[detail.next.length - 1]?.treatment).toBe("Did not come back")
    expect(detail.before[detail.before.length - 1]?.treatment).toBe("First visit")
  })
})

describe("recurring against one-off, sanity only", () => {
  const view = visitMix(dataset.visits, year)
  const point = (type: string) => view.points.find((item) => item.type === type)

  it("puts consult and scan on the cash side and gynae follow-ups on the recurring side", () => {
    const scan = point("Combined Consultation and Ultrasound")
    const follow = point("Follow Up Gynaecology Consultation")
    expect(scan).toBeTruthy()
    expect(follow).toBeTruthy()
    expect(scan?.average ?? 0).toBeGreaterThan(500)
    expect(follow?.repeat ?? 0).toBeGreaterThan(scan?.repeat ?? 100)
  })
})
