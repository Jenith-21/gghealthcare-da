import { formatDay, formatExactMoney, formatPence, formatPct, formatSignedPct, formatTileMoney } from "./format"
import { journeyLabel } from "./journeys"
import {
  ENTRY_GROUPS,
  SERVICE_LINES,
  type Range,
  type ServiceLine,
  type Visit,
  addDays,
  addMonths,
  daysInclusive,
  billParts,
  displayType,
  formatRange,
  inRange,
  isGynaeInitial,
  isJourneyStart,
  listPrice,
  median,
  serviceLine,
  monthsBetween,
  previousRange,
  roundTo,
  weekdayIndex,
} from "./prepare"

export const LEAD_CONSULTANT = "Dr Berrin Tezcan"
export const FIRST_TIME_FROM = "2025-03"
export const HISTORY_NOTE = "n/a — not enough history"
export const COHORT_NOTE = "Recent cohorts have had little time to return; figures will understate value."
export const FIRST_TIME_NOTE = "Months before March 2025 are excluded."
export const LIST_NOTE = "Above list = tests and procedures added during the visit (confirmed by the clinic)."
export const UNINVOICED_NOTE = "A list to check, not confirmed lost revenue: many insured visits may sit in shared insurer invoices."

export type Metric = { current: number; previous: number | null; pct: number | null }

export type MonthPoint = { month: string; revenue: number; average: number | null; period: "comparison" | "current" }

export type Overview = {
  headline: string
  rangeLabel: string
  comparisonLabel: string
  enough: boolean
  cohortNote: string | null
  kpis: {
    revenue: Metric
    appointments: Metric
    patients: Metric
    revenuePerAppointment: Metric
    revenuePerPatient: Metric
    gynaeInitials: Metric
    firstTimePatients: Metric
    returnedShare: Metric
    insuredShare: Metric
    leadShare: Metric
  }
  monthly: MonthPoint[]
  boundary: string | null
  serviceChange: { service: string; change: number }[] | null
  demand: { month: string; firstTime: number | null; gynaeInitials: number }[]
  mix: { service: string; visitShare: number; revenueShare: number }[]
  mixCaption: string
  wrong: string[]
  right: string[]
}

export type ServiceRow = {
  service: string
  revenue: number
  revenueChange: number | null
  visits: number
  comparisonVisits: number | null
  visitsChange: number | null
  average: number | null
  revenueShare: number
  visitShare: number
  patients: number
  comparisonPatients: number | null
  comparisonRevenue: number | null
}

export type EntryRow = { label: string; current: number; previous: number | null; pct: number | null }

