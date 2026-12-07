import { billPerVisit, formatCount, formatExactMoney, formatOneDecimal, formatPct, formatSignedPct, formatTileMoney } from "./format"
import {
  SERVICE_LINES,
  type PriceItem,
  type Range,
  type ServiceLine,
  type Visit,
  addDays,
  addMonths,
  billParts,
  displayType,
  formatRange,
  inRange,
  median,
  monthsBetween,
  previousRange,
  roundTo,
} from "./prepare"

export const DEC_MAY: Range = { start: "2025-12-01", end: "2026-05-31" }
export const DEC_MAY_PRIOR: Range = { start: "2024-12-01", end: "2025-05-31" }

const GYN_ENTRIES: { label: string; type: string }[] = [
  { label: "Self-pay initials", type: "Gynaecology Initial Consultation (deposit)" },
  { label: "Insured initials", type: "Insured Gynaecology Consultation (Initial)" },
  { label: "Self-pay consult + scan", type: "Combined Gynaecology Consultation and Ultrasound (deposit)" },
  { label: "Insured consult + scan", type: "Insured Gynaecology Consultation and Ultrasound" },
]

/** Gynae deep-dive row. Follow-ups stay split by channel; payer stays inside the row. */
export function gynaeLabel(visit: Visit): string {
  if (visit.treatment === "Follow Up Gynaecology Consultation") {
    return visit.channel === "Remote" ? "Follow Up Gynaecology Consultation (remote)" : "Follow Up Gynaecology Consultation (in person)"
  }
  if (visit.treatment === "Gynaecology Consultation" && visit.visitKind === "Initial") return "Gynaecology Consultation (initial)"
  return visit.treatment
}

export function storyPrior(range: Range): Range {
  if (range.start === DEC_MAY.start && range.end === DEC_MAY.end) return DEC_MAY_PRIOR
  return previousRange(range)
}

export function storyLegend(range: Range): string {
  return `Current: ${formatRange(range)} · Compared with: ${formatRange(storyPrior(range))}`
}

type Bucket = { visits: number; revenue: number }

function indexPatients(rows: Visit[]): Map<string, Visit[]> {
  const map = new Map<string, Visit[]>()
  for (const row of rows) {
    const list = map.get(row.patientId)
    if (list) list.push(row)
    else map.set(row.patientId, [row])
  }
  for (const list of map.values()) list.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
  return map
}

function tally(rows: Visit[], keyOf: (row: Visit) => string): Map<string, Bucket> {
  const map = new Map<string, Bucket>()
  for (const row of rows) {
    const key = keyOf(row)
    const bucket = map.get(key) ?? { visits: 0, revenue: 0 }
    bucket.visits += 1
    bucket.revenue += row.revenue
    map.set(key, bucket)
  }
  return map
}

function effectOf(previous: Bucket | undefined, current: Bucket | undefined) {
  const visitsPrev = previous?.visits ?? 0
  const visitsCur = current?.visits ?? 0
  const revPrev = previous?.revenue ?? 0
  const revCur = current?.revenue ?? 0
  const change = revCur - revPrev
  return { visitsPrev, visitsCur, revPrev, revCur, change }
}

