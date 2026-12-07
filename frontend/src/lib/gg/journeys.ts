import type { Range, ServiceLine, Visit } from "./prepare"
import { inRange } from "./prepare"

const SERVICE_STEP: Record<ServiceLine, string> = {
  Physiotherapy: "Physiotherapy",
  Paediatrics: "Paediatrics",
  "NIPT screening": "NIPT",
  "Maternity packages": "Maternity package",
  "Surgery & deliveries": "Surgery",
  "Pregnancy scans & obstetrics": "Pregnancy scan",
  Dietetics: "Dietetics",
  "GP & health packages": "GP / health package",
  "Diagnostic ultrasound": "Diag. scan",
  "Pathology & other": "Blood tests",
  Gynaecology: "Gynaecology",
}

const NEXT_STEP_MIN = 12

export function serviceStep(service: ServiceLine): string {
  return SERVICE_STEP[service]
}

/** First matching treatment label. Gynaecology and diagnostic ultrasound are split; other lines use the service. */
export function treatmentStep(type: string, service: ServiceLine): string {
  const name = type.toLowerCase()
  if (service === "Gynaecology") {
    const payer = name.includes("insured") ? "insured" : "self-pay"
    if (name.includes("remote")) return "Remote follow-up"
    if (name.includes("hormonal coil") || name.includes("copper coil")) return "Coil fitting"
    if (name.includes("coil removal")) return "Coil removal"
    if (name.includes("colposcopy")) return "Colposcopy"
    if (name.includes("follicular")) return "Fertility tracking scan"
    if (name.includes("lletz")) return "LLETZ surgery"
    if (name.includes("implant")) return "Implant"
    if (name.includes("ultrasound")) return `Consult + scan (${payer})`
    if (name.includes("initial")) return `Initial consult (${payer})`
    if (name.includes("follow")) return `Follow-up (${payer})`
    return "Gynaecology"
  }
  if (service === "Diagnostic ultrasound") {
    if (name.includes("breast")) return "Breast scan"
    if (name.includes("abdominal")) return "Abdominal scan"
    return "Other scan"
  }
  return serviceStep(service)
}

export function collapseSteps(labels: string[]): string[] {
  const steps: string[] = []
  for (const label of labels) {
    if (steps[steps.length - 1] !== label) steps.push(label)
  }
  return steps
}

/** Short name for a bubble on the recurring chart. */
export function bubbleLabel(treatment: string, service: ServiceLine): string {
  if (treatment === "Combined Consultation and Ultrasound") return "Consult + scan"
  return journeyLabel({ treatment, service } as Visit)
}

/** Short journey step. Insured and self-pay share a label; in-person and remote follow-up do too. */
export function journeyLabel(visit: Visit): string {
  const name = visit.treatment.toLowerCase()
  if (name === "gynaecology consultation") return "Gynae consultation"
  if (name === "combined consultation and ultrasound") return "Gynae consult + scan"
  if (name === "follow up gynaecology consultation") return "Gynae follow-up"
  if (name.includes("colposcopy")) return "Colposcopy"
  if (name.includes("hormonal coil")) return "Coil fitting (hormonal)"
  if (name.includes("copper coil")) return "Coil fitting (copper)"
  if (name.includes("coil removal")) return "Coil removal"
  if (name.includes("follicular")) return "Follicular tracking scan"
  if (name.includes("lletz")) return "LLETZ surgery"
  if (name.includes("implant")) return "Implant"
  if (name.includes("breast ultrasound")) return "Breast ultrasound"
  if (name === "abdominal ultrasound") return "Abdominal ultrasound"
  if (name === "gynaecology ultrasound") return "Gynae ultrasound"
  if (name === "kidney ultrasound" || name === "thyroid ultrasound" || name.includes("vascular")) return "Kidney / Thyroid / Vascular ultrasound"
  if (name.includes("viability") || name.includes("early pregnancy")) return "Early pregnancy scan"
  if (name.includes("growth scan")) return "Growth scan"
  if (name.includes("anomaly")) return "Anomaly scan"
  if (name.includes("nuchal")) return "Nuchal scan"
  if (name.includes("cervical")) return "Cervical length scan"
  if (name.includes("pregnancy scan package") || name.includes("4d")) return name.includes("4d") ? "4D scan" : "Pregnancy scan package"
  if (name.includes("testicular")) return "Testicular ultrasound"
  if (name.includes("hip ultrasound")) return "Hip ultrasound"
  if (name.includes("obstetric")) return "Obstetrics consultation"
  if (visit.service === "NIPT screening") return "NIPT"
  if (name.includes("maternity")) return "Maternity package"
  if (name.includes("hospital operation")) return "Hospital operation/delivery"
  if (name.includes("pathology")) return "Blood tests"
  if (visit.service === "Physiotherapy") return "Physiotherapy"
  if (visit.service === "Paediatrics" || name.includes("paediatric")) return "Paediatrics"
  if (name === "gp consultation") return "GP consultation"
  if (visit.service === "GP & health packages") return "Health package"
  if (visit.service === "Dietetics") return "Dietitian"
  if (name.includes("meet")) return "Meet & greet"
  return visit.treatment || "Other"
}