export type TypeRow = {
  type: string
  service: string
  previousVisits: number | null
  currentVisits: number
  visitsChange: number | null
  previousRevenue: number | null
  revenue: number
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

export type Services = {
  enough: boolean
  rows: ServiceRow[]
  entries: EntryRow[]
  types: TypeRow[]
  callout: string | null
}

export const SPEND_TIERS = [
  { label: "£0", test: (value: number) => value <= 0 },
  { label: "Up to £500", test: (value: number) => value > 0 && value <= 500 },
  { label: "£500–£1k", test: (value: number) => value > 500 && value <= 1000 },
  { label: "£1k–£2k", test: (value: number) => value > 1000 && value <= 2000 },
  { label: "£2k–£8k", test: (value: number) => value > 2000 && value < 8000 },
  { label: "£8k and over", test: (value: number) => value >= 8000 },
]

export type TierRow = { label: string; patients: number; previousPatients: number | null; revenue: number; previousRevenue: number | null; patientShare: number; revenueShare: number }

export type FirstServiceRow = {
  service: string
  patients: number
  cameBack: number
  backWithin90: number
  visitsPerPatient: number
  multiService: number
  averageValue: number
  medianRevenue: number | null
  medianTenure: number | null
  activeShare: number
  previousAverage: number | null
  averageChange: number | null
}

export type Patients = {
  enough: boolean
  cohortNote: string | null
  tiers: TierRow[]
  tierCaption: string
  firstServices: FirstServiceRow[]
  visitBuckets: { label: string; patientShare: number; revenueShare: number }[]
  funnel: { label: string; count: number; share: number }[]
  funnelCohort: number
  funnelValues: { label: string; value: number | null; patients: number; previous: number | null; pct: number | null }[]
  lapsed: { service: string; patients: number; previousPatients: number | null; averageValue: number; patientChange: number | null }[]
}

export type Lever = { title: string; value: number; logic: string }

export type Operations = {
  enough: boolean
  clinicians: { clinician: string; current: number; previous: number | null }[]
  leadCaption: string
  sites: { site: string; revenue: number; previous: number | null; change: number | null; visits: number; average: number | null }[]
  payers: { payer: string; current: number; previous: number | null; change: number | null }[]
  weekdays: { weekday: string; average: number }[]
  uninvoiced: { service: string; visits: number; selfPay: number; insured: number; estimated: number }[]
  uninvoicedTotal: { visits: number; selfPay: number; insured: number; estimated: number }
  levers: Lever[]
  upside: number
  upsideLogic: string
  revenueChange: number | null
}

export type Period = {
  range: Range
  previous: Range
  enough: boolean
  current: Visit[]
  prior: Visit[]
  minDate: string
  maxDate: string
  cohortNote: string | null
}

export function periodOf(rows: Visit[], range: Range): Period {
  const dates = rows.map((row) => row.date)
  const minDate = dates.reduce((min, date) => (date < min ? date : min), dates[0] ?? range.start)
  const maxDate = dates.reduce((max, date) => (date > max ? date : max), dates[0] ?? range.end)
  const previous = previousRange(range)
  const enough = Boolean(minDate) && previous.start >= minDate
  return {
    range,
    previous,
    enough,
    current: rows.filter((row) => inRange(row.date, range)),
    prior: enough ? rows.filter((row) => inRange(row.date, previous)) : [],
    minDate,
    maxDate,
    cohortNote: maxDate && range.end > addMonths(maxDate, -6) ? COHORT_NOTE : null,
  }
}

function metric(current: number, previous: number | null, enough: boolean): Metric {
  if (!enough || previous == null) return { current, previous: null, pct: null }
  if (previous === 0) return { current, previous, pct: current === 0 ? 0 : null }
  return { current, previous, pct: ((current - previous) / previous) * 100 }
}

function sumRevenue(rows: Visit[]): number {
  return rows.reduce((total, row) => total + row.revenue, 0)
}

function patientsOf(rows: Visit[]): Set<string> {
  return new Set(rows.map((row) => row.patientId))
}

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

function roseFell(pct: number): string {
  const rounded = roundTo(pct, 1)
  if (rounded === 0) return "was unchanged"
  return rounded > 0 ? "rose" : "fell"
}

function absPct(pct: number): string {
  return `${Math.abs(roundTo(pct, 1)).toFixed(1)}%`
}

function headline(revenue: Metric, perVisit: Metric, visits: Metric, firstTime: Metric, range: Range): string {
  const when = formatRange(range)
  const money = formatTileMoney(revenue.current)
  if (revenue.pct == null || perVisit.pct == null || visits.pct == null || firstTime.pct == null) {
    return `Revenue was ${money} in ${when}. ${HISTORY_NOTE}.`
  }
  const revenueClause = roseFell(revenue.pct) === "was unchanged" ? `Revenue was unchanged at ${money}` : `Revenue ${roseFell(revenue.pct)} ${absPct(revenue.pct)} to ${money}`
  const piece = (label: string, pct: number) => (roseFell(pct) === "was unchanged" ? `${label} was unchanged` : `${label} ${roseFell(pct)} ${absPct(pct)}`)
  return `${revenueClause} in ${when}. ${piece("Revenue per visit", perVisit.pct)}, while ${piece("visits", visits.pct)} and ${piece("first-time patients", firstTime.pct)}.`
}

function spendMap(rows: Visit[]): Map<string, number> {
  const spend = new Map<string, number>()
  for (const row of rows) spend.set(row.patientId, (spend.get(row.patientId) ?? 0) + row.revenue)
  return spend
}

function tierCounts(spend: Map<string, number>): { patients: number; revenue: number }[] {
  return SPEND_TIERS.map((tier) => {
    let patients = 0
    let revenue = 0
    for (const amount of spend.values()) {
      if (!tier.test(amount)) continue
      patients += 1
      revenue += amount
    }
    return { patients, revenue }
  })
}

export function overview(rows: Visit[], range: Range, prices: Map<string, number> = new Map()): Overview {
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  const revenue = metric(sumRevenue(current), enough ? sumRevenue(prior) : null, enough)
  const appointments = metric(current.length, enough ? prior.length : null, enough)
  const patientCount = patientsOf(current).size
  const priorPatients = patientsOf(prior)
  const patients = metric(patientCount, enough ? priorPatients.size : null, enough)
  const perAppointment = metric(
    current.length ? revenue.current / current.length : 0,
    enough && prior.length ? (revenue.previous ?? 0) / prior.length : enough ? 0 : null,
    enough,
  )
  const perPatient = metric(
    patientCount ? revenue.current / patientCount : 0,
    enough && priorPatients.size ? (revenue.previous ?? 0) / priorPatients.size : enough ? 0 : null,
    enough,
  )
  const gynaeNow = current.filter((row) => isGynaeInitial(row.type)).length
  const gynaeThen = prior.filter((row) => isGynaeInitial(row.type)).length
  const gynaeInitials = metric(gynaeNow, enough ? gynaeThen : null, enough)
  const firstNow = current.filter((row) => row.isFirstVisit && row.month >= FIRST_TIME_FROM).length
  const firstThen = prior.filter((row) => row.isFirstVisit && row.month >= FIRST_TIME_FROM).length
  const firstTimePatients = metric(firstNow, enough ? firstThen : null, enough)

  const currentIds = patientsOf(current)
  const returnedCount = enough ? [...priorPatients].filter((id) => currentIds.has(id)).length : 0
  const returnedShare: Metric = { current: Number.NaN, previous: null, pct: null }
  if (enough && priorPatients.size) {
    const earlier = previousRange(period.previous)
    const earlierEnough = earlier.start >= period.minDate
    const earlierIds = earlierEnough ? patientsOf(rows.filter((row) => inRange(row.date, earlier))) : new Set<string>()
    const priorIds = patientsOf(prior)
    const earlierReturned = [...earlierIds].filter((id) => priorIds.has(id)).length
    const previousRate = earlierEnough && earlierIds.size ? (earlierReturned / earlierIds.size) * 100 : null
    returnedShare.current = (returnedCount / priorPatients.size) * 100
    returnedShare.previous = previousRate
    returnedShare.pct = previousRate == null ? null : previousRate === 0 ? (returnedShare.current === 0 ? 0 : null) : ((returnedShare.current - previousRate) / previousRate) * 100
  }

  const insuredNow = sumRevenue(current.filter((row) => row.payer === "Insured"))
  const insuredThen = sumRevenue(prior.filter((row) => row.payer === "Insured"))
  const selfNow = sumRevenue(current.filter((row) => row.payer === "Self-pay"))
  const selfThen = sumRevenue(prior.filter((row) => row.payer === "Self-pay"))
  const insuredShare = metric(
    revenue.current ? (insuredNow / revenue.current) * 100 : 0,
    enough && revenue.previous ? (insuredThen / revenue.previous) * 100 : enough ? 0 : null,
    enough,
  )
  const leadNow = sumRevenue(current.filter((row) => row.clinician === LEAD_CONSULTANT))
  const leadThen = sumRevenue(prior.filter((row) => row.clinician === LEAD_CONSULTANT))
  const leadShare = metric(
    revenue.current ? (leadNow / revenue.current) * 100 : 0,
    enough && revenue.previous ? (leadThen / revenue.previous) * 100 : enough ? 0 : null,
    enough,
  )

  const chartStart = enough ? period.previous.start : range.start
  const monthList = monthsBetween(chartStart, range.end)
  const revenueByMonth = new Map<string, number>()
  for (const row of rows) {
    if (row.date < chartStart || row.date > range.end) continue
    revenueByMonth.set(row.month, (revenueByMonth.get(row.month) ?? 0) + row.revenue)
  }
  const monthly: MonthPoint[] = monthList.map((month, index) => {
    const amount = revenueByMonth.get(month) ?? 0
    const trail = monthList.slice(Math.max(0, index - 2), index + 1).map((item) => revenueByMonth.get(item) ?? 0)
    return {
      month,
      revenue: amount,
      average: index >= 2 ? trail.reduce((total, value) => total + value, 0) / 3 : null,
      period: month >= range.start.slice(0, 7) ? "current" : "comparison",
    }
  })

  const serviceChange = enough
    ? SERVICE_LINES.map((service) => ({
        service,
        change: sumRevenue(current.filter((row) => row.service === service)) - sumRevenue(prior.filter((row) => row.service === service)),
      }))
        .filter((item) => item.change !== 0)
        .sort((a, b) => a.change - b.change)
    : null

  const demand = monthsBetween(range.start, range.end).map((month) => ({
    month,
    firstTime: month < FIRST_TIME_FROM ? null : current.filter((row) => row.month === month && row.isFirstVisit).length,
    gynaeInitials: current.filter((row) => row.month === month && isGynaeInitial(row.type)).length,
  }))

  const mix = SERVICE_LINES.map((service) => {
    const matched = current.filter((row) => row.service === service)
    return { service, visits: matched.length, revenue: sumRevenue(matched) }
  }).filter((item) => item.visits > 0 || item.revenue !== 0)
  const visitTotal = current.length || 1
  const revenueTotal = revenue.current || 1
  const mixShares = mix.map((item) => ({
    service: item.service,
    visitShare: (item.visits / visitTotal) * 100,
    revenueShare: revenue.current ? (item.revenue / revenueTotal) * 100 : 0,
  }))
  const top = [...mixShares].sort((a, b) => b.revenueShare - a.revenueShare)[0]
  const maternityPatients = patientsOf(current.filter((row) => row.service === "Maternity packages")).size
  const mixCaption = top
    ? `${top.service} brings in ${formatPct(top.revenueShare)} of revenue from ${formatPct(top.visitShare)} of visits. Only ${formatCount(maternityPatients)} patients took a maternity package.`
    : "No visits in this date range."

  const wrong: string[] = []
  const right: string[] = []

  if (gynaeInitials.pct != null && gynaeInitials.pct < -10) {
    wrong.push(`Fewer new patients: gynae initial consultations fell ${absPct(gynaeInitials.pct)} (${formatCount(gynaeInitials.previous ?? 0)} → ${formatCount(gynaeInitials.current)}).`)
  }
  if (serviceChange?.length) {
    const worst = serviceChange[0]
    if (worst.change < 0) {
      const share = revenue.current ? (sumRevenue(current.filter((row) => row.service === worst.service)) / revenue.current) * 100 : 0
      wrong.push(`${worst.service}, ${formatPct(share)} of revenue, lost ${formatExactMoney(Math.abs(worst.change))}.`)
    }
  }
  const insuredChange = metric(insuredNow, enough ? insuredThen : null, enough).pct
  const selfChange = metric(selfNow, enough ? selfThen : null, enough).pct
  if (insuredChange != null && selfChange != null && selfChange - insuredChange > 5) {
    if (insuredChange < 0) wrong.push(`Insured revenue down ${absPct(insuredChange)} vs ${formatSignedPct(selfChange)} for self-pay.`)
    else wrong.push(`Insured revenue changed ${formatSignedPct(insuredChange)}, ${formatPct(selfChange - insuredChange)} points worse than self-pay (${formatSignedPct(selfChange)}).`)
  }
  const single = visitCounts(current).filter((count) => count === 1).length
  if (patientCount && (single / patientCount) * 100 > 50) {
    const returnedText = Number.isNaN(returnedShare.current) ? "a comparison return rate is not available" : `${formatPct(returnedShare.current)} of the comparison period's patients came back`
    wrong.push(`${formatPct((single / patientCount) * 100)} of patients visited only once; ${returnedText}.`)
  }
  const journey = journeyStats(rows, range)
  if (journey.cohort > 0 && (journey.nipt / journey.cohort) * 100 < 25) {
    const packageValue = journey.packagePatients ? journey.packageRevenue / journey.packagePatients : null
    const packageText = packageValue == null ? "none went on to a maternity package" : `${formatPct((journey.packages / journey.cohort) * 100)} to a maternity package worth ${formatExactMoney(packageValue)} each`
    wrong.push(`Only ${formatPct((journey.nipt / journey.cohort) * 100)} of early-pregnancy patients go on to NIPT and ${packageText}.`)
  }
  if (leadShare.current > 50) {
    wrong.push(leadShare.previous == null ? `One consultant earns ${formatPct(leadShare.current)} of revenue.` : `One consultant earns ${formatPct(leadShare.current)} of revenue (was ${formatPct(leadShare.previous)}).`)
  }
  if (enough) {
    const clinicians = new Set([...current.map((row) => row.clinician), ...prior.map((row) => row.clinician)])
    const lost = [...clinicians]
      .map((clinician) => ({
        clinician,
        previous: sumRevenue(prior.filter((row) => row.clinician === clinician)),
        seen: current.some((row) => row.clinician === clinician),
      }))
      .filter((item) => item.previous > 0 && !item.seen)
      .sort((a, b) => b.previous - a.previous)
    for (const item of lost) wrong.push(`${item.clinician} no longer seeing patients: ${formatExactMoney(item.previous)} lost.`)
  }

  if (perAppointment.pct != null && perAppointment.pct > 0) {
    right.push(`Revenue per appointment rose ${absPct(perAppointment.pct)} to ${formatTileMoney(perAppointment.current)}.`)
  }
  if (serviceChange) {
    const growing = [...serviceChange].filter((item) => item.change > 0).sort((a, b) => b.change - a.change).slice(0, 2)
    for (const item of growing) {
      const previous = sumRevenue(prior.filter((row) => row.service === item.service))
      const pct = previous ? (item.change / previous) * 100 : null
      right.push(pct == null ? `${item.service} revenue rose to ${formatExactMoney(item.change)}.` : `${item.service} revenue rose ${formatExactMoney(item.change)} (${formatSignedPct(pct)}).`)
    }
  }
  const scanType = "Combined Gynaecology Consultation and Ultrasound (deposit)"
  const scanPaid = median(current.filter((row) => row.type === scanType && row.payer === "Self-pay" && row.basis === "Patient invoice").map((row) => row.revenue))
  const scanList = listPrice(scanType, prices)
  if (scanPaid != null && scanList != null && scanPaid > scanList) {
    right.push(`Gynae consult + scan is billed at ${formatExactMoney(scanPaid)} against a list price of ${formatExactMoney(scanList)} (${formatPct(((scanPaid - scanList) / scanList) * 100)} above list).`)
  }
  if (selfChange != null && selfChange > -5) {
    right.push(`Self-pay revenue ${roseFell(selfChange) === "was unchanged" ? "was unchanged" : `${roseFell(selfChange)} ${absPct(selfChange)}`}.`)
  }
  const remoteNow = current.filter((row) => row.site === "Remote").length
  const remoteThen = prior.filter((row) => row.site === "Remote").length
  if (enough && remoteNow > remoteThen) {
    const remotePct = remoteThen ? ((remoteNow - remoteThen) / remoteThen) * 100 : null
    right.push(remotePct == null ? `Remote visits rose to ${formatCount(remoteNow)}.` : `Remote visits rose ${absPct(remotePct)} to ${formatCount(remoteNow)}.`)
  }

  const richest = [...firstServiceRows(rows, range)].sort((a, b) => b.averageValue - a.averageValue)[0]
  if (richest) right.push(`${richest.service} has the highest value per patient, at ${formatExactMoney(richest.averageValue)} across ${formatCount(richest.patients)} patients.`)

  return {
    headline: headline(revenue, perAppointment, appointments, firstTimePatients, range),
    rangeLabel: formatRange(range),
    comparisonLabel: formatRange(period.previous),
    enough,
    cohortNote: period.cohortNote,
    kpis: { revenue, appointments, patients, revenuePerAppointment: perAppointment, revenuePerPatient: perPatient, gynaeInitials, firstTimePatients, returnedShare, insuredShare, leadShare },
    monthly,
    boundary: enough ? range.start.slice(0, 7) : null,
    serviceChange,
    demand,
    mix: mixShares,
    mixCaption,
    wrong,
    right,
  }
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-GB")
}

function visitCounts(rows: Visit[]): number[] {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.patientId, (counts.get(row.patientId) ?? 0) + 1)
  return [...counts.values()]
}