function pct(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

function absPct(value: number): string {
  return `${Math.abs(roundTo(value, 1)).toFixed(1)}%`
}

function roseFell(value: number): "rose" | "fell" | "was unchanged" {
  const rounded = roundTo(value, 1)
  if (rounded === 0) return "was unchanged"
  return rounded > 0 ? "rose" : "fell"
}

export type GynaeTypeRow = {
  type: string
  visitsPrev: number
  visitsCur: number
  revPrev: number
  revCur: number
  change: number
  selfPayVisits: number
  insuredVisits: number
  selfPayAvg: number | null
  insuredAvg: number | null
  billVisits: number
  billRevenue: number
  billSelfPay: number | null
  billInsured: number | null
  fee: number | null
}

export type GynaeBridge = {
  change: number
  previous: number
  current: number
  types: GynaeTypeRow[]
  total: GynaeTypeRow
}

export function gynaeBridge(rows: Visit[], range: Range, prior: Range = storyPrior(range)): GynaeBridge {
  const now = rows.filter((row) => row.service === "Gynaecology" && inRange(row.date, range))
  const then = rows.filter((row) => row.service === "Gynaecology" && inRange(row.date, prior))
  const names = new Set([...now, ...then].map(gynaeLabel))
  const types = [...names].map((type) => {
    const current = now.filter((row) => gynaeLabel(row) === type)
    const previous = then.filter((row) => gynaeLabel(row) === type)
    const effect = effectOf(
      { visits: previous.length, revenue: previous.reduce((sum, row) => sum + row.revenue, 0) },
      { visits: current.length, revenue: current.reduce((sum, row) => sum + row.revenue, 0) },
    )
    const selfPay = current.filter((row) => row.payer === "Self-pay")
    const insured = current.filter((row) => row.payer === "Insured")
    const average = (list: Visit[]) => (list.length ? list.reduce((sum, row) => sum + row.revenue, 0) / list.length : null)
    const bill = billParts(current)
    return {
      type,
      visitsPrev: effect.visitsPrev,
      visitsCur: effect.visitsCur,
      revPrev: effect.revPrev,
      revCur: effect.revCur,
      change: effect.change,
      selfPayVisits: selfPay.length,
      insuredVisits: insured.length,
      selfPayAvg: average(selfPay),
      insuredAvg: average(insured),
      billVisits: bill.visits,
      billRevenue: bill.revenue,
      billSelfPay: bill.selfPay,
      billInsured: bill.insured,
      fee: current.find((row) => row.fee != null)?.fee ?? previous.find((row) => row.fee != null)?.fee ?? null,
    }
  }).sort((a, b) => b.revCur - a.revCur || a.type.localeCompare(b.type))
  const sum = (pick: (row: GynaeTypeRow) => number) => types.reduce((total, row) => total + pick(row), 0)
  const bill = billParts(now)
  const total: GynaeTypeRow = {
    type: "Total",
    visitsPrev: sum((row) => row.visitsPrev),
    visitsCur: sum((row) => row.visitsCur),
    revPrev: sum((row) => row.revPrev),
    revCur: sum((row) => row.revCur),
    change: sum((row) => row.change),
    selfPayVisits: sum((row) => row.selfPayVisits),
    insuredVisits: sum((row) => row.insuredVisits),
    selfPayAvg: bill.selfPay,
    insuredAvg: bill.insured,
    billVisits: bill.visits,
    billRevenue: bill.revenue,
    billSelfPay: bill.selfPay,
    billInsured: bill.insured,
    fee: null,
  }
  return {
    change: total.change,
    previous: total.revPrev,
    current: total.revCur,
    types,
    total,
  }
}

export type FunnelCohort = {
  patients: number
  excluded: number
  entries: { label: string; patients: number }[]
  firstRevenue: number
  returnRate: number
  followOn: number
  byService: { label: string; revenue: number; perPatient: number }[]
  byType: { label: string; revenue: number; perPatient: number }[]
}

function followOnVisits(history: Visit[], first: Visit): Visit[] {
  const end = addDays(first.date, 180)
  return history.filter((visit) => visit.date > first.date && visit.date <= end)
}

function cohortOf(rows: Visit[], range: Range, maxDate: string, history: Map<string, Visit[]>): FunnelCohort {
  const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range) && GYN_ENTRIES.some((entry) => entry.type === row.type))
  const eligible = starters.filter((row) => addDays(row.date, 180) <= maxDate)
  const excluded = starters.length - eligible.length
  const entries = GYN_ENTRIES.map((entry) => ({ label: entry.label, patients: eligible.filter((row) => row.type === entry.type).length }))
  let firstRevenue = 0
  let returned = 0
  let followRevenue = 0
  const serviceRevenue = new Map<string, number>()
  const typeRevenue = new Map<string, number>()
  for (const start of eligible) {
    firstRevenue += start.revenue
    const later = followOnVisits(history.get(start.patientId) ?? [], start)
    if (later.length) returned += 1
    for (const visit of later) {
      followRevenue += visit.revenue
      serviceRevenue.set(visit.service, (serviceRevenue.get(visit.service) ?? 0) + visit.revenue)
      const type = displayType(visit.type)
      typeRevenue.set(type, (typeRevenue.get(type) ?? 0) + visit.revenue)
    }
  }
  const per = (revenue: number) => (eligible.length ? revenue / eligible.length : 0)
  const ranked = (map: Map<string, number>, limit?: number) => [...map.entries()]
    .map(([label, revenue]) => ({ label, revenue, perPatient: per(revenue) }))
    .sort((a, b) => b.revenue - a.revenue || a.label.localeCompare(b.label))
    .slice(0, limit)
  return {
    patients: eligible.length,
    excluded,
    entries,
    firstRevenue: per(firstRevenue),
    returnRate: eligible.length ? (returned / eligible.length) * 100 : 0,
    followOn: per(followRevenue),
    byService: ranked(serviceRevenue),
    byType: ranked(typeRevenue, 10),
  }
}

export type GynaeFunnel = {
  current: FunnelCohort
  previous: FunnelCohort
  verdict: string
  topOfFunnel: boolean
  currentWindow: Range
  previousWindow: Range
  caption: string
}

/** Last day of the last month that still has 180 days before the end of the data. */
function eligibleMonthEnd(maxDate: string): string {
  const cutoff = addDays(maxDate, -180)
  const [year, month, day] = cutoff.split("-").map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day >= lastDay) return `${cutoff.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`
  return new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10)
}

/** Eligible months of the current period, and the same months one year earlier. */
export function funnelWindows(range: Range, maxDate: string): { current: Range; previous: Range } | null {
  const cap = eligibleMonthEnd(maxDate)
  const end = range.end < cap ? range.end : cap
  if (range.start > end) return null
  const current = { start: range.start, end }
  return { current, previous: { start: addMonths(current.start, -12), end: addMonths(current.end, -12) } }
}

export function gynaeFunnel(rows: Visit[], range: Range, maxDate: string): GynaeFunnel {
  const history = indexPatients(rows)
  const windows = funnelWindows(range, maxDate)
  const empty: Range = { start: "9999-12-31", end: "0001-01-01" }
  const currentWindow = windows?.current ?? empty
  const previousWindow = windows?.previous ?? empty
  const current = cohortOf(rows, currentWindow, maxDate, history)
  const previous = cohortOf(rows, previousWindow, maxDate, history)
  const returnGap = Math.abs(current.returnRate - previous.returnRate)
  const followGap = previous.followOn === 0 ? null : Math.abs((current.followOn - previous.followOn) / previous.followOn)
  const topOfFunnel = followGap != null && returnGap < 5 && followGap < 0.1
  let verdict = "The loss is at the top of the funnel: fewer new gynae patients, while those who come behave as before."
  if (!topOfFunnel) {
    const priorService = new Map(previous.byService.map((row) => [row.label, row.perPatient]))
    const fallen = current.byService
      .map((row) => ({ label: row.label, change: row.perPatient - (priorService.get(row.label) ?? 0) }))
      .filter((row) => row.change < 0)
      .sort((a, b) => a.change - b.change)
      .slice(0, 3)
    verdict = fallen.length
      ? `Follow-on spend changed. The largest falls per new patient were ${fallen.map((row) => `${row.label} (${formatExactMoney(row.change)})`).join(", ")}.`
      : "Follow-on behaviour changed, but no service line's follow-on revenue per patient fell."
  }
  const caption = windows
    ? `Eligible first visits: ${formatRange(currentWindow)} · Compared with: ${formatRange(previousWindow)}.`
    : "No month in this period has a full 180 days before the end of the data."
  return { current, previous, verdict, topOfFunnel, currentWindow, previousWindow, caption }
}

export type MonthEntry = { month: string } & Record<string, number | string | null>

