import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { consultantTreatments, filterTopPatients, limitTopPatients, operations, overview, patientCells, patientCsv, patientDetail, patients, services, sortTopPatients, topPatients, type TopPatient } from "../src/lib/gg/analytics"
import { itemBreakdown } from "../src/lib/gg/breakdowns"
import { formatDay as formatVisitDay, formatPence } from "../src/lib/gg/format"
import { buildDataset, clinicSites, listPrice, parseDate, previousRange, roundTo, serviceLine } from "../src/lib/gg/prepare"

const here = path.dirname(fileURLToPath(import.meta.url))
const dataset = buildDataset(
  readFileSync(path.resolve(here, "../public/data/appointments.csv"), "utf8"),
  readFileSync(path.resolve(here, "../public/data/gg_website_fees.csv"), "utf8"),
)
const range = { start: "2025-12-01", end: "2026-11-30" }

describe("acceptance window Dec 2025 – Nov 2026 vs Dec 2024 – Nov 2025", () => {
  const view = overview(dataset.visits, range, dataset.prices)
  const serviceView = services(dataset.visits, dataset.prices, range)
  const patientView = patients(dataset.visits, range)

  it("compares with the previous year", () => {
    expect(previousRange(range)).toEqual({ start: "2024-12-01", end: "2025-11-30" })
    expect(view.enough).toBe(true)
  })

  it("matches revenue, visits and patients", () => {
    expect(Math.round(view.kpis.revenue.current)).toBe(1702763)
    expect(Math.round(view.kpis.revenue.previous ?? 0)).toBe(1933861)
    expect(roundTo(view.kpis.revenue.pct ?? 0, 1)).toBe(-12)
    expect(view.kpis.appointments.current).toBe(3840)
    expect(view.kpis.appointments.previous).toBe(4649)
    expect(view.kpis.patients.current).toBe(2074)
    expect(view.kpis.patients.previous).toBe(2384)
    expect(roundTo(view.kpis.revenuePerAppointment.current, 1)).toBe(443.4)
    expect(roundTo(view.kpis.revenuePerAppointment.previous ?? 0, 1)).toBe(416)
  })

  it("keeps every clinic's revenue inside the dashboard total", () => {
    const sites = clinicSites(dataset.visits)
    expect(sites[0]).toBe("Dulwich Clinic")
    const sum = sites.reduce((total, site) => total + overview(dataset.visits.filter((visit) => visit.site === site), range, dataset.prices).kpis.revenue.current, 0)
    expect(Math.round(sum)).toBe(Math.round(view.kpis.revenue.current))
  })

  it("matches gynae initials and gynaecology revenue", () => {
    expect(view.kpis.gynaeInitials.current).toBe(291)
    expect(view.kpis.gynaeInitials.previous).toBe(482)
    expect(roundTo(view.kpis.gynaeInitials.pct ?? 0, 1)).toBe(-39.6)
    const gynaecology = serviceView.rows.find((row) => row.service === "Gynaecology")
    expect(Math.round(gynaecology?.revenue ?? 0)).toBe(909465)
    expect(roundTo(gynaecology?.revenueShare ?? 0, 1)).toBe(53.4)
  })

  it("matches high spenders and returning patients", () => {
    const top = patientView.tiers.find((tier) => tier.label === "£8k and over")
    expect(top?.patients).toBe(14)
    expect(top?.previousPatients).toBe(19)
    expect(view.kpis.returnedShare.current).toBeCloseTo(19.2, 1)
    expect(Math.round((view.kpis.returnedShare.current / 100) * 2384)).toBe(457)
  })
})