type Journey = { cohort: number; returned: number; nipt: number; scan: number; packages: number; packagePatients: number; packageRevenue: number; niptOnly: number; niptOnlyRevenue: number; single: number; singleRevenue: number }

function journeyStats(rows: Visit[], range: Range): Journey {
  const byPatient = indexPatients(rows)
  const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range) && isJourneyStart(row.type))
  const stats: Journey = { cohort: starters.length, returned: 0, nipt: 0, scan: 0, packages: 0, packagePatients: 0, packageRevenue: 0, niptOnly: 0, niptOnlyRevenue: 0, single: 0, singleRevenue: 0 }
  for (const start of starters) {
    const visits = byPatient.get(start.patientId) ?? []
    const revenue = visits.reduce((total, visit) => total + visit.revenue, 0)
    const cameBack = visits.length > 1
    const nipt = visits.some((visit) => visit.service === "NIPT screening")
    const scan = visits.some((visit) => /anomaly|growth/i.test(visit.type))
    const maternity = visits.some((visit) => visit.service === "Maternity packages")
    if (cameBack) stats.returned += 1
    if (nipt) stats.nipt += 1
    if (scan) stats.scan += 1
    if (maternity) {
      stats.packages += 1
      stats.packagePatients += 1
      stats.packageRevenue += revenue
    } else if (nipt) {
      stats.niptOnly += 1
      stats.niptOnlyRevenue += revenue
    }
    if (visits.length === 1) {
      stats.single += 1
      stats.singleRevenue += revenue
    }
  }
  return stats
}