export function gynaeMonthly(rows: Visit[], range: Range): { points: MonthEntry[]; labels: string[] } {
  const start = "2025-03"
  const end = range.end.slice(0, 7)
  const labels = GYN_ENTRIES.map((entry) => entry.label)
  if (end < start) return { points: [], labels }
  const points = monthsBetween(`${start}-01`, range.end).filter((month) => month >= start).map((month) => {
    const point: MonthEntry = { month }
    for (const entry of GYN_ENTRIES) {
      point[entry.label] = rows.filter((row) => row.isFirstVisit && row.month === month && row.type === entry.type).length
    }
    return point
  })
  return { points, labels }
}

export type FreshSplit = {
  label: string
  patients: number
  revenue: number
}

export function newReturning(rows: Visit[], range: Range, minDate: string, prior: Range = storyPrior(range)): { current: FreshSplit[]; previous: FreshSplit[] | null; note: string | null } {
  const split = (window: Range): FreshSplit[] => {
    const seen = rows.filter((row) => inRange(row.date, window))
    let freshPatients = new Set<string>()
    let knownPatients = new Set<string>()
    let freshRevenue = 0
    let knownRevenue = 0
    for (const row of seen) {
      const fresh = row.firstVisitDate >= window.start && row.firstVisitDate <= window.end
      if (fresh) {
        freshPatients.add(row.patientId)
        freshRevenue += row.revenue
      } else {
        knownPatients.add(row.patientId)
        knownRevenue += row.revenue
      }
    }
    return [
      { label: "First seen in this period", patients: freshPatients.size, revenue: freshRevenue },
      { label: "Seen before", patients: knownPatients.size, revenue: knownRevenue },
    ]
  }
  const comparable = prior.start >= addMonths(minDate, 13)
  return {
    current: split(range),
    previous: comparable ? split(prior) : null,
    note: comparable ? null : "Not enough history before this period to tell new from returning reliably.",
  }
}

export type TopCustomers = {
  patients: number
  cohort: number
  revenueShare: number
  minimum: number
  average: number
  visits: number
  tenure: number | null
  firstService: { service: string; patients: number; share: number }[]
  payers: { payer: string; patients: number }[]
  spend: { service: string; revenue: number }[]
  leadService: string
  leadShare: number
}

type RankedPatient = {
  id: string
  revenue: number
  visits: number
  payer: string
  service: string
  tenure: number
  spend: Visit[]
}

function describeDecile(ranked: RankedPatient[], size: number): TopCustomers | null {
  if (!ranked.length || size < 1) return null
  const ordered = [...ranked].sort((a, b) => b.revenue - a.revenue || a.id.localeCompare(b.id))
  const top = ordered.slice(0, size)
  const totalRevenue = ordered.reduce((sum, person) => sum + person.revenue, 0)
  const topRevenue = top.reduce((sum, person) => sum + person.revenue, 0)
  const services = new Map<string, number>()
  const payers = new Map<string, number>()
  const spend = new Map<string, number>()
  for (const person of top) {
    services.set(person.service, (services.get(person.service) ?? 0) + 1)
    payers.set(person.payer, (payers.get(person.payer) ?? 0) + 1)
    for (const visit of person.spend) spend.set(visit.service, (spend.get(visit.service) ?? 0) + visit.revenue)
  }
  const firstService = [...services.entries()]
    .map(([service, patients]) => ({ service, patients, share: (patients / top.length) * 100 }))
    .sort((a, b) => b.patients - a.patients || a.service.localeCompare(b.service))
  return {
    patients: top.length,
    cohort: ordered.length,
    revenueShare: totalRevenue ? (topRevenue / totalRevenue) * 100 : 0,
    minimum: top[top.length - 1]?.revenue ?? 0,
    average: top.length ? topRevenue / top.length : 0,
    visits: top.length ? top.reduce((sum, person) => sum + person.visits, 0) / top.length : 0,
    tenure: median(top.map((person) => person.tenure)),
    firstService,
    payers: [...payers.entries()].map(([payer, patients]) => ({ payer, patients })).sort((a, b) => b.patients - a.patients || a.payer.localeCompare(b.payer)),
    spend: [...spend.entries()].map(([service, revenue]) => ({ service, revenue })).sort((a, b) => b.revenue - a.revenue || a.service.localeCompare(b.service)),
    leadService: firstService[0]?.service ?? "",
    leadShare: firstService[0]?.share ?? 0,
  }
}

/** Arrow text for a top-10% tile. Percent and points use one decimal; tenure is a day gap. */
export function topChange(current: number, previous: number, kind: "percent" | "points" | "days"): { text: string; direction: "up" | "down" | "flat" } {
  if (kind === "percent" && previous === 0) return { text: "new", direction: current === 0 ? "flat" : "up" }
  const delta = kind === "percent" ? ((current - previous) / previous) * 100 : current - previous
  const rounded = roundTo(delta, kind === "days" ? 0 : 1)
  const direction = rounded === 0 ? "flat" : rounded > 0 ? "up" : "down"
  const amount = Math.abs(rounded)
  const text = kind === "days" ? `${formatCount(amount)} days` : kind === "points" ? `${amount.toFixed(1)} pts` : `${amount.toFixed(1)}%`
  return { text, direction }
}

export function topDecile(rows: Visit[], cohort: Range | null): TopCustomers | null {
  const history = indexPatients(rows)
  if (cohort == null) {
    const ranked = [...history.entries()].map(([id, visits]) => {
      const first = visits.find((visit) => visit.isFirstVisit) ?? visits[0]
      const last = visits[visits.length - 1]
      return {
        id,
        revenue: visits.reduce((sum, visit) => sum + visit.revenue, 0),
        visits: visits.length,
        payer: first.payer,
        service: first.service,
        tenure: visits.length > 1 ? daySpan(first.date, last.date) : 0,
        spend: visits,
      }
    })
    return describeDecile(ranked, Math.max(1, Math.round(ranked.length * 0.1)))
  }
  const ranked: RankedPatient[] = []
  for (const [id, visits] of history) {
    const seen = visits.filter((visit) => inRange(visit.date, cohort))
    if (!seen.length) continue
    const first = seen[0]
    const last = seen[seen.length - 1]
    ranked.push({
      id,
      revenue: seen.reduce((sum, visit) => sum + visit.revenue, 0),
      visits: seen.length,
      payer: first.payer,
      service: first.service,
      tenure: seen.length > 1 ? daySpan(first.date, last.date) : 0,
      spend: seen,
    })
  }
  return describeDecile(ranked, Math.floor(ranked.length * 0.1))
}