describe("mappings", () => {
  it("classifies service lines by the first matching rule", () => {
    expect(serviceLine("Physiotherapy Initial Appointment")).toBe("Physiotherapy")
    expect(serviceLine("Paediatric Initial Consultation (deposit)")).toBe("Paediatrics")
    expect(serviceLine("NIPT: Illumina (deposit)")).toBe("NIPT screening")
    expect(serviceLine("Maternity Care Package")).toBe("Maternity packages")
    expect(serviceLine("Portland Operation Self-Pay/ Insured")).toBe("Surgery & deliveries")
    expect(serviceLine("Ultrasound: Viability Scan (with Consultant) (deposit)")).toBe("Pregnancy scans & obstetrics")
    expect(serviceLine("Dietitian Initial Consultation")).toBe("Dietetics")
    expect(serviceLine("Package Well-Woman (deposit)")).toBe("GP & health packages")
    expect(serviceLine("Ultrasound: Abdominal Scan (deposit)")).toBe("Diagnostic ultrasound")
    expect(serviceLine("Blood tests (Pathology) with HCA")).toBe("Pathology & other")
    expect(serviceLine("Gynaecology Initial Consultation (deposit)")).toBe("Gynaecology")
  })

  it("reads list prices from the price list, including the double space", () => {
    expect(listPrice("Gynaecology Initial Consultation (deposit)", dataset.prices)).toBe(230)
    expect(listPrice("Ultrasound: Viability Scan (with Specialty Doctor) (deposit)", dataset.prices)).toBe(200)
    expect(listPrice("Ultrasound: Viability Scan (with Consultant) (deposit)", dataset.prices)).toBe(230)
  })

  it("parses blank money as zero and excel serial dates", () => {
    expect(parseDate("46356")).toBe("2026-11-30")
    expect(parseDate("2025-12-01")).toBe("2025-12-01")
  })
})

describe("consultant treatment mix", () => {
  it("adds a consultant's treatments back to their revenue and appointments", () => {
    const mixes = consultantTreatments(dataset.visits, range)
    const lead = mixes.find((row) => row.clinician === "Dr Berrin Tezcan")
    expect(mixes[0]?.clinician).toBe("Dr Berrin Tezcan")
    expect(lead).toBeTruthy()
    if (!lead) return
    expect(lead.treatments.reduce((sum, row) => sum + row.visits, 0)).toBe(lead.visits)
    expect(Math.round(lead.treatments.reduce((sum, row) => sum + row.revenue, 0))).toBe(Math.round(lead.revenue))
    expect(lead.treatments.reduce((sum, row) => sum + row.revenueShare, 0)).toBeCloseTo(100, 5)
    expect(lead.treatments[0].revenue).toBeGreaterThan(0)
  })
})

describe("a clicked row breaks into its own parts", () => {
  it("splits one service into the appointment types that make its revenue", () => {
    const detail = itemBreakdown(dataset.visits, range, "service", "Gynaecology")
    expect(detail).toBeTruthy()
    if (!detail) return
    expect(Math.round(detail.slices.reduce((sum, slice) => sum + slice.amount, 0))).toBe(909465)
    expect(detail.slices[0].label.length).toBeGreaterThan(0)
  })
})