function daySpan(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000)
}

function firstServiceRows(rows: Visit[], range: Range): FirstServiceRow[] {
  const byPatient = indexPatients(rows)
  const maxDate = rows.reduce((max, row) => (row.date > max ? row.date : max), rows[0]?.date ?? range.end)
  const activeFrom = addMonths(maxDate, -6)
  const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range))
  const groups = new Map<ServiceLine, Visit[]>()
  for (const row of starters) {
    const list = groups.get(row.service) ?? []
    list.push(row)
    groups.set(row.service, list)
  }
  const result: FirstServiceRow[] = []
  for (const [service, people] of groups) {
    if (people.length < 30) continue
    let cameBack = 0
    let within90 = 0
    let visits = 0
    let multi = 0
    let revenue = 0
    let active = 0
    const revenues: number[] = []
    const tenures: number[] = []
    for (const person of people) {
      const history = byPatient.get(person.patientId) ?? []
      const total = history.reduce((sum, visit) => sum + visit.revenue, 0)
      visits += history.length
      revenue += total
      revenues.push(total)
      if (history.length > 1) {
        cameBack += 1
        tenures.push(daySpan(history[0].date, history[history.length - 1].date))
      }
      const limit = addDays(person.date, 90)
      if (history.some((visit) => visit.order !== person.order && visit.date <= limit)) within90 += 1
      if (new Set(history.map((visit) => visit.service)).size > 1) multi += 1
      if (history.some((visit) => visit.date >= activeFrom)) active += 1
    }
    result.push({
      service,
      patients: people.length,
      cameBack: (cameBack / people.length) * 100,
      backWithin90: (within90 / people.length) * 100,
      visitsPerPatient: visits / people.length,
      multiService: (multi / people.length) * 100,
      averageValue: revenue / people.length,
      medianRevenue: median(revenues),
      medianTenure: median(tenures),
      activeShare: (active / people.length) * 100,
      previousAverage: null,
      averageChange: null,
    })
  }
  return result.sort((a, b) => b.averageValue - a.averageValue)
}

export function services(rows: Visit[], prices: Map<string, number>, range: Range): Services {
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  const revenueTotal = sumRevenue(current)
  const rowsByService: ServiceRow[] = SERVICE_LINES.map((service) => {
    const now = current.filter((row) => row.service === service)
    const then = prior.filter((row) => row.service === service)
    const revenue = sumRevenue(now)
    const previousRevenue = enough ? sumRevenue(then) : null
    return {
      service,
      revenue,
      revenueChange: previousRevenue == null ? null : previousRevenue === 0 ? (revenue === 0 ? 0 : null) : ((revenue - previousRevenue) / previousRevenue) * 100,
      visits: now.length,
      comparisonVisits: enough ? then.length : null,
      visitsChange: !enough ? null : then.length === 0 ? (now.length === 0 ? 0 : null) : ((now.length - then.length) / then.length) * 100,
      average: now.length ? revenue / now.length : null,
      revenueShare: revenueTotal ? (revenue / revenueTotal) * 100 : 0,
      visitShare: current.length ? (now.length / current.length) * 100 : 0,
      patients: patientsOf(now).size,
      comparisonPatients: enough ? patientsOf(then).size : null,
      comparisonRevenue: previousRevenue,
    }
  }).filter((row) => row.visits > 0 || (row.comparisonRevenue ?? 0) > 0 || row.revenue !== 0)

  const entries: EntryRow[] = ENTRY_GROUPS.map((group) => {
    const now = current.filter((row) => group.match(row.type)).length
    const then = enough ? prior.filter((row) => group.match(row.type)).length : null
    return { label: group.label, current: now, previous: then, pct: then == null ? null : then === 0 ? (now === 0 ? 0 : null) : ((now - then) / then) * 100 }
  }).sort((a, b) => (a.pct ?? 999) - (b.pct ?? 999) || a.label.localeCompare(b.label))

  const types = typeRows(current, prior, enough, prices)
  return { enough, rows: rowsByService, entries, types, callout: niptCallout(current, prior, enough) }
}

function typeRows(current: Visit[], prior: Visit[], enough: boolean, _prices: Map<string, number>): TypeRow[] {
  const names = new Set([...current.map((row) => row.treatment), ...prior.map((row) => row.treatment)])
  const result: TypeRow[] = []
  for (const type of names) {
    const now = current.filter((row) => row.treatment === type)
    const then = prior.filter((row) => row.treatment === type)
    const totalVisits = now.length + (enough ? then.length : 0)
    if (totalVisits < 30) continue
    const selfPay = now.filter((row) => row.payer === "Self-pay")
    const insured = now.filter((row) => row.payer === "Insured")
    const average = (list: Visit[]) => (list.length ? sumRevenue(list) / list.length : null)
    const bill = billParts(now)
    result.push({
      type,
      service: now[0]?.service ?? then[0]?.service ?? "Gynaecology",
      previousVisits: enough ? then.length : null,
      currentVisits: now.length,
      visitsChange: !enough ? null : then.length === 0 ? (now.length === 0 ? 0 : null) : ((now.length - then.length) / then.length) * 100,
      previousRevenue: enough ? sumRevenue(then) : null,
      revenue: sumRevenue(now),
      selfPayVisits: selfPay.length,
      insuredVisits: insured.length,
      selfPayAvg: average(selfPay),
      insuredAvg: average(insured),
      billVisits: bill.visits,
      billRevenue: bill.revenue,
      billSelfPay: bill.selfPay,
      billInsured: bill.insured,
      fee: now.find((row) => row.fee != null)?.fee ?? then.find((row) => row.fee != null)?.fee ?? null,
    })
  }
  return result.sort((a, b) => b.revenue - a.revenue)
}

function niptCallout(current: Visit[], prior: Visit[], enough: boolean): string | null {
  if (!enough) return null
  const match = (rows: Visit[], test: (type: string) => boolean) => rows.filter((row) => test(row.type)).length
  const panel = (type: string) => type.toLowerCase().includes("panorama test with full microdeletion panel")
  const now = match(current, panel)
  const then = match(prior, panel)
  if (!then || ((now - then) / then) * 100 > -20) return null
  const niptNow = current.filter((row) => row.service === "NIPT screening").length
  const niptThen = prior.filter((row) => row.service === "NIPT screening").length
  const earlyNow = current.filter((row) => ENTRY_GROUPS.find((group) => group.id === "early")!.match(row.type)).length
  const earlyThen = prior.filter((row) => ENTRY_GROUPS.find((group) => group.id === "early")!.match(row.type)).length
  const niptPct = niptThen ? ((niptNow - niptThen) / niptThen) * 100 : null
  const earlyPct = earlyThen ? ((earlyNow - earlyThen) / earlyThen) * 100 : null
  const panelPct = ((now - then) / then) * 100
  const describe = (label: string, pct: number | null) => (pct == null ? `${label} had no comparison base` : `${label} ${roseFell(pct) === "was unchanged" ? "were unchanged" : `${roseFell(pct)} ${absPct(pct)}`}`)
  return `NIPT: Panorama test with Full Microdeletion Panel visits fell ${absPct(panelPct)} (${formatCount(then)} → ${formatCount(now)}). ${describe("All NIPT tests", niptPct)}, and ${describe("early pregnancy scans", earlyPct)}.`
}