export type ServiceValueRow = {
  service: string
  patients: number
  averageValue: number
  previousAverage: number | null
  averageChange: number | null
  medianRevenue: number | null
  medianTenure: number | null
  activeShare: number
}

function daySpan(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000)
}

function windowRevenue(history: Visit[], first: Visit): number {
  const end = addDays(first.date, 180)
  return history.reduce((sum, visit) => (visit.date >= first.date && visit.date <= end ? sum + visit.revenue : sum), 0)
}

/** Value per patient in the first 180 days, for patients who have that full window. */
export function serviceValues(rows: Visit[], range: Range, prior: Range, maxDate: string): ServiceValueRow[] {
  const history = indexPatients(rows)
  const activeFrom = addMonths(maxDate, -6)
  const score = (window: Range) => {
    const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, window) && addDays(row.date, 180) <= maxDate)
    const groups = new Map<string, Visit[]>()
    for (const row of starters) {
      const list = groups.get(row.service) ?? []
      list.push(row)
      groups.set(row.service, list)
    }
    const scored = new Map<string, { patients: number; average: number; medianRevenue: number | null; medianTenure: number | null; activeShare: number }>()
    for (const [service, people] of groups) {
      if (people.length < 30) continue
      const revenues: number[] = []
      const tenures: number[] = []
      let active = 0
      for (const person of people) {
        const visits = history.get(person.patientId) ?? []
        revenues.push(windowRevenue(visits, person))
        if (visits.length > 1) tenures.push(daySpan(visits[0].date, visits[visits.length - 1].date))
        if (visits.some((visit) => visit.date >= activeFrom)) active += 1
      }
      const total = revenues.reduce((sum, value) => sum + value, 0)
      scored.set(service, {
        patients: people.length,
        average: total / people.length,
        medianRevenue: median(revenues),
        medianTenure: median(tenures),
        activeShare: (active / people.length) * 100,
      })
    }
    return scored
  }
  const now = score(range)
  const then = score(prior)
  return [...now.entries()].map(([service, current]) => {
    const previousAverage = then.get(service)?.average ?? null
    return {
      service,
      patients: current.patients,
      averageValue: current.average,
      previousAverage,
      averageChange: previousAverage == null || previousAverage === 0 ? null : ((current.average - previousAverage) / previousAverage) * 100,
      medianRevenue: current.medianRevenue,
      medianTenure: current.medianTenure,
      activeShare: current.activeShare,
    }
  }).sort((a, b) => b.averageValue - a.averageValue || a.service.localeCompare(b.service))
}

export type MixPoint = {
  type: string
  service: ServiceLine
  visits: number
  patients: number
  average: number
  visitsPerPatient: number
  repeat: number
  revenue: number
  quadrant: string
}

export function visitMix(rows: Visit[], range: Range): { points: MixPoint[]; medianRepeat: number; medianValue: number } {
  const history = indexPatients(rows)
  const current = rows.filter((row) => inRange(row.date, range))
  const grouped = new Map<string, Visit[]>()
  for (const row of current) {
    const type = row.treatment
    const list = grouped.get(type) ?? []
    list.push(row)
    grouped.set(type, list)
  }
  const draft: Omit<MixPoint, "quadrant">[] = []
  for (const [type, visits] of grouped) {
    if (visits.length < 40) continue
    const ids = [...new Set(visits.map((visit) => visit.patientId))]
    let cameBack = 0
    for (const id of ids) {
      const all = history.get(id) ?? []
      if (all.length > 1) cameBack += 1
    }
    const revenue = visits.reduce((sum, visit) => sum + visit.revenue, 0)
    draft.push({
      type,
      service: visits[0].service,
      visits: visits.length,
      patients: ids.length,
      average: revenue / visits.length,
      visitsPerPatient: visits.length / ids.length,
      repeat: ids.length ? (cameBack / ids.length) * 100 : 0,
      revenue,
    })
  }
  const medianRepeat = median(draft.map((point) => point.repeat)) ?? 0
  const medianValue = median(draft.map((point) => point.average)) ?? 0
  const quadrant = (point: Omit<MixPoint, "quadrant">) => {
    const high = point.average >= medianValue
    const recurring = point.repeat >= medianRepeat
    if (high && recurring) return "High value, recurring"
    if (high) return "High value, one-off cash"
    if (recurring) return "Low value, recurring"
    return "Low value, one-off"
  }
  return { points: draft.map((point) => ({ ...point, quadrant: quadrant(point) })), medianRepeat, medianValue }
}

export const NO_NEXT = "Did not come back"
export const NO_PREVIOUS = "First visit"

export type BubbleStep = { treatment: string; patients: number; share: number }
export type BubblePayer = { payer: string; visits: number; revenue: number; median: number | null; atList: number | null }
export type BubbleDetail = {
  type: string
  quadrant: string
  fee: number | null
  visits: number
  previousVisits: number
  patients: number
  previousPatients: number
  revenue: number
  previousRevenue: number
  average: number | null
  previousAverage: number | null
  bill: string
  previousBill: string | null
  cameBack: number
  previousCameBack: number | null
  payers: BubblePayer[]
  next: BubbleStep[]
  before: BubbleStep[]
  months: { month: string; visits: number }[]
  places: { clinician: string; site: string; visits: number; revenue: number }[]
}