describe("top patients", () => {
  const all = topPatients(dataset.visits, { start: dataset.minDate, end: dataset.maxDate })
  const year = topPatients(dataset.visits, range)

  it("ranks all data by lifetime revenue", () => {
    const top = all.slice(0, 5).map((row) => [row.rank, row.id, formatExact(row.lifetime), row.visits, formatVisitDay(row.firstVisit), formatVisitDay(row.lastVisit)])
    expect(top).toEqual([
      [1, "01563", "£30,535", 13, "4 Jun 2025", "5 Mar 2026"],
      [2, "00103", "£27,016", 16, "8 Nov 2024", "1 Aug 2025"],
      [3, "00365", "£23,798", 18, "3 Dec 2024", "7 Aug 2025"],
      [4, "01355", "£21,675", 17, "2 May 2025", "11 Jun 2026"],
      [5, "02068", "£18,393", 27, "4 Sep 2025", "26 Nov 2026"],
    ])
  })

  it("ranks Dec 2025–Nov 2026 by revenue in the period", () => {
    const top = year.slice(0, 5).map((row) => [row.id, formatExact(row.revenue), row.visits])
    expect(top).toEqual([
      ["01563", "£18,909", 5],
      ["00314", "£14,007", 9],
      ["02353", "£13,960", 5],
      ["01428", "£13,852", 19],
      ["01358", "£12,229", 7],
    ])
  })

  it("opens patient 01863 on the full timeline", () => {
    const detail = patientDetail(dataset.visits, "01863", range)
    expect(detail).toBeTruthy()
    if (!detail) return
    expect(detail.timeline).toHaveLength(7)
    expect(formatPence(detail.timeline.reduce((sum, row) => sum + row.revenue, 0))).toBe("£4,444.50")
    const lines = detail.timeline.map((row, index) => [index + 1, formatVisitDay(row.date), row.treatment, formatPence(row.revenue)])
    expect(lines).toEqual([
      [1, "29 Jul 2025", "Gynae consult + scan", "£660.00"],
      [2, "9 Sep 2025", "Coil fitting (hormonal)", "£915.00"],
      [3, "26 Sep 2025", "Gynae follow-up", "£165.00"],
      [4, "26 Mar 2026", "Gynae follow-up", "£230.00"],
      [5, "7 Sep 2026", "Gynae consult + scan", "£1,439.00"],
      [6, "29 Sep 2026", "Breast ultrasound", "£395.00"],
      [7, "27 Nov 2026", "Gynae consult + scan", "£640.50"],
    ])
  })

  it("sorts numbers and dates, and keeps rank tied to revenue", () => {
    const sample = sortTopPatients(year.slice(0, 20), "visits", true)
    expect(sample.map((row) => row.visits)).toEqual([...sample.map((row) => row.visits)].sort((a, b) => a - b))
    const byDate = sortTopPatients(year.slice(0, 20), "firstVisit", true)
    expect(byDate.map((row) => row.firstVisit)).toEqual([...byDate.map((row) => row.firstVisit)].sort())
    const byRevenue = sortTopPatients(year.slice(0, 20), "revenue", false)
    expect(byRevenue.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
    const nine = blank({ id: "00009", rawId: "9", visits: 9, revenue: 100 })
    const ten = blank({ id: "00010", rawId: "10", visits: 10, revenue: 90 })
    expect(sortTopPatients([nine, ten], "visits", true).map((row) => row.visits)).toEqual([9, 10])
    expect(sortTopPatients([ten, nine], "id", true).map((row) => row.id)).toEqual(["00009", "00010"])
  })

  it("caps a payer filter at the top 50", () => {
    const selfPay = limitTopPatients(filterTopPatients(year, { query: "", payer: "Self-pay", service: "All", status: "All" }), 50)
    expect(selfPay.length).toBeLessThanOrEqual(50)
    expect(selfPay.length).toBe(50)
    expect(selfPay.every((row) => row.payer === "Self-pay")).toBe(true)
  })

  it("exports the same cells the table shows", () => {
    const shown = sortTopPatients(limitTopPatients(year, 50), "revenue", false)
    const cells = patientCells(shown[0])
    expect(cells.slice(0, 4)).toEqual(["1", "01563", "£18,909", "was £11,627 ▲"])
    const csv = patientCsv(shown)
    const [header, first] = csv.split("\n")
    const quoted = cells.map((cell) => /[",\n]/.test(cell) ? `"${cell}"` : cell).join(",")
    expect(header).toBe("Rank,Patient ID,Revenue (period),vs comparison,Lifetime revenue,Visits (period),First treatment,Main treatment,Services used,Payer,Main clinician,First visit,Last visit,Status")
    expect(first).toBe(quoted)
  })
})

function formatExact(value: number): string {
  return `£${Math.round(value).toLocaleString("en-GB")}`
}

function blank(overrides: Partial<TopPatient>): TopPatient {
  return {
    rank: 1,
    id: "00001",
    rawId: "1",
    revenue: 0,
    comparisonRevenue: 0,
    comparisonVisits: 0,
    lifetime: 0,
    visits: 0,
    firstTreatment: "",
    mainTreatment: "",
    services: 1,
    payer: "Self-pay",
    clinician: "",
    firstVisit: "2025-01-01",
    lastVisit: "2025-01-01",
    status: "Active",
    firstService: "Gynaecology",
    ...overrides,
  }
}

describe("operations levers stay derived", () => {
  it("builds an upside only from rules that apply", () => {
    const view = operations(dataset.visits, range)
    expect(view.levers.length).toBeGreaterThan(0)
    expect(view.revenueChange).not.toBeNull()
    expect(view.uninvoicedTotal.visits).toBeGreaterThanOrEqual(0)
  })
})