export function patients(rows: Visit[], range: Range): Patients {
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  const nowSpend = spendMap(current)
  const thenSpend = spendMap(prior)
  const nowTiers = tierCounts(nowSpend)
  const thenTiers = tierCounts(thenSpend)
  const patientTotal = nowSpend.size || 1
  const revenueTotal = sumRevenue(current)
  const tiers: TierRow[] = SPEND_TIERS.map((tier, index) => ({
    label: tier.label,
    patients: nowTiers[index].patients,
    previousPatients: enough ? thenTiers[index].patients : null,
    revenue: nowTiers[index].revenue,
    previousRevenue: enough ? thenTiers[index].revenue : null,
    patientShare: nowSpend.size ? (nowTiers[index].patients / patientTotal) * 100 : 0,
    revenueShare: revenueTotal ? (nowTiers[index].revenue / revenueTotal) * 100 : 0,
  }))
  const top = tiers[tiers.length - 1]
  const middle = tiers.slice(2, 5).reduce((total, tier) => total + tier.revenueShare, 0)
  const before = enough ? `${formatCount(top.previousPatients ?? 0)} before` : "comparison not available"
  const tierCaption = `Only ${formatCount(top.patients)} patients spent £8k+ (${before}), ${formatPct(top.revenueShare)} of revenue; the £500–£8k middle earns ${formatPct(middle)}.`

  const counts = visitCounts(current)
  const revenueByPatient = nowSpend
  const buckets = ["1", "2", "3", "4", "5", "6+"].map((label) => {
    const matchedIds = [...countMap(current).entries()].filter(([, count]) => (label === "6+" ? count >= 6 : count === Number(label)))
    const patientsInBucket = matchedIds.length
    const revenue = matchedIds.reduce((total, [id]) => total + (revenueByPatient.get(id) ?? 0), 0)
    return {
      label,
      patientShare: counts.length ? (patientsInBucket / counts.length) * 100 : 0,
      revenueShare: revenueTotal ? (revenue / revenueTotal) * 100 : 0,
    }
  })

  const journey = journeyStats(rows, range)
  const share = (count: number) => (journey.cohort ? (count / journey.cohort) * 100 : 0)
  const funnel = [
    { label: "Starting cohort", count: journey.cohort, share: journey.cohort ? 100 : 0 },
    { label: "Came back for any further visit", count: journey.returned, share: share(journey.returned) },
    { label: "Had any NIPT visit", count: journey.nipt, share: share(journey.nipt) },
    { label: "Had an anomaly or growth scan", count: journey.scan, share: share(journey.scan) },
    { label: "Had a maternity package visit", count: journey.packages, share: share(journey.packages) },
  ]
  const priorJourney = enough ? journeyStats(rows, period.previous) : null
  const valuePair = (value: number | null, previous: number | null) => ({
    value,
    previous,
    pct: value == null || previous == null || previous === 0 ? null : ((value - previous) / previous) * 100,
  })
  const funnelValues = [
    { label: "Took a maternity package", patients: journey.packagePatients, ...valuePair(journey.packagePatients ? journey.packageRevenue / journey.packagePatients : null, priorJourney?.packagePatients ? priorJourney.packageRevenue / priorJourney.packagePatients : null) },
    { label: "Took NIPT but no package", patients: journey.niptOnly, ...valuePair(journey.niptOnly ? journey.niptOnlyRevenue / journey.niptOnly : null, priorJourney?.niptOnly ? priorJourney.niptOnlyRevenue / priorJourney.niptOnly : null) },
    { label: "Single visit only", patients: journey.single, ...valuePair(journey.single ? journey.singleRevenue / journey.single : null, priorJourney?.single ? priorJourney.singleRevenue / priorJourney.single : null) },
  ]
  const currentFirst = firstServiceRows(rows, range)
  const priorFirst = enough ? firstServiceRows(rows, period.previous) : []
  const priorValue = new Map(priorFirst.map((row) => [row.service, row.averageValue]))
  const firstServices = currentFirst.map((row) => {
    const previousAverage = priorValue.get(row.service) ?? null
    return {
      ...row,
      previousAverage,
      averageChange: previousAverage == null || previousAverage === 0 ? null : ((row.averageValue - previousAverage) / previousAverage) * 100,
    }
  })
  const currentLapsed = lapsedRows(rows, range)
  const priorLapsed = new Map((enough ? lapsedRows(rows, period.previous) : []).map((row) => [row.service, row.patients]))
  const lapsed = currentLapsed.map((row) => {
    const previousPatients = enough ? priorLapsed.get(row.service) ?? 0 : null
    return {
      ...row,
      previousPatients,
      patientChange: previousPatients == null || previousPatients === 0 ? null : ((row.patients - previousPatients) / previousPatients) * 100,
    }
  })

  return {
    enough,
    cohortNote: period.cohortNote,
    tiers,
    tierCaption,
    firstServices,
    visitBuckets: buckets,
    funnel,
    funnelCohort: journey.cohort,
    funnelValues,
    lapsed,
  }
}

function countMap(rows: Visit[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.patientId, (counts.get(row.patientId) ?? 0) + 1)
  return counts
}

function lapsedRows(rows: Visit[], range: Range): { service: string; patients: number; averageValue: number }[] {
  const byPatient = indexPatients(rows)
  const cutoff = addMonths(range.end, -6)
  const groups = new Map<string, { patients: number; revenue: number }>()
  for (const [id, visits] of byPatient) {
    if (visits.length < 2) continue
    const first = visits.find((visit) => visit.isFirstVisit) ?? visits[0]
    const last = visits[visits.length - 1]
    if (!inRange(first.firstVisitDate, range) || !(last.date < cutoff)) continue
    const group = groups.get(first.service) ?? { patients: 0, revenue: 0 }
    group.patients += 1
    group.revenue += visits.reduce((total, visit) => total + visit.revenue, 0)
    groups.set(first.service, group)
  }
  return [...groups.entries()]
    .map(([service, group]) => ({ service, patients: group.patients, averageValue: group.revenue / group.patients }))
    .sort((a, b) => b.patients - a.patients)
}