function billText(visits: Visit[]): { text: string; average: number | null } {
  if (!visits.length) return { text: "—", average: null }
  const revenue = visits.reduce((sum, visit) => sum + visit.revenue, 0)
  const averageOf = (payer: string) => {
    const matched = visits.filter((visit) => visit.payer === payer)
    return matched.length ? matched.reduce((sum, visit) => sum + visit.revenue, 0) / matched.length : null
  }
  return { text: billPerVisit(visits.length, revenue, averageOf("Self-pay"), averageOf("Insured")), average: revenue / visits.length }
}

function stepRows(counts: Map<string, number>, tail: string, total: number): BubbleStep[] {
  const share = (patients: number) => (total ? (patients / total) * 100 : 0)
  const named = [...counts.entries()]
    .filter(([treatment]) => treatment !== tail)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([treatment, patients]) => ({ treatment, patients, share: share(patients) }))
  const rest = counts.get(tail) ?? 0
  return [...named, { treatment: tail, patients: rest, share: share(rest) }]
}

/** Who had this treatment in the period, what they paid, and the treatment before and after it. */
export function bubbleDetail(rows: Visit[], treatment: string, range: Range, prior: Range): BubbleDetail | null {
  const history = indexPatients(rows)
  const current = rows.filter((row) => row.treatment === treatment && inRange(row.date, range))
  if (!current.length) return null
  const previous = rows.filter((row) => row.treatment === treatment && inRange(row.date, prior))
  const ids = [...new Set(current.map((visit) => visit.patientId))]
  const previousIds = [...new Set(previous.map((visit) => visit.patientId))]
  const cameBack = (patientIds: string[]) => {
    if (!patientIds.length) return null
    const returned = patientIds.filter((id) => (history.get(id) ?? []).length > 1).length
    return (returned / patientIds.length) * 100
  }
  const revenue = current.reduce((sum, visit) => sum + visit.revenue, 0)
  const previousRevenue = previous.reduce((sum, visit) => sum + visit.revenue, 0)
  const bill = billText(current)
  const previousBill = billText(previous)
  const fee = current.find((visit) => visit.fee != null)?.fee ?? previous.find((visit) => visit.fee != null)?.fee ?? null
  const payers = new Map<string, Visit[]>()
  for (const visit of current) {
    const list = payers.get(visit.payer) ?? []
    list.push(visit)
    payers.set(visit.payer, list)
  }
  const nextCounts = new Map<string, number>()
  const beforeCounts = new Map<string, number>()
  for (const id of ids) {
    const visits = history.get(id) ?? []
    const anchor = visits.findIndex((visit) => visit.treatment === treatment && inRange(visit.date, range))
    const nextVisit = anchor < 0 ? undefined : visits.slice(anchor + 1).find((visit) => visit.treatment !== treatment)
    const previousVisit = anchor < 0 ? undefined : visits.slice(0, anchor).reverse().find((visit) => visit.treatment !== treatment)
    const nextName = nextVisit?.treatment ?? NO_NEXT
    const previousName = previousVisit?.treatment ?? NO_PREVIOUS
    nextCounts.set(nextName, (nextCounts.get(nextName) ?? 0) + 1)
    beforeCounts.set(previousName, (beforeCounts.get(previousName) ?? 0) + 1)
  }
  const places = new Map<string, { clinician: string; site: string; visits: number; revenue: number }>()
  for (const visit of current) {
    const key = `${visit.clinician}\0${visit.site}`
    const row = places.get(key) ?? { clinician: visit.clinician || "—", site: visit.site || "—", visits: 0, revenue: 0 }
    row.visits += 1
    row.revenue += visit.revenue
    places.set(key, row)
  }
  const months = monthsBetween(range.start, range.end).map((month) => ({
    month,
    visits: current.filter((visit) => visit.month === month).length,
  }))
  const quadrant = visitMix(rows, range).points.find((point) => point.type === treatment)?.quadrant ?? ""
  return {
    type: treatment,
    quadrant,
    fee,
    visits: current.length,
    previousVisits: previous.length,
    patients: ids.length,
    previousPatients: previousIds.length,
    revenue,
    previousRevenue,
    average: bill.average,
    previousAverage: previousBill.average,
    bill: bill.text,
    previousBill: previous.length ? previousBill.text : null,
    cameBack: cameBack(ids) ?? 0,
    previousCameBack: cameBack(previousIds),
    payers: [...payers.entries()]
      .map(([payer, visits]) => ({
        payer,
        visits: visits.length,
        revenue: visits.reduce((sum, visit) => sum + visit.revenue, 0),
        median: median(visits.map((visit) => visit.revenue)),
        atList: fee == null ? null : (visits.filter((visit) => Math.round(visit.revenue) === fee).length / visits.length) * 100,
      }))
      .sort((a, b) => b.visits - a.visits || a.payer.localeCompare(b.payer)),
    next: stepRows(nextCounts, NO_NEXT, ids.length),
    before: stepRows(beforeCounts, NO_PREVIOUS, ids.length),
    months,
    places: [...places.values()].sort((a, b) => b.visits - a.visits || b.revenue - a.revenue || a.clinician.localeCompare(b.clinician)).slice(0, 5),
  }
}

export type MaternityBand = { label: string; price: number | null; patients: number }

export type MaternityCheck = {
  patients: number
  months: number
  perYear: number
  median: number | null
  lower: number | null
  upper: number | null
  packageRevenue: number
  caption: string
  bands: MaternityBand[]
}

const MATERNITY_BANDS: { label: string; price: number }[] = [
  { label: "Full package", price: 10000 },
  { label: "From 24 weeks", price: 8500 },
  { label: "From 32 weeks", price: 8000 },
  { label: "Delivery only", price: 7500 },
]

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const index = (sorted.length - 1) * p
  const lower = Math.floor(index)
  const upper = Math.ceil(index)
  if (lower === upper) return sorted[lower]
  return sorted[lower] * (upper - index) + sorted[upper] * (index - lower)
}

function isPackage(row: Visit): boolean {
  return row.service === "Maternity packages"
}