const FEE_TITLES: Record<string, string> = {
  "Gynae consultation": "Gynaecology Consultation",
  "Gynae consult + scan": "Combined Consultation and Ultrasound",
  "Gynae follow-up": "Follow Up Gynaecology Consultation",
  Colposcopy: "Consultation and colposcopy",
  "Coil fitting (hormonal)": "Consultation, ultrasound and hormonal coil fitting",
  "Coil fitting (copper)": "Consultation, ultrasound and copper coil fitting",
  "Coil removal": "Consultation, ultrasound and coil removal",
  "Follicular tracking scan": "Follicular Tracking Scan with review",
  "LLETZ surgery": "LLETZ Surgery",
  Implant: "Consultation and implant fitting; Consultation and implant removal",
  "Breast ultrasound": "Breast Ultrasound (single); Breast Ultrasound (both)",
  "Abdominal ultrasound": "Abdominal Ultrasound",
  "Gynae ultrasound": "Gynaecology Ultrasound",
  "Kidney / Thyroid / Vascular ultrasound": "Kidney Ultrasound; Thyroid Ultrasound; Vascular Ultrasound (small bumps)",
  "Early pregnancy scan": "Early Pregnancy/Viability Scan (with Consultant); Early Pregnancy/Viability Scan (with Sonographer)",
  "Growth scan": "Growth Scan (with Consultant); Growth Scan (with Sonographer)",
  "Anomaly scan": "Anomaly Scan",
  "Nuchal scan": "Nuchal Translucency Scan",
  "Cervical length scan": "Cervical Length Scan",
  "Pregnancy scan package": "Pregnancy Scan Package (with Consultant); Pregnancy Scan Package (with Sonographer)",
  "Testicular ultrasound": "Testicular Ultrasound",
  "Hip ultrasound": "Hip Ultrasound (up to 6 months)",
  "Obstetrics consultation": "Obstetrics (Pregnancy) Consultation",
  NIPT: "Illumina Test; Panorama; Panorama + 22q DiGeorge; Panorama full microdeletion; Vistara Test; Horizon 4 panel; Horizon 27 panel; Horizon 274 panel; Horizon 613 custom panel",
  "Maternity package": "Maternity Care Package",
  Physiotherapy: "Initial Consultation (60 min); Follow-up Consultation (45 min); Mummy MOT (75 min); Baby/Child MOT (60 min)",
  Paediatrics: "Paediatric Consultation",
  "GP consultation": "GP Consultation",
  "Health package": "Well-Woman Package; Well-Man Package; HPV / STD Package; Female Fertility Package; Male Fertility Package; Sexual Health Package for Women; Sexual Health Package for Men; Menopause Package; Asthma Review Package; Erectile Dysfunction Package; Breast Screening Package; Recurrent Miscarriage Package 1; Recurrent Miscarriage Package 2",
}

/** Fee-page name for a short label. Empty when the step is not on the fee page. */
export function feeTitle(label: string): string {
  return FEE_TITLES[label] ?? ""
}

export const PRIOR_PATIENT = "Gynae follow-up (already a patient before Nov 2024)"

export const STARTING_SERVICES = ["All", "Gynaecology", "Pregnancy", "Paediatrics", "Physiotherapy", "GP & packages"] as const
export type StartingService = (typeof STARTING_SERVICES)[number]
export const JOURNEY_PAYERS = ["All", "Self-pay", "Insured"] as const
export type JourneyPayer = (typeof JOURNEY_PAYERS)[number]

function startsIn(service: ServiceLine, start: StartingService): boolean {
  if (start === "All") return true
  if (start === "Gynaecology") return service === "Gynaecology"
  if (start === "Pregnancy") return service === "Pregnancy scans & obstetrics"
  if (start === "Paediatrics") return service === "Paediatrics"
  if (start === "Physiotherapy") return service === "Physiotherapy"
  return service === "GP & health packages"
}

type Person = {
  steps: string[]
  treatments: string[]
  journey: string[]
  visits: number
  revenue: number
  firstService: ServiceLine
  firstPayer: string
}