export function operations(rows: Visit[], range: Range): Operations {
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  const clinicianNames = new Set(current.map((row) => row.clinician))
  const clinicians = [...clinicianNames]
    .map((clinician) => ({
      clinician,
      current: sumRevenue(current.filter((row) => row.clinician === clinician)),
      previous: enough ? sumRevenue(prior.filter((row) => row.clinician === clinician)) : null,
    }))
    .sort((a, b) => b.current - a.current || a.clinician.localeCompare(b.clinician))
    .slice(0, 12)
  const totalRevenue = sumRevenue(current)
  const leadRevenue = sumRevenue(current.filter((row) => row.clinician === LEAD_CONSULTANT))
  const leadPrevious = enough ? sumRevenue(prior.filter((row) => row.clinician === LEAD_CONSULTANT)) : null
  const leadNowShare = totalRevenue ? (leadRevenue / totalRevenue) * 100 : 0
  const leadThenShare = enough && sumRevenue(prior) ? ((leadPrevious ?? 0) / sumRevenue(prior)) * 100 : null
  const leadCaption = leadThenShare == null
    ? `${LEAD_CONSULTANT} earns ${formatPct(leadNowShare)} of revenue in this period.`
    : `${LEAD_CONSULTANT} earns ${formatPct(leadNowShare)} of revenue in this period (was ${formatPct(leadThenShare)}).`

  const siteNames = [...new Set([...current.map((row) => row.site), ...prior.map((row) => row.site)])]
  const sites = siteNames.map((site) => {
    const now = current.filter((row) => row.site === site)
    const then = prior.filter((row) => row.site === site)
    const revenue = sumRevenue(now)
    const previous = enough ? sumRevenue(then) : null
    return {
      site,
      revenue,
      previous,
      change: previous == null ? null : previous === 0 ? (revenue === 0 ? 0 : null) : ((revenue - previous) / previous) * 100,
      visits: now.length,
      average: now.length ? revenue / now.length : null,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  const payerNames = [...new Set([...current.map((row) => row.payer), ...prior.map((row) => row.payer)])]
  const payers = payerNames.map((payer) => {
    const revenue = sumRevenue(current.filter((row) => row.payer === payer))
    const previous = enough ? sumRevenue(prior.filter((row) => row.payer === payer)) : null
    return { payer, current: revenue, previous, change: previous == null ? null : previous === 0 ? (revenue === 0 ? 0 : null) : ((revenue - previous) / previous) * 100 }
  }).sort((a, b) => b.current - a.current)

  const openDays = new Map<string, number>()
  for (const row of current) openDays.set(row.date, (openDays.get(row.date) ?? 0) + 1)
  const weekdayTotals = Array.from({ length: 7 }, () => ({ visits: 0, days: 0 }))
  for (const [date, visits] of openDays) {
    const index = weekdayIndex(date)
    weekdayTotals[index].visits += visits
    weekdayTotals[index].days += 1
  }
  const order = [1, 2, 3, 4, 5, 6, 0]
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const weekdays = order.map((index) => ({ weekday: names[index], average: weekdayTotals[index].days ? weekdayTotals[index].visits / weekdayTotals[index].days : 0 }))

  const medians = invoicedMedians(rows)
  const cutoff = addDays(period.maxDate, -30)
  const missing = current.filter((row) => row.basis === "No invoice found" && row.date < cutoff && row.payer !== "No charge" && !["Maternity packages", "Surgery & deliveries", "Dietetics"].includes(row.service) && !row.type.trim().toLowerCase().startsWith("package"))
  const grouped = new Map<string, { visits: number; selfPay: number; insured: number; estimated: number }>()
  for (const row of missing) {
    const group = grouped.get(row.service) ?? { visits: 0, selfPay: 0, insured: 0, estimated: 0 }
    group.visits += 1
    if (row.payer === "Self-pay") group.selfPay += 1
    if (row.payer === "Insured") group.insured += 1
    group.estimated += medians.get(row.type) ?? 0
    grouped.set(row.service, group)
  }
  const uninvoiced = [...grouped.entries()].map(([service, group]) => ({ service, ...group })).sort((a, b) => b.estimated - a.estimated)
  const uninvoicedTotal = uninvoiced.reduce(
    (total, row) => ({ visits: total.visits + row.visits, selfPay: total.selfPay + row.selfPay, insured: total.insured + row.insured, estimated: total.estimated + row.estimated }),
    { visits: 0, selfPay: 0, insured: 0, estimated: 0 },
  )

  const levers = buildLevers(rows, period)
  const days = Math.max(1, daysInclusive(range.start, range.end))
  const periodUpside = levers.reduce((total, lever) => total + lever.value, 0)
  const upside = periodUpside * (365 / days)
  const revenueChange = enough ? sumRevenue(current) - sumRevenue(prior) : null
  return {
    enough,
    clinicians,
    leadCaption,
    sites,
    payers,
    weekdays,
    uninvoiced,
    uninvoicedTotal,
    levers,
    upside,
    upsideLogic: `Sum of the levers above, × 365 / ${formatCount(days)} days in the selected period.`,
    revenueChange,
  }
}

function invoicedMedians(rows: Visit[]): Map<string, number> {
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    if (row.basis === "No invoice found") continue
    const list = groups.get(row.type) ?? []
    list.push(row.revenue)
    groups.set(row.type, list)
  }
  const medians = new Map<string, number>()
  for (const [type, values] of groups) {
    const value = median(values)
    if (value != null) medians.set(type, value)
  }
  return medians
}

function buildLevers(rows: Visit[], period: Period): Lever[] {
  const levers: Lever[] = []
  const { current, prior, enough, range } = period
  const gynaeNow = current.filter((row) => isGynaeInitial(row.type)).length
  const gynaeThen = prior.filter((row) => isGynaeInitial(row.type)).length
  const gynaeFirst = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range) && row.service === "Gynaecology")
  const byPatient = indexPatients(rows)
  const gynaeValue = averagePatientRevenue(gynaeFirst.map((row) => row.patientId), byPatient)
  if (enough && gynaeThen > gynaeNow && gynaeValue != null) {
    const lost = gynaeThen - gynaeNow
    levers.push({
      title: "Win back half the lost gynae initials",
      value: (lost / 2) * gynaeValue,
      logic: `(${formatCount(gynaeThen)} − ${formatCount(gynaeNow)}) ÷ 2 × ${formatExactMoney(gynaeValue)} average value of a gynaecology-first patient.`,
    })
  }

  const lapsed = lapsedRows(rows, range).reduce((total, row) => total + row.patients, 0)
  const perAppointment = current.length ? sumRevenue(current) / current.length : 0
  if (lapsed > 0 && perAppointment > 0) {
    levers.push({
      title: "Bring back 10% of lapsed repeat patients once",
      value: lapsed * 0.1 * perAppointment,
      logic: `${formatCount(lapsed)} lapsed patients × 10% × ${formatExactMoney(perAppointment)} revenue per appointment.`,
    })
  }

  const journey = journeyStats(rows, range)
  const niptVisits = current.filter((row) => row.service === "NIPT screening")
  const niptAverage = niptVisits.length ? sumRevenue(niptVisits) / niptVisits.length : null
  if (journey.cohort > 0 && niptAverage != null) {
    levers.push({
      title: "Lift NIPT take-up by 10 points",
      value: journey.cohort * 0.1 * niptAverage,
      logic: `${formatCount(journey.cohort)} early-pregnancy patients × 10% × ${formatExactMoney(niptAverage)} average NIPT visit revenue.`,
    })
  }

  const maternityRevenue = new Map<string, number>()
  for (const row of current) {
    if (row.service !== "Maternity packages") continue
    maternityRevenue.set(row.patientId, (maternityRevenue.get(row.patientId) ?? 0) + row.revenue)
  }
  const maternityAverage = maternityRevenue.size ? [...maternityRevenue.values()].reduce((total, value) => total + value, 0) / maternityRevenue.size : null
  if (journey.cohort > 0 && maternityAverage != null) {
    levers.push({
      title: "Convert 5% more early-pregnancy patients to a maternity package",
      value: journey.cohort * 0.05 * maternityAverage,
      logic: `${formatCount(journey.cohort)} early-pregnancy patients × 5% × ${formatExactMoney(maternityAverage)} average maternity revenue per package patient.`,
    })
  }

  if (enough) {
    const now = sumRevenue(current.filter((row) => row.service === "Physiotherapy"))
    const then = sumRevenue(prior.filter((row) => row.service === "Physiotherapy"))
    if (then > now) {
      levers.push({
        title: "Recover half of the physiotherapy decline",
        value: (then - now) / 2,
        logic: `Half of the ${formatExactMoney(then - now)} fall in physiotherapy revenue.`,
      })
    }
  }
  return levers
}