export function maternityCheck(rows: Visit[], range: Range, minDate: string, maxDate: string): MaternityCheck {
  const history = indexPatients(rows)
  const totals: number[] = []
  let packageRevenue = 0
  for (const visits of history.values()) {
    const packages = visits.filter(isPackage)
    if (!packages.length) continue
    const first = packages[0]
    if (!inRange(first.date, range)) continue
    totals.push(visits.reduce((sum, visit) => sum + visit.revenue, 0))
    packageRevenue += packages.reduce((sum, visit) => sum + visit.revenue, 0)
  }
  const months = Math.max(1, monthsBetween(minDate, maxDate).length)
  const everyone = [...history.values()].filter((visits) => visits.some(isPackage)).length
  const perYear = (everyone / months) * 12
  const roundedYear = Math.round(perYear)
  const band = roundedYear >= 20 && roundedYear <= 40 ? "inside" : "outside"
  const caption = `${formatCount(everyone)} patients in ${formatCount(months)} months, about ${formatCount(roundedYear)} a year, ${band} 20–40.`
  const packageTotals: number[] = []
  for (const visits of history.values()) {
    const packages = visits.filter(isPackage)
    if (!packages.length || !inRange(packages[0].date, range)) continue
    packageTotals.push(packages.reduce((sum, visit) => sum + visit.revenue, 0))
  }
  const bands = maternityBands(packageTotals)
  return {
    patients: totals.length,
    months,
    perYear,
    median: percentile(totals, 0.5),
    lower: percentile(totals, 0.25),
    upper: percentile(totals, 0.75),
    packageRevenue,
    caption,
    bands,
  }
}

/** Nearest of the four package prices, when the patient's instalments land within 12%. */
function maternityBands(totals: number[]): MaternityBand[] {
  const counts = new Map<string, number>(MATERNITY_BANDS.map((band) => [band.label, 0]))
  let other = 0
  for (const total of totals) {
    const nearest = MATERNITY_BANDS.reduce((best, band) => Math.abs(band.price - total) < Math.abs(best.price - total) ? band : best)
    if (nearest.price > 0 && Math.abs(nearest.price - total) / nearest.price <= 0.12) counts.set(nearest.label, (counts.get(nearest.label) ?? 0) + 1)
    else other += 1
  }
  return [
    ...MATERNITY_BANDS.map((band) => ({ label: band.label, price: band.price, patients: counts.get(band.label) ?? 0 })),
    { label: "Part-paid", price: null, patients: other },
  ]
}

export const SALES_SECTIONS = ["Gynaecology", "Obstetrics & maternity", "Scans", "NIPT", "Paediatrics", "Physiotherapy", "GP", "Dietitian", "Health packages"] as const

/** Fee-page section, shown under the sales-story groups. */
export function salesSection(section: string): string {
  if (section === "Obstetrics" || section === "Maternity") return "Obstetrics & maternity"
  if (section === "Ultrasound") return "Scans"
  if (section === "Private GP") return "GP"
  return section
}

/** Prefix a treatment when the fee-page name is shared across sections. */
export function treatmentLabel(section: string, name: string): string {
  const group = salesSection(section)
  if (group === "Physiotherapy" && name === "Initial Consultation (60 min)") return "Physiotherapy – Initial (60 min)"
  if (group === "Physiotherapy" && name === "Follow-up Consultation (45 min)") return "Physiotherapy – Follow-up (45 min)"
  if (group === "Dietitian" && name === "Initial Consultation") return "Dietitian – Initial consultation"
  if (group === "Dietitian" && name === "Follow-up Consultation") return "Dietitian – Follow-up consultation"
  return name
}

export type PriceRow = {
  name: string
  label: string
  section: string
  listPrice: number | null
  visits: number
  visitsPrev: number
  revenue: number
  revPrev: number
  share: number
  selfPayVisits: number
  insuredVisits: number
  selfPayAvg: number | null
  insuredAvg: number | null
  billVisits: number
  billRevenue: number
  billSelfPay: number | null
  billInsured: number | null
  medianPaid: number | null
  paidVsList: number | null
}

export type MixSection = {
  section: string
  rows: PriceRow[]
  subtotal: PriceRow
}

function payerSplit(visits: Visit[]) {
  const selfPay = visits.filter((visit) => visit.payer === "Self-pay")
  const insured = visits.filter((visit) => visit.payer === "Insured")
  const average = (list: Visit[]) => (list.length ? list.reduce((sum, visit) => sum + visit.revenue, 0) / list.length : null)
  const bill = billParts(visits)
  return {
    selfPayVisits: selfPay.length,
    insuredVisits: insured.length,
    selfPayAvg: average(selfPay),
    insuredAvg: average(insured),
    billVisits: bill.visits,
    billRevenue: bill.revenue,
    billSelfPay: bill.selfPay,
    billInsured: bill.insured,
  }
}

function mixRow(name: string, section: string, price: number | null, current: Visit[], previous: Visit[], total: number): PriceRow {
  const revenue = current.reduce((sum, visit) => sum + visit.revenue, 0)
  const paid = median(current.filter((visit) => visit.payer === "Self-pay" && visit.basis === "Patient invoice").map((visit) => visit.revenue))
  return {
    name,
    label: treatmentLabel(section, name),
    section: salesSection(section),
    listPrice: price,
    visits: current.length,
    visitsPrev: previous.length,
    revenue,
    revPrev: previous.reduce((sum, visit) => sum + visit.revenue, 0),
    share: total ? (revenue / total) * 100 : 0,
    ...payerSplit(current),
    medianPaid: paid,
    paidVsList: paid != null && price ? ((paid - price) / price) * 100 : null,
  }
}

function bySales(a: PriceRow, b: PriceRow): number {
  const aEmpty = a.visits === 0
  const bEmpty = b.visits === 0
  if (aEmpty !== bEmpty) return aEmpty ? 1 : -1
  return b.revenue - a.revenue || a.label.localeCompare(b.label)
}