function people(rows: Visit[], cohort: Range | null): Person[] {
  const grouped = new Map<string, Visit[]>()
  for (const row of rows) {
    const list = grouped.get(row.patientId)
    if (list) list.push(row)
    else grouped.set(row.patientId, [row])
  }
  const result: Person[] = []
  for (const visits of grouped.values()) {
    visits.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
    const first = visits[0]
    if (cohort && !inRange(first.firstVisitDate, cohort)) continue
    result.push({
      steps: collapseSteps(visits.map((visit) => serviceStep(visit.service))),
      treatments: collapseSteps(visits.map((visit) => visit.treatment || treatmentStep(visit.type, visit.service))),
      journey: collapseSteps(visits.map((visit) => journeyLabel(visit))),
      visits: visits.length,
      revenue: visits.reduce((sum, visit) => sum + visit.revenue, 0),
      firstService: first.service,
      firstPayer: first.payer,
    })
  }
  return result
}

export type TreatmentPath = {
  step1: string
  step2: string
  step3: string
  path: string
  patients: number
  value: number
  multiple: number | null
}

/** Paths of the first three treatment steps. Repeats in a row are already collapsed. */
export function treatmentPaths(rows: Visit[], cohort: Range | null, filter: { start: StartingService; payer: JourneyPayer }): TreatmentPath[] {
  const cohortPeople = people(rows, cohort).filter((person) => startsIn(person.firstService, filter.start) && (filter.payer === "All" || person.firstPayer === filter.payer))
  const grouped = new Map<string, { patients: number; revenue: number; step1: string; step2: string; step3: string }>()
  const oneVisit = new Map<string, { patients: number; revenue: number }>()
  for (const person of cohortPeople) {
    const [step1 = "", step2 = "", step3 = ""] = person.journey
    if (!step1) continue
    const path = [step1, step2, step3].filter(Boolean).join(" → ")
    const bucket = grouped.get(path) ?? { patients: 0, revenue: 0, step1, step2, step3 }
    bucket.patients += 1
    bucket.revenue += person.revenue
    grouped.set(path, bucket)
    if (person.visits === 1) {
      const base = oneVisit.get(step1) ?? { patients: 0, revenue: 0 }
      base.patients += 1
      base.revenue += person.revenue
      oneVisit.set(step1, base)
    }
  }
  return [...grouped.values()]
    .filter((row) => row.patients >= 5)
    .map((row) => {
      const base = oneVisit.get(row.step1)
      const value = row.revenue / row.patients
      const baseValue = base && base.patients ? base.revenue / base.patients : null
      return {
        step1: row.step1,
        step2: row.step2,
        step3: row.step3,
        path: [row.step1, row.step2, row.step3].filter(Boolean).join(" → "),
        patients: row.patients,
        value,
        multiple: baseValue ? value / baseValue : null,
      }
    })
    .sort((a, b) => b.patients - a.patients || b.value - a.value || a.path.localeCompare(b.path))
}

export type NextStep = { label: string; patients: number; value: number }

export type GynaeStart = {
  treatment: string
  feeTitle: string
  muted: boolean
  patients: number
  oneVisitShare: number
  insuredShare: number
  oneVisitSelfPay: number | null
  oneVisitInsured: number | null
  value: number
  returnValue: number | null
  nextText: string
  next: NextStep[]
}

export type GynaeJourney = {
  rows: GynaeStart[]
  caption: string
}