function averagePatientRevenue(ids: string[], byPatient: Map<string, Visit[]>): number | null {
  if (!ids.length) return null
  const total = ids.reduce((sum, id) => sum + (byPatient.get(id) ?? []).reduce((inner, visit) => inner + visit.revenue, 0), 0)
  return total / ids.length
}

export type TreatmentSlice = {
  treatment: string
  revenue: number
  visits: number
  revenueShare: number
  visitShare: number
}

export type ConsultantMix = {
  clinician: string
  revenue: number
  visits: number
  treatments: TreatmentSlice[]
}

export function consultantTreatments(rows: Visit[], range: Range): ConsultantMix[] {
  const { current } = periodOf(rows, range)
  const byClinician = new Map<string, Map<string, { revenue: number; visits: number }>>()
  for (const row of current) {
    const types = byClinician.get(row.clinician) ?? new Map<string, { revenue: number; visits: number }>()
    const name = displayType(row.type)
    const item = types.get(name) ?? { revenue: 0, visits: 0 }
    item.revenue += row.revenue
    item.visits += 1
    types.set(name, item)
    byClinician.set(row.clinician, types)
  }
  return [...byClinician.entries()]
    .map(([clinician, types]) => {
      let revenue = 0
      let visits = 0
      for (const item of types.values()) {
        revenue += item.revenue
        visits += item.visits
      }
      const treatments = [...types.entries()]
        .map(([treatment, item]) => ({
          treatment,
          revenue: item.revenue,
          visits: item.visits,
          revenueShare: revenue ? (item.revenue / revenue) * 100 : 0,
          visitShare: visits ? (item.visits / visits) * 100 : 0,
        }))
        .sort((a, b) => b.revenue - a.revenue || b.visits - a.visits || a.treatment.localeCompare(b.treatment))
      return { clinician, revenue, visits, treatments }
    })
    .sort((a, b) => b.revenue - a.revenue || a.clinician.localeCompare(b.clinician))
}

export const PATIENT_HEADERS = ["Rank", "Patient ID", "Revenue (period)", "vs comparison", "Lifetime revenue", "Visits (period)", "First treatment", "Main treatment", "Services used", "Payer", "Main clinician", "First visit", "Last visit", "Status"] as const

export const ESTIMATE_NOTE = "Shared insurer invoice split equally across patients seen that day."

export type PatientPayer = "Self-pay" | "Insured" | "Mixed"
export type PatientService = "Gynaecology" | "Pregnancy" | "Paediatrics" | "Physiotherapy" | "GP & packages" | "Other"
export type PatientStatus = "Active" | "Lapsed"
export type PatientSortKey = "rank" | "id" | "revenue" | "comparison" | "lifetime" | "visits" | "firstTreatment" | "mainTreatment" | "services" | "payer" | "clinician" | "firstVisit" | "lastVisit" | "status"

export type TopPatient = {
  rank: number
  id: string
  rawId: string
  revenue: number
  comparisonRevenue: number
  comparisonVisits: number
  lifetime: number
  visits: number
  firstTreatment: string
  mainTreatment: string
  services: number
  payer: PatientPayer
  clinician: string
  firstVisit: string
  lastVisit: string
  status: PatientStatus
  firstService: PatientService
}

export type PatientFilters = {
  query: string
  payer: "All" | PatientPayer
  service: "All" | PatientService
  status: "All" | PatientStatus
}

export type PatientVisitLine = {
  date: string
  treatment: string
  bookedAs: string
  clinician: string
  site: string
  payer: string
  revenue: number
  basis: string
  running: number
  daysSince: number | null
  inPeriod: boolean
}

export type PatientDetail = {
  id: string
  payer: PatientPayer
  status: PatientStatus
  firstService: PatientService
  lifetime: number
  visits: number
  days: number
  services: number
  chips: { label: string; count: number }[]
  timeline: PatientVisitLine[]
  treatments: { treatment: string; visits: number; revenue: number; share: number }[]
}

/** Five-digit pseudonym. Non-numeric IDs are left as stored. */
export function padPatientId(id: string): string {
  return /^\d+$/.test(id) ? id.padStart(5, "0") : id
}

export function serviceGroup(service: ServiceLine): PatientService {
  if (service === "Gynaecology") return "Gynaecology"
  if (service === "Pregnancy scans & obstetrics") return "Pregnancy"
  if (service === "Paediatrics") return "Paediatrics"
  if (service === "Physiotherapy") return "Physiotherapy"
  if (service === "GP & health packages") return "GP & packages"
  return "Other"
}

function dominantPayer(visits: Visit[]): PatientPayer {
  const counts = new Map<string, number>()
  for (const visit of visits) counts.set(visit.payer, (counts.get(visit.payer) ?? 0) + 1)
  let top = ""
  let topCount = 0
  for (const [payer, count] of counts) {
    if (count > topCount) {
      top = payer
      topCount = count
    }
  }
  if ((top === "Self-pay" || top === "Insured") && visits.length && topCount / visits.length > 0.7) return top
  return "Mixed"
}

function dominantLabel(visits: Visit[], labelOf: (visit: Visit) => string, byVisits = false): string {
  const totals = new Map<string, { revenue: number; visits: number }>()
  for (const visit of visits) {
    const label = labelOf(visit)
    const current = totals.get(label) ?? { revenue: 0, visits: 0 }
    current.revenue += visit.revenue
    current.visits += 1
    totals.set(label, current)
  }
  return [...totals.entries()].sort((a, b) => {
    if (byVisits) return b[1].visits - a[1].visits || b[1].revenue - a[1].revenue || a[0].localeCompare(b[0])
    return b[1].revenue - a[1].revenue || b[1].visits - a[1].visits || a[0].localeCompare(b[0])
  })[0]?.[0] ?? ""
}

/** Every patient seen in the range, ranked by revenue in that range. */
export function topPatients(rows: Visit[], range: Range, prior: Range = previousRange(range)): TopPatient[] {
  const history = indexPatients(rows)
  const maxDate = rows.reduce((max, row) => (row.date > max ? row.date : max), rows[0]?.date ?? range.end)
  const activeFrom = addMonths(maxDate, -6)
  const people: TopPatient[] = []
  for (const [rawId, visits] of history) {
    const current = visits.filter((visit) => inRange(visit.date, range))
    if (!current.length) continue
    const previous = visits.filter((visit) => inRange(visit.date, prior))
    const first = visits[0]
    const last = visits[visits.length - 1]
    people.push({
      rank: 0,
      id: padPatientId(rawId),
      rawId,
      revenue: sumRevenue(current),
      comparisonRevenue: sumRevenue(previous),
      comparisonVisits: previous.length,
      lifetime: sumRevenue(visits),
      visits: current.length,
      firstTreatment: journeyLabel(first),
      mainTreatment: dominantLabel(current, journeyLabel),
      services: new Set(visits.map((visit) => visit.service)).size,
      payer: dominantPayer(current),
      clinician: dominantLabel(current, (visit) => visit.clinician, true),
      firstVisit: first.date,
      lastVisit: last.date,
      status: last.date >= activeFrom ? "Active" : "Lapsed",
      firstService: serviceGroup(first.service),
    })
  }
  people.sort((a, b) => b.revenue - a.revenue || a.id.localeCompare(b.id))
  people.forEach((row, index) => { row.rank = index + 1 })
  return people
}