export function salesMix(rows: Visit[], items: PriceItem[], range: Range, prior: Range = storyPrior(range)): { sections: MixSection[]; rows: PriceRow[]; rare: PriceRow[]; unmatched: { type: string; visits: number; revenue: number }[] } {
  const current = rows.filter((row) => inRange(row.date, range))
  const previous = rows.filter((row) => inRange(row.date, prior))
  const total = current.reduce((sum, row) => sum + row.revenue, 0)
  const bucket = (list: Visit[]) => {
    const assigned = new Map<string, Visit[]>()
    const unmatchedVisits = new Map<string, Visit[]>()
    const maternity: Visit[] = []
    for (const visit of list) {
      if (visit.treatment === "Maternity Care Package") {
        maternity.push(visit)
        continue
      }
      if (!visit.listed) {
        if (visit.service !== "NIPT screening") {
          const visits = unmatchedVisits.get(visit.treatment) ?? []
          visits.push(visit)
          unmatchedVisits.set(visit.treatment, visits)
        }
        continue
      }
      const visits = assigned.get(visit.treatment) ?? []
      visits.push(visit)
      assigned.set(visit.treatment, visits)
    }
    return { assigned, unmatchedVisits, maternity }
  }
  const now = bucket(current)
  const then = bucket(previous)
  const table = items.map((item) => mixRow(item.name, item.section, item.price, now.assigned.get(item.name) ?? [], then.assigned.get(item.name) ?? [], total))
  table.push(mixRow("Maternity Care Package", "Maternity", null, now.maternity, then.maternity, total))
  const unmatched = [...now.unmatchedVisits.entries()]
    .map(([type, visits]) => ({ type, visits: visits.length, revenue: visits.reduce((sum, visit) => sum + visit.revenue, 0) }))
    .filter((row) => row.visits > 0)
    .sort((a, b) => b.revenue - a.revenue || a.type.localeCompare(b.type))
  const sections = SALES_SECTIONS.map((section) => {
    const members = table.filter((row) => row.section === section).sort(bySales)
    const names = new Set(members.map((row) => row.name))
    const inSection = (visit: Visit) => visit.listed && names.has(visit.treatment)
    const currentVisits = current.filter(inSection)
    const previousVisits = previous.filter(inSection)
    return { section, rows: members, subtotal: { ...mixRow(section, section, null, currentVisits, previousVisits, total), label: section } }
  })
  return { sections, rows: table, rare: table.filter((row) => row.visits < 5).sort((a, b) => a.visits - b.visits || a.label.localeCompare(b.label)), unmatched }
}

export type SalesStory = {
  legend: string
  sentences: string[]
  gynaeTitle: string
  bridge: GynaeBridge
  funnel: GynaeFunnel
  monthly: { points: MonthEntry[]; labels: string[] }
  freshTitle: string
  freshStory: string
  fresh: ReturnType<typeof newReturning>
  customerTitle: string
  customerStory: string
  top: TopCustomers | null
  previousTop: TopCustomers | null
  serviceValues: ServiceValueRow[]
  mixTitle: string
  mixStory: string
  points: MixPoint[]
  medianRepeat: number
  medianValue: number
  maternity: MaternityCheck
  listTitle: string
  listStory: string
  list: ReturnType<typeof salesMix>
  growing: string[]
}

function money(value: number): string {
  return formatExactMoney(value)
}

function briefType(type: string): string {
  const name = type.toLowerCase()
  if (name.includes("coil removal")) return "Coil removal"
  if (name.includes("hormonal coil")) return "Hormonal coil"
  if (name.includes("copper coil")) return "Copper coil"
  if (name.includes("combined consultation and ultrasound")) return "Consult + scan"
  if (name.includes("follow up gynaecology")) return "Gynae follow-up"
  if (name.startsWith("gynaecology consultation")) return "New gynae consult"
  if (name.includes("maternity")) return "Maternity package"
  if (name.includes("paediatric")) return "Paediatric consult"
  if (name.includes("breast")) return "Breast scan"
  if (name.includes("initial consultation (60")) return "Physio initial"
  if (name.includes("follow-up consultation (45")) return "Physio follow-up"
  if (name.includes("physio") || name.includes("mummy") || name.includes("mot")) return "Physiotherapy"
  return type.split(/\s+/).slice(0, 3).join(" ")
}