export function gynaeJourney(rows: Visit[], cohort: Range | null): GynaeJourney {
  const starters = people(rows, cohort).filter((person) => person.firstService === "Gynaecology")
  const groups = new Map<string, Person[]>()
  for (const person of starters) {
    const label = person.journey[0] ?? "Gynaecology"
    const list = groups.get(label) ?? []
    list.push(person)
    groups.set(label, list)
  }
  const table = [...groups.entries()]
    .filter(([, list]) => list.length >= 20)
    .map(([treatment, list]) => {
      const one = list.filter((person) => person.visits === 1).length
      const selfPay = list.filter((person) => person.firstPayer === "Self-pay")
      const insured = list.filter((person) => person.firstPayer === "Insured")
      const oneShare = (people: Person[]) => (people.length ? (people.filter((person) => person.visits === 1).length / people.length) * 100 : null)
      const returned = list.filter((person) => person.visits >= 2)
      const nextGroups = new Map<string, Person[]>()
      for (const person of list) {
        const next = person.journey[1]
        if (!next) continue
        const bucket = nextGroups.get(next) ?? []
        bucket.push(person)
        nextGroups.set(next, bucket)
      }
      const next = [...nextGroups.entries()]
        .map(([label, patients]) => ({
          label,
          patients: patients.length,
          value: patients.reduce((sum, person) => sum + person.revenue, 0) / patients.length,
        }))
        .sort((a, b) => b.patients - a.patients || a.label.localeCompare(b.label))
      const shown = next.filter((step) => step.patients >= NEXT_STEP_MIN).slice(0, 3)
      const muted = treatment === "Gynae follow-up"
      return {
        treatment: muted ? PRIOR_PATIENT : treatment,
        feeTitle: feeTitle(treatment),
        muted,
        patients: list.length,
        oneVisitShare: (one / list.length) * 100,
        insuredShare: (insured.length / list.length) * 100,
        oneVisitSelfPay: oneShare(selfPay),
        oneVisitInsured: oneShare(insured),
        value: list.reduce((sum, person) => sum + person.revenue, 0) / list.length,
        returnValue: returned.length ? returned.reduce((sum, person) => sum + person.revenue, 0) / returned.length : null,
        nextText: shown.length ? shown.map((step) => `${step.label} ${step.patients}`).join(" · ") : "—",
        next,
      }
    })
    .sort((a, b) => Number(a.muted) - Number(b.muted) || b.patients - a.patients || a.treatment.localeCompare(b.treatment))

  const share = (list: Person[]) => (list.length ? (list.filter((person) => person.visits === 1).length / list.length) * 100 : 0)
  const selfPay = starters.filter((person) => person.firstPayer === "Self-pay")
  const insured = starters.filter((person) => person.firstPayer === "Insured")
  const both = [...selfPay, ...insured]
  const returned = both.filter((person) => person.visits >= 2)
  const allValue = both.length ? both.reduce((sum, person) => sum + person.revenue, 0) / both.length : 0
  const returnValue = returned.length ? returned.reduce((sum, person) => sum + person.revenue, 0) / returned.length : 0
  const times = allValue ? Math.round(returnValue / allValue) : 0
  const caption = `${Math.round(share(selfPay))}% of self-pay gynae patients never come back, against ${Math.round(share(insured))}% of insured; those who return are worth about ${times}× more.`
  return { rows: table, caption }
}

export type FlowLink = { source: string; target: string; value: number }
export type FlowNode = { id: string; label: string; column: number; value: number }
export type FlowModel = { nodes: FlowNode[]; links: FlowLink[] }

function nodeId(column: number, label: string): string {
  return `${column}:${label}`
}

/** Three columns. Links under 12 patients (then 8) are grouped into Other. */
export function serviceFlow(rows: Visit[], cohort: Range | null, mode: "service" | "treatment"): FlowModel {
  const cohortPeople = people(rows, cohort).filter((person) => mode === "service" || person.firstService === "Gynaecology")
  const sequences = cohortPeople.map((person) => (mode === "service" ? person.steps : person.journey).slice(0, 3)).filter((steps) => steps.length >= 2)
  const firstCounts = new Map<string, number>()
  for (const steps of sequences) {
    const key = `${steps[0]}\t${steps[1]}`
    firstCounts.set(key, (firstCounts.get(key) ?? 0) + 1)
  }
  const secondCounts = new Map<string, number>()
  const mapped = sequences.map((steps) => {
    const second = (firstCounts.get(`${steps[0]}\t${steps[1]}`) ?? 0) >= 12 ? steps[1] : "Other"
    return { first: steps[0], second, third: steps[2] }
  })
  for (const row of mapped) {
    if (!row.third) continue
    const key = `${row.second}\t${row.third}`
    secondCounts.set(key, (secondCounts.get(key) ?? 0) + 1)
  }
  const links = new Map<string, number>()
  const add = (column: number, source: string, target: string) => {
    const key = `${nodeId(column, source)}\t${nodeId(column + 1, target)}`
    links.set(key, (links.get(key) ?? 0) + 1)
  }
  for (const row of mapped) {
    add(0, row.first, row.second)
    if (!row.third) continue
    const third = (secondCounts.get(`${row.second}\t${row.third}`) ?? 0) >= 8 ? row.third : "Other"
    add(1, row.second, third)
  }
  const flowLinks = [...links.entries()].map(([key, value]) => {
    const [source, target] = key.split("\t")
    return { source, target, value }
  })
  const incoming = new Map<string, number>()
  for (const link of flowLinks) incoming.set(link.target, (incoming.get(link.target) ?? 0) + link.value)
  const ids = new Set<string>(flowLinks.flatMap((link) => [link.source, link.target]))
  const nodes = [...ids].map((id) => {
    const column = Number(id.slice(0, 1))
    const label = id.slice(2)
    return { id, label, column, value: incoming.get(id) ?? flowLinks.filter((link) => link.source === id).reduce((sum, link) => sum + link.value, 0) }
  }).sort((a, b) => a.column - b.column || Number(a.label === "Other") - Number(b.label === "Other") || b.value - a.value || a.label.localeCompare(b.label))
  return { nodes, links: flowLinks }
}