export function comparisonText(row: Pick<TopPatient, "revenue" | "comparisonRevenue" | "comparisonVisits">): string {
  if (row.comparisonVisits === 0) return "new"
  const was = `was ${formatExactMoney(row.comparisonRevenue)}`
  if (row.revenue > row.comparisonRevenue) return `${was} ▲`
  if (row.revenue < row.comparisonRevenue) return `${was} ▼`
  return was
}

export function patientCells(row: TopPatient): string[] {
  return [
    String(row.rank),
    row.id,
    formatExactMoney(row.revenue),
    comparisonText(row),
    formatExactMoney(row.lifetime),
    formatCount(row.visits),
    row.firstTreatment,
    row.mainTreatment,
    formatCount(row.services),
    row.payer,
    row.clinician,
    formatDay(row.firstVisit),
    formatDay(row.lastVisit),
    row.status,
  ]
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** CSV of the rows in the order given, using the same text as the table. */
export function patientCsv(rows: TopPatient[]): string {
  const body = rows.map((row) => patientCells(row).map(csvCell).join(","))
  return [PATIENT_HEADERS.join(","), ...body].join("\n")
}

export function filterTopPatients(rows: TopPatient[], filters: PatientFilters): TopPatient[] {
  const needle = filters.query.trim().toLowerCase()
  return rows.filter((row) => {
    if (filters.payer !== "All" && row.payer !== filters.payer) return false
    if (filters.service !== "All" && row.firstService !== filters.service) return false
    if (filters.status !== "All" && row.status !== filters.status) return false
    if (!needle) return true
    return row.id.toLowerCase().includes(needle) || row.rawId.toLowerCase().includes(needle)
  })
}

/** Highest revenue first, then at most `limit` patients. "all" keeps the filtered list. */
export function limitTopPatients(rows: TopPatient[], limit: number | "all"): TopPatient[] {
  const ranked = [...rows].sort((a, b) => a.rank - b.rank)
  return limit === "all" ? ranked : ranked.slice(0, limit)
}

export function patientSortValue(row: TopPatient, key: PatientSortKey): number | string {
  if (key === "rank") return row.rank
  if (key === "id") return Number(row.rawId) || row.id
  if (key === "revenue") return row.revenue
  if (key === "comparison") return row.comparisonRevenue
  if (key === "lifetime") return row.lifetime
  if (key === "visits") return row.visits
  if (key === "firstTreatment") return row.firstTreatment
  if (key === "mainTreatment") return row.mainTreatment
  if (key === "services") return row.services
  if (key === "payer") return row.payer
  if (key === "clinician") return row.clinician
  if (key === "firstVisit") return row.firstVisit
  if (key === "lastVisit") return row.lastVisit
  return row.status
}

export function sortTopPatients(rows: TopPatient[], key: PatientSortKey, ascending: boolean): TopPatient[] {
  return [...rows].sort((a, b) => {
    const left = patientSortValue(a, key)
    const right = patientSortValue(b, key)
    const compared = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))
    return ascending ? compared : -compared
  })
}

export function topPatientSummary(shown: TopPatient[], periodRevenue: number, limit: number | "all"): string {
  const revenue = shown.reduce((sum, row) => sum + row.revenue, 0)
  const share = periodRevenue ? (revenue / periodRevenue) * 100 : 0
  const active = shown.filter((row) => row.status === "Active").length
  const who = limit === "all" ? `All ${formatCount(shown.length)} patients` : `Top ${formatCount(shown.length)} patients`
  return `${who}: ${formatExactMoney(revenue)} (${formatPct(share)} of revenue in this period) · ${formatCount(active)} active · ${formatCount(shown.length - active)} lapsed`
}

export function billLabel(basis: string, revenue: number): { text: string; missing: boolean; estimate: boolean } {
  if (basis === "No invoice found") return { text: "No invoice", missing: true, estimate: false }
  return { text: formatPence(revenue), missing: false, estimate: basis === "Estimated (shared insurer invoice)" }
}

function journeyChips(labels: string[]): { label: string; count: number }[] {
  const chips: { label: string; count: number }[] = []
  for (const label of labels) {
    const last = chips[chips.length - 1]
    if (last && last.label === label) last.count += 1
    else chips.push({ label, count: 1 })
  }
  return chips
}

/** Full history for one patient. Period visits are flagged so the timeline can shade them. */
export function patientDetail(rows: Visit[], patientId: string, range: Range): PatientDetail | null {
  const history = indexPatients(rows)
  const maxDate = rows.reduce((max, row) => (row.date > max ? row.date : max), rows[0]?.date ?? range.end)
  const activeFrom = addMonths(maxDate, -6)
  const target = padPatientId(patientId)
  const visits = [...history.entries()].find(([rawId]) => padPatientId(rawId) === target || rawId === patientId)?.[1]
  if (!visits?.length) return null
  const current = visits.filter((visit) => inRange(visit.date, range))
  const payerVisits = current.length ? current : visits
  let running = 0
  const timeline = visits.map((visit, index) => {
    running += visit.revenue
    const previous = index > 0 ? visits[index - 1] : null
    return {
      date: visit.date,
      treatment: journeyLabel(visit),
      bookedAs: visit.type,
      clinician: visit.clinician,
      site: visit.site,
      payer: visit.payer,
      revenue: visit.revenue,
      basis: visit.basis,
      running,
      daysSince: previous ? daySpan(previous.date, visit.date) : null,
      inPeriod: inRange(visit.date, range),
    }
  })
  const totals = new Map<string, { visits: number; revenue: number }>()
  for (const visit of visits) {
    const label = journeyLabel(visit)
    const item = totals.get(label) ?? { visits: 0, revenue: 0 }
    item.visits += 1
    item.revenue += visit.revenue
    totals.set(label, item)
  }
  const lifetime = sumRevenue(visits)
  const first = visits[0]
  const last = visits[visits.length - 1]
  return {
    id: padPatientId(visits[0].patientId),
    payer: dominantPayer(payerVisits),
    status: last.date >= activeFrom ? "Active" : "Lapsed",
    firstService: serviceGroup(first.service),
    lifetime,
    visits: visits.length,
    days: daySpan(first.date, last.date),
    services: new Set(visits.map((visit) => visit.service)).size,
    chips: journeyChips(visits.map((visit) => journeyLabel(visit))),
    timeline,
    treatments: [...totals.entries()]
      .map(([treatment, item]) => ({ treatment, visits: item.visits, revenue: item.revenue, share: lifetime ? (item.revenue / lifetime) * 100 : 0 }))
      .sort((a, b) => b.revenue - a.revenue || b.visits - a.visits || a.treatment.localeCompare(b.treatment)),
  }
}

export function comparisonCaption(rows: Visit[], range: Range): { text: string; enough: boolean; cohortNote: string | null } {
  const period = periodOf(rows, range)
  const history = period.enough ? "" : ` ${HISTORY_NOTE}.`
  return { text: `Comparing ${formatRange(range)} with ${formatRange(period.previous)}.${history}`, enough: period.enough, cohortNote: period.cohortNote }
}