function holeSentence(bridge: GynaeBridge): string | null {
  const row = (name: string) => bridge.types.find((item) => item.type === name)
  const initial = row("Gynaecology Consultation (initial)")
  const follow = row("Follow Up Gynaecology Consultation (in person)")
  const scan = row("Combined Consultation and Ultrasound")
  if (!initial?.visitsPrev || !follow?.visitsPrev || !scan?.visitsPrev) return null
  const visitPct = (item: GynaeTypeRow) => Math.round(((item.visitsCur - item.visitsPrev) / item.visitsPrev) * 100)
  const initialPct = visitPct(initial)
  const followPct = visitPct(follow)
  const scanPct = visitPct(scan)
  if (initialPct >= 0 || followPct >= 0 || scan.change <= 0 || Math.abs(scanPct) > 5) return null
  const signed = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value)}%`
  return `The gynae hole is new consultations (${signed(initialPct)}) and the follow-ups they feed (${signed(followPct)}); combined consult + scan held steady and grew in value.`
}

export function salesStory(rows: Visit[], items: PriceItem[], range: Range, minDate: string, maxDate: string): SalesStory {
  const prior = storyPrior(range)
  const enough = prior.start >= minDate
  const now = rows.filter((row) => inRange(row.date, range))
  const then = enough ? rows.filter((row) => inRange(row.date, prior)) : []
  const revenueNow = now.reduce((sum, row) => sum + row.revenue, 0)
  const revenueThen = then.reduce((sum, row) => sum + row.revenue, 0)
  const patientsNow = new Set(now.map((row) => row.patientId)).size
  const patientsThen = new Set(then.map((row) => row.patientId)).size
  const revenuePct = enough ? pct(revenueNow, revenueThen) : null
  const visitPct = enough ? pct(now.length, then.length) : null
  const patientPct = enough ? pct(patientsNow, patientsThen) : null
  const bridge = gynaeBridge(rows, range, prior)
  const funnel = gynaeFunnel(rows, range, maxDate)
  const fresh = newReturning(rows, range, minDate, prior)
  const top = topDecile(rows, range)
  const previousTop = topDecile(rows, prior)
  const allCustomers = topDecile(rows, null)
  const values = serviceValues(rows, range, prior, maxDate)
  const matrix = visitMix(rows, range)
  const maternity = maternityCheck(rows, range, minDate, maxDate)
  const list = salesMix(rows, items, range)

  const serviceChange = SERVICE_LINES.map((service) => {
    const current = now.filter((row) => row.service === service).reduce((sum, row) => sum + row.revenue, 0)
    const previous = then.filter((row) => row.service === service).reduce((sum, row) => sum + row.revenue, 0)
    return { service, change: current - previous, growth: pct(current, previous) }
  }).sort((a, b) => a.change - b.change)
  const typeNow = tally(now, (row) => row.treatment)
  const typeThen = tally(then, (row) => row.treatment)
  const growingTypeRows = [...new Set([...typeNow.keys(), ...typeThen.keys()])].flatMap((type) => {
    const current = typeNow.get(type)
    const previous = typeThen.get(type)
    const visits = (current?.visits ?? 0) + (previous?.visits ?? 0)
    if (visits < 30) return []
    const gain = (current?.revenue ?? 0) - (previous?.revenue ?? 0)
    return gain > 0 ? [{ type, gain }] : []
  }).sort((a, b) => b.gain - a.gain || a.type.localeCompare(b.type)).slice(0, 3)
  const growing = growingTypeRows.map((row) => `${briefType(row.type)} +${formatExactMoney(row.gain)}`)

  const sentences: string[] = []
  if (revenuePct != null && visitPct != null && patientPct != null) {
    const move = (value: number, noun: string) => (roundTo(value, 1) === 0 ? `no change in ${noun}` : `${absPct(value)} ${value > 0 ? "more" : "fewer"} ${noun}`)
    const revenueClause = roseFell(revenuePct) === "was unchanged"
      ? `Revenue was unchanged at ${formatTileMoney(revenueNow)}`
      : `Revenue ${roseFell(revenuePct)} ${absPct(revenuePct)} to ${formatTileMoney(revenueNow)}`
    sentences.push(`${revenueClause}, on ${move(visitPct, "visits")} and ${move(patientPct, "patients")}.`)
  }
  const billChange = enough && now.length && then.length ? pct(revenueNow / now.length, revenueThen / then.length) : null
  if (billChange != null) {
    const direction = roseFell(billChange)
    sentences.push(direction === "was unchanged"
      ? "Each visit is billed the same on average (tests and procedures added on the day)."
      : `Each visit is billed ${absPct(billChange)} ${billChange > 0 ? "more" : "less"} on average (tests and procedures added on the day).`)
  }
  const loser = serviceChange.find((row) => row.change < 0)
  const totalChange = revenueNow - revenueThen
  const hole = enough ? holeSentence(bridge) : null
  if (hole) sentences.push(hole)
  else if (enough && loser && totalChange !== 0) {
    const movement = totalChange < 0 ? "fall" : "rise"
    const clause = loser.service === "Gynaecology" && funnel.topOfFunnel ? ", mostly fewer new patients" : ""
    sentences.push(`${loser.service} is ${money(Math.abs(loser.change))} of the ${movement}${clause}.`)
  }
  const freshRevenue = fresh.current[0]?.revenue ?? 0
  if (allCustomers && allCustomers.patients) sentences.push(`Top 10% of patients: ${formatPct(allCustomers.revenueShare)} of revenue, ${formatPct(allCustomers.leadShare)} from ${allCustomers.leadService}.`)
  if (enough) sentences.push(growing.length ? `Biggest gains: ${growing.join(", ")}.` : "No treatment with 30 or more visits grew.")

  const gynaeVerb = roseFell(bridge.previous ? ((bridge.current - bridge.previous) / bridge.previous) * 100 : bridge.change)
  const gynaeTitle = gynaeVerb === "was unchanged"
    ? "Gynaecology revenue was unchanged"
    : `Gynaecology revenue ${gynaeVerb === "rose" ? "rose" : "fell"} ${money(Math.abs(bridge.change))}`
  const freshShare = revenueNow ? (freshRevenue / revenueNow) * 100 : 0
  const freshTitle = `${formatPct(freshShare)} of revenue is from new patients`
  const freshStory = fresh.note ?? `The comparison period splits the same way: ${formatCount(fresh.previous?.[0]?.patients ?? 0)} first seen then, ${formatCount(fresh.previous?.[1]?.patients ?? 0)} seen before.`
  const customerTitle = top ? `The top 10% bring in ${formatPct(top.revenueShare)} of revenue` : "Best customers"
  const customerStory = "A period ranks patients on revenue inside that period. The top 10% is the top tenth, rounded down, compared with the previous period. All data is lifetime revenue and has no comparison."
  const mixTitle = matrix.points.length ? "What is recurring, and what is one-off cash" : "Not enough visits to split recurring from one-off"
  const mixStory = "Each bubble is an appointment type with at least 40 visits. The cross is the median repeat rate and the median revenue per visit."
  const listTitle = `${formatCount(list.rare.length)} price-list items had fewer than 5 visits`
  const listStory = "Matched with the same appointment-type rules as the rest of the dashboard. A Horizon invoice attaches to the closest panel. Under £150 it is a deposit on Horizon 27."

  return {
    legend: storyLegend(range),
    sentences,
    gynaeTitle,
    bridge,
    funnel,
    monthly: gynaeMonthly(rows, range),
    freshTitle,
    freshStory,
    fresh,
    customerTitle,
    customerStory,
    top,
    previousTop,
    serviceValues: values,
    mixTitle,
    mixStory,
    points: matrix.points,
    medianRepeat: matrix.medianRepeat,
    medianValue: matrix.medianValue,
    maternity,
    listTitle,
    listStory,
    list,
    growing,
  }
}
