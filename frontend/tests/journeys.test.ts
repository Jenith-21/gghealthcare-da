import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { buildDataset } from "../src/lib/gg/prepare"
import { PRIOR_PATIENT, gynaeJourney, treatmentPaths } from "../src/lib/gg/journeys"

const here = path.dirname(fileURLToPath(import.meta.url))
const dataset = buildDataset(
  readFileSync(path.resolve(here, "../public/data/appointments.csv"), "utf8"),
  readFileSync(path.resolve(here, "../public/data/gg_website_fees.csv"), "utf8"),
)

describe("treatment journeys, all data, gynae starters, any payer", () => {
  const rows = treatmentPaths(dataset.visits, null, { start: "Gynaecology", payer: "All" })
  const row = (path: string) => rows.find((item) => item.path === path)

  it("matches the gynae treatment paths", () => {
    const followScan = row("Gynae consult + scan → Gynae follow-up")
    const followConsult = row("Gynae consultation → Gynae follow-up")
    const breast = row("Gynae consult + scan → Breast ultrasound")
    const three = row("Gynae consult + scan → Gynae follow-up → Breast ultrasound")
    expect(followScan?.patients).toBe(62)
    expect(Math.round(followScan?.value ?? 0)).toBe(1375)
    expect(followConsult?.patients).toBe(54)
    expect(Math.round(followConsult?.value ?? 0)).toBe(1443)
    expect(breast?.patients).toBe(20)
    expect(three?.patients).toBe(8)
    expect(Math.round(three?.value ?? 0)).toBe(5612)
    expect(rows.every((item) => item.patients >= 5)).toBe(true)
    expect(rows.some((item) => item.path.includes("Diag. scan") || item.step1 === "Gynaecology")).toBe(false)
    expect(rows.map((item) => item.patients)).toEqual([...rows].sort((a, b) => b.patients - a.patients).map((item) => item.patients))
  })
})

describe("gynae first treatment, all data", () => {
  const view = gynaeJourney(dataset.visits, null)
  const row = (treatment: string) => view.rows.find((item) => item.treatment === treatment)

  it("keeps payer inside the treatment row", () => {
    const names = view.rows.map((item) => item.treatment)
    expect(names.some((name) => name.includes("(self-pay)") || name.includes("(insured)"))).toBe(false)
    const scan = row("Gynae consult + scan")
    const initial = row("Gynae consultation")
    const prior = view.rows[view.rows.length - 1]
    expect(scan).toBeTruthy()
    expect(initial).toBeTruthy()
    expect(prior?.treatment).toBe(PRIOR_PATIENT)
    expect(prior?.muted).toBe(true)
    expect(view.rows.slice(0, -1).every((item) => !item.muted)).toBe(true)
    expect((scan?.patients ?? 0) + 0).toBeGreaterThan(600)
    expect(scan?.insuredShare ?? 0).toBeGreaterThan(0)
    expect(scan?.oneVisitSelfPay).not.toBeNull()
    expect(scan?.oneVisitInsured).not.toBeNull()
    expect(view.rows.every((item) => item.patients >= 20)).toBe(true)
    expect(view.caption).toMatch(/self-pay gynae patients never come back/)
    expect(view.caption).toMatch(/insured/)
  })
})
