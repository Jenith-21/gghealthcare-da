import { FIRST_TIME_FROM, LEAD_CONSULTANT, SPEND_TIERS, operations, overview, periodOf, services } from "./analytics"
import { formatCount, formatExactMoney, formatOneDecimal, formatPct, formatSignedPct, formatTileMoney } from "./format"
import {
  ENTRY_GROUPS,
  SERVICE_LINES,
  type Range,
  type Visit,
  addDays,
  addMonths,
  daysInclusive,
  displayType,
  inRange,
  isGynaeInitial,
  isJourneyStart,
  median,
  monthsBetween,
  weekdayIndex,
} from "./prepare"

export type Slice = { label: string; value: string; share: string; amount: number }

export type BreakdownView = {
  sentence: string
  slices: Slice[]
  valueHeader: string
  shareHeader: string
}

const EMPTY = "No visits in this date range."
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

function blank(sentence = EMPTY): BreakdownView {
  return { sentence, slices: [], valueHeader: "", shareHeader: "" }
}

function made(sentence: string, slices: Slice[], valueHeader: string, shareHeader: string): BreakdownView {
  return { sentence, slices, valueHeader, shareHeader }
}

function shareOf(amount: number, total: number): string {
  return total ? formatPct((amount / total) * 100) : "0.0%"
}

function slice(label: string, amount: number, total: number, format: (value: number) => string, share = shareOf(amount, total)): Slice {
  return { label, value: format(amount), share, amount }
}

function sumSlices(items: { label: string; amount: number }[], format: (value: number) => string, limit?: number): Slice[] {
  const sorted = items.filter((item) => item.amount !== 0).sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label))
  const total = sorted.reduce((sum, item) => sum + item.amount, 0)
  const shown = limit ? sorted.slice(0, limit) : sorted
  const hidden = limit ? sorted.slice(limit) : []
  const slices = shown.map((item) => slice(item.label, item.amount, total, format))
  if (hidden.length) {
    const amount = hidden.reduce((sum, item) => sum + item.amount, 0)
    slices.push(slice(`Other (${formatCount(hidden.length)})`, amount, total, format))
  }
  return slices
}

function tally(rows: Visit[], key: (row: Visit) => string, value: (row: Visit) => number = () => 1): Map<string, number> {
  const map = new Map<string, number>()
  for (const row of rows) map.set(key(row), (map.get(key(row)) ?? 0) + value(row))
  return map
}

function leadLine(first: Slice | undefined, second: Slice | undefined, subject: string): string {
  if (!first) return EMPTY
  if (!second) return `${first.label} is the whole of this ${subject} (${first.value}).`
  return `${first.label} is ${first.share} of this ${subject} (${first.value}). ${second.label} is next, at ${second.share}.`
}

function shortMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const name = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][monthNumber - 1] ?? month
  return `${name} ${String(year).slice(2)}`
}

function byPatient(rows: Visit[]): Map<string, Visit[]> {
  const map = new Map<string, Visit[]>()
  for (const row of rows) {
    const list = map.get(row.patientId)
    if (list) list.push(row)
    else map.set(row.patientId, [row])
  }
  for (const list of map.values()) list.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
  return map
}

function spendOf(rows: Visit[]): Map<string, number> {
  return tally(rows, (row) => row.patientId, (row) => row.revenue)
}

type Score = { revenue: number; visits: number }

function scoreRows(rows: Visit[]): Map<string, Score> {
  const map = new Map<string, Score>()
  for (const row of rows) {
    const item = map.get(row.service) ?? { revenue: 0, visits: 0 }
    item.revenue += row.revenue
    item.visits += 1
    map.set(row.service, item)
  }
  return map
}

function bestScore(map: Map<string, Score>): { service: string; revenue: number; visits: number } | null {
  let best: { service: string; revenue: number; visits: number } | null = null
  for (const [service, item] of map) {
    const better = !best || item.revenue > best.revenue || (item.revenue === best.revenue && item.visits > best.visits) || (item.revenue === best.revenue && item.visits === best.visits && service < best.service)
    if (better) best = { service, revenue: item.revenue, visits: item.visits }
  }
  return best
}

function primaryService(rows: Visit[]): Map<string, string> {
  const grouped = new Map<string, Map<string, Score>>()
  for (const row of rows) {
    const services = grouped.get(row.patientId) ?? new Map<string, Score>()
    const item = services.get(row.service) ?? { revenue: 0, visits: 0 }
    item.revenue += row.revenue
    item.visits += 1
    services.set(row.service, item)
    grouped.set(row.patientId, services)
  }
  const result = new Map<string, string>()
  for (const [id, services] of grouped) {
    const best = bestScore(services)
    if (best) result.set(id, best.service)
  }
  return result
}

function averageParts(rows: Visit[]): { label: string; total: number; weight: number }[] {
  const map = new Map<string, { total: number; weight: number }>()
  for (const row of rows) {
    const item = map.get(row.service) ?? { total: 0, weight: 0 }
    item.total += row.revenue
    item.weight += 1
    map.set(row.service, item)
  }
  return [...map.entries()].map(([label, item]) => ({ label, ...item }))
}

function averageSlices(parts: { label: string; total: number; weight: number }[], format: (value: number) => string, shareNoun: string, limit = 4): Slice[] {
  const sorted = parts.filter((part) => part.weight > 0).sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label))
  const weightAll = sorted.reduce((sum, part) => sum + part.weight, 0)
  const shown = sorted.slice(0, limit)
  const hidden = sorted.slice(limit)
  const build = (label: string, total: number, weight: number): Slice => ({
    label,
    amount: weight ? total / weight : 0,
    value: format(weight ? total / weight : 0),
    share: `${shareOf(weight, weightAll)} of ${shareNoun}`,
  })
  const slices = shown.map((part) => build(part.label, part.total, part.weight))
  if (hidden.length) {
    const total = hidden.reduce((sum, part) => sum + part.total, 0)
    const weight = hidden.reduce((sum, part) => sum + part.weight, 0)
    slices.push(build(`Other (${formatCount(hidden.length)})`, total, weight))
  }
  return slices
}

function topType(rows: Visit[]): { type: string; revenue: number; visits: number } | null {
  const map = new Map<string, { revenue: number; visits: number }>()
  for (const row of rows) {
    const type = displayType(row.type)
    const item = map.get(type) ?? { revenue: 0, visits: 0 }
    item.revenue += row.revenue
    item.visits += 1
    map.set(type, item)
  }
  let best: { type: string; revenue: number; visits: number } | null = null
  for (const [type, item] of map) {
    const better = !best || item.revenue > best.revenue || (item.revenue === best.revenue && item.visits > best.visits)
    if (better) best = { type, ...item }
  }
  return best
}

export function overviewBreakdowns(rows: Visit[], range: Range): {
  kpis: {
    revenue: BreakdownView
    appointments: BreakdownView
    patients: BreakdownView
    revenuePerAppointment: BreakdownView
    revenuePerPatient: BreakdownView
    gynaeInitials: BreakdownView
    firstTimePatients: BreakdownView
    returnedShare: BreakdownView
    insuredShare: BreakdownView
    leadShare: BreakdownView
  }
  monthly: BreakdownView
  serviceChange: BreakdownView
  demand: BreakdownView
  gynaeDemand: BreakdownView
  mix: BreakdownView
} {
  const view = overview(rows, range)
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  const revenueItems = SERVICE_LINES.map((service) => ({ label: service, amount: current.filter((row) => row.service === service).reduce((sum, row) => sum + row.revenue, 0) }))
  const visitItems = SERVICE_LINES.map((service) => ({ label: service, amount: current.filter((row) => row.service === service).length }))
  const revenueSlices = sumSlices(revenueItems, formatExactMoney)
  const visitSlices = sumSlices(visitItems, formatCount)
  const primary = primaryService(current)
  const patientItems = new Map<string, number>()
  for (const service of primary.values()) patientItems.set(service, (patientItems.get(service) ?? 0) + 1)
  const patientSlices = sumSlices([...patientItems.entries()].map(([label, amount]) => ({ label, amount })), formatCount)

  const averages = averageParts(current)
  const perVisitSlices = averageSlices(averages, formatTileMoney, "visits", 20)
  const busiest = [...averages].filter((part) => part.weight > 0).sort((a, b) => b.weight - a.weight)[0]
  const richest = [...averages].filter((part) => part.weight > 0).sort((a, b) => b.total / b.weight - a.total / a.weight)[0]
  const perVisitSentence = !current.length || !busiest || !richest
    ? EMPTY
    : busiest.label === richest.label
      ? `${busiest.label} is ${shareOf(busiest.weight, current.length)} of visits, at ${formatTileMoney(busiest.total / busiest.weight)} each, against a ${formatTileMoney(view.kpis.revenuePerAppointment.current)} average.`
      : `${busiest.label} is ${shareOf(busiest.weight, current.length)} of visits at ${formatTileMoney(busiest.total / busiest.weight)} each. ${richest.label} averages ${formatTileMoney(richest.total / richest.weight)}, on ${shareOf(richest.weight, current.length)} of visits.`

  const spend = spendOf(current)
  const patientAverages = new Map<string, { total: number; weight: number }>()
  for (const [id, service] of primary) {
    const item = patientAverages.get(service) ?? { total: 0, weight: 0 }
    item.total += spend.get(id) ?? 0
    item.weight += 1
    patientAverages.set(service, item)
  }
  const perPatientSlices = averageSlices([...patientAverages.entries()].map(([label, item]) => ({ label, ...item })), formatTileMoney, "patients", 20)
  const patientTotal = primary.size
  const largestPatientGroup = [...patientAverages.entries()].sort((a, b) => b[1].weight - a[1].weight)[0]
  const richestPatients = [...patientAverages.entries()].filter(([, item]) => item.weight > 0).sort((a, b) => b[1].total / b[1].weight - a[1].total / a[1].weight)[0]
  const perPatientSentence = !patientTotal || !largestPatientGroup || !richestPatients
    ? EMPTY
    : largestPatientGroup[0] === richestPatients[0]
      ? `Patients are grouped by the service they spent the most on. ${largestPatientGroup[0]} is ${shareOf(largestPatientGroup[1].weight, patientTotal)} of patients, averaging ${formatTileMoney(largestPatientGroup[1].total / largestPatientGroup[1].weight)}.`
      : `Patients are grouped by the service they spent the most on. ${largestPatientGroup[0]} is ${shareOf(largestPatientGroup[1].weight, patientTotal)} of them. ${richestPatients[0]} averages ${formatTileMoney(richestPatients[1].total / richestPatients[1].weight)}.`

  const gynaeRows = [
    { label: displayType("Gynaecology Initial Consultation (deposit)"), amount: current.filter((row) => row.type === "Gynaecology Initial Consultation (deposit)").length },
    { label: displayType("Insured Gynaecology Consultation (Initial)"), amount: current.filter((row) => row.type === "Insured Gynaecology Consultation (Initial)").length },
  ]
  const gynaeTotal = gynaeRows.reduce((sum, item) => sum + item.amount, 0)
  const gynaeSlices = gynaeRows.map((item) => slice(item.label, item.amount, gynaeTotal, formatCount))

  const firstRows = current.filter((row) => row.isFirstVisit && row.month >= FIRST_TIME_FROM)
  const firstSlices = sumSlices([...tally(firstRows, (row) => row.service)].map(([label, amount]) => ({ label, amount })), formatCount)

  const priorIds = new Set(prior.map((row) => row.patientId))
  const currentIds = new Set(current.map((row) => row.patientId))
  const cameBack = [...priorIds].filter((id) => currentIds.has(id))
  const returnedRevenue = current.filter((row) => priorIds.has(row.patientId)).reduce((sum, row) => sum + row.revenue, 0)
  const returnedSlices = enough && priorIds.size
    ? [
        slice("Came back", cameBack.length, priorIds.size, formatCount),
        slice("Did not come back", priorIds.size - cameBack.length, priorIds.size, formatCount),
      ]
    : []

  const payerSlices = sumSlices([...tally(current, (row) => row.payer, (row) => row.revenue)].map(([label, amount]) => ({ label, amount })), formatExactMoney)
  const clinicianAll = [...tally(current, (row) => row.clinician, (row) => row.revenue)].map(([label, amount]) => ({ label, amount }))
  const clinicianRanked = sumSlices(clinicianAll, formatExactMoney)
  const clinicianSlices = clinicianRanked
  const leadSlice = clinicianRanked.find((item) => item.label === LEAD_CONSULTANT)
  const nextClinician = clinicianRanked.find((item) => item.label !== LEAD_CONSULTANT)
  const leadSentence = !clinicianRanked.length
    ? EMPTY
    : leadSlice
      ? `${leadSlice.label} is ${leadSlice.share} of revenue (${leadSlice.value}).${nextClinician ? ` ${nextClinician.label} is next, at ${nextClinician.share}.` : ""}`
      : leadLine(clinicianSlices[0], clinicianSlices[1], "revenue")

  const chartStart = enough ? period.previous.start : range.start
  const monthList = monthsBetween(chartStart, range.end)
  const monthRows = monthList.map((month) => current.concat(enough ? prior : []).filter((row) => row.month === month && row.date >= chartStart && row.date <= range.end))
  const monthRevenue = monthRows.map((monthRowsForChart) => monthRowsForChart.reduce((sum, row) => sum + row.revenue, 0))
  const monthlySlices = monthList.map((month, index) => {
    const matched = monthRows[index]
    const revenue = monthRevenue[index]
    const best = bestScore(scoreRows(matched))
    const trail = monthRevenue.slice(Math.max(0, index - 2), index + 1)
    const average = index >= 2 ? trail.reduce((sum, value) => sum + value, 0) / 3 : null
    const largest = best && revenue ? `${best.service} ${shareOf(best.revenue, revenue)}` : "—"
    const share = average == null ? largest : `${formatTileMoney(average)} avg · ${largest}`
    const label = enough ? `${shortMonth(month)} · ${month >= range.start.slice(0, 7) ? "Current" : "Comparison"}` : shortMonth(month)
    return { label, value: formatExactMoney(revenue), share, amount: revenue }
  })
  const peakIndex = monthRevenue.reduce((best, value, index) => (value > monthRevenue[best] ? index : best), 0)
  const peakBest = monthList.length ? bestScore(scoreRows(monthRows[peakIndex])) : null
  const monthlySentence = !monthList.length || !current.length
    ? EMPTY
    : `${shortMonth(monthList[peakIndex])} is the highest month, at ${formatExactMoney(monthRevenue[peakIndex])}.${peakBest ? ` ${peakBest.service} was ${shareOf(peakBest.revenue, monthRevenue[peakIndex])} of it.` : ""} The line is a 3-month average, shown once three months exist.`

  const serviceChangeSlices = enough
    ? SERVICE_LINES.map((service) => {
        const now = current.filter((row) => row.service === service).reduce((sum, row) => sum + row.revenue, 0)
        const then = prior.filter((row) => row.service === service).reduce((sum, row) => sum + row.revenue, 0)
        return { service, change: now - then, now }
      })
        .filter((item) => item.change !== 0)
        .sort((a, b) => a.change - b.change)
        .map((item) => ({
          label: item.service,
          value: formatExactMoney(item.change),
          share: `${formatExactMoney(item.now)} now · ${shareOf(item.now, view.kpis.revenue.current)}`,
          amount: item.change,
        }))
    : []
  const falls = serviceChangeSlices.filter((item) => item.amount < 0)
  const rises = [...serviceChangeSlices].filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)
  const serviceChangeSentence = !enough
    ? "n/a — not enough history"
    : !serviceChangeSlices.length
      ? "Every service line was unchanged."
      : [falls[0] ? `The largest fall is ${falls[0].label}, ${falls[0].value}.` : "", rises[0] ? `The largest rise is ${rises[0].label}, ${rises[0].value}.` : ""].filter(Boolean).join(" ")

  const gynaeSelf = current.filter((row) => row.type === "Gynaecology Initial Consultation (deposit)").length
  const gynaeInsured = current.filter((row) => row.type === "Insured Gynaecology Consultation (Initial)").length
  const demandSlices = sumSlices([...tally(firstRows, (row) => row.service)].map(([label, amount]) => ({ label, amount })), formatCount)
  const demandSentence = !firstRows.length
    ? "No first-time patients from March 2025 fall in this range."
    : `From March 2025, ${demandSlices[0].label} is ${demandSlices[0].share} of first-time patients (${demandSlices[0].value}). Gynae initials in the full range are ${formatCount(gynaeSelf)} self-pay and ${formatCount(gynaeInsured)} insured.`

  const mixTotalVisits = current.length
  const mixTotalRevenue = view.kpis.revenue.current
  const mixParts = SERVICE_LINES.map((service) => {
    const matched = current.filter((row) => row.service === service)
    return { service, visits: matched.length, revenue: matched.reduce((sum, row) => sum + row.revenue, 0) }
  }).filter((item) => item.visits > 0 || item.revenue !== 0)
  const mixSlices = mixParts.map((item) => ({
    label: item.service,
    value: shareOf(item.revenue, mixTotalRevenue),
    share: shareOf(item.visits, mixTotalVisits),
    amount: item.revenue,
  }))
  const widest = [...mixParts].sort((a, b) => (b.revenue / (mixTotalRevenue || 1) - b.visits / (mixTotalVisits || 1)) - (a.revenue / (mixTotalRevenue || 1) - a.visits / (mixTotalVisits || 1)))[0]
  const mixSentence = !widest
    ? EMPTY
    : `${widest.service} takes ${shareOf(widest.revenue, mixTotalRevenue)} of revenue from ${shareOf(widest.visits, mixTotalVisits)} of visits, the widest gap on this chart.`

  return {
    kpis: {
      revenue: made(leadLine(revenueSlices[0], revenueSlices[1], "revenue"), revenueSlices, "Revenue", "Share"),
      appointments: made(leadLine(visitSlices[0], visitSlices[1], "appointments"), visitSlices, "Visits", "Share"),
      patients: made(
        patientSlices.length ? `Each patient is counted once, under the service they spent the most on. ${leadLine(patientSlices[0], patientSlices[1], "patients")}` : EMPTY,
        patientSlices,
        "Patients",
        "Share",
      ),
      revenuePerAppointment: made(perVisitSentence, perVisitSlices, "Average", "Share of visits"),
      revenuePerPatient: made(perPatientSentence, perPatientSlices, "Average", "Share of patients"),
      gynaeInitials: made(
        gynaeTotal ? `${gynaeSlices[0].label} is ${gynaeSlices[0].share} (${gynaeSlices[0].value}). ${gynaeSlices[1].label} is ${gynaeSlices[1].share} (${gynaeSlices[1].value}).` : EMPTY,
        gynaeTotal ? gynaeSlices : [],
        "Visits",
        "Share",
      ),
      firstTimePatients: made(
        firstSlices.length ? `Counted from March 2025. ${leadLine(firstSlices[0], firstSlices[1], "first-time patients")}` : "No first-time patients from March 2025 fall in this range.",
        firstSlices,
        "Patients",
        "Share",
      ),
      returnedShare: made(
        returnedSlices.length ? `${returnedSlices[0].value} of ${formatCount(priorIds.size)} comparison-period patients came back (${returnedSlices[0].share}). Their visits in this period come to ${formatExactMoney(returnedRevenue)}.` : "n/a — not enough history",
        returnedSlices,
        "Patients",
        "Share",
      ),
      insuredShare: made(leadLine(payerSlices[0], payerSlices[1], "revenue"), payerSlices, "Revenue", "Share"),
      leadShare: made(leadSentence, clinicianSlices, "Revenue", "Share"),
    },
    monthly: made(monthlySentence, current.length ? monthlySlices : [], "Revenue", "3-month average · largest line"),
    serviceChange: made(serviceChangeSentence, serviceChangeSlices, "Change", "This period"),
    demand: made(demandSentence, demandSlices, "Patients", "Share"),
    gynaeDemand: made(
      gynaeTotal ? `The gynae-initial line counts two appointment types: ${gynaeSlices[0].value} ${gynaeSlices[0].label.toLowerCase()} and ${gynaeSlices[1].value} ${gynaeSlices[1].label.toLowerCase()}.` : "No gynae initial consultations fall in this range.",
      gynaeTotal ? gynaeSlices : [],
      "Visits",
      "Share",
    ),
    mix: made(mixSentence, mixSlices, "Share of revenue", "Share of visits"),
  }
}

export function servicesBreakdowns(rows: Visit[], prices: Map<string, number>, range: Range): {
  revenue: BreakdownView
  entries: BreakdownView
  prices: BreakdownView
} {
  const view = services(rows, prices, range)
  const period = periodOf(rows, range)
  const { current } = period
  const revenueSlices = view.rows.map((row) => {
    const matched = current.filter((visit) => visit.service === row.service)
    const top = topType(matched)
    const share = top && row.revenue ? `${top.type} is ${shareOf(top.revenue, row.revenue)}` : "—"
    return { label: row.service, value: formatExactMoney(row.revenue), share, amount: row.revenue }
  })
  const largest = [...view.rows].sort((a, b) => b.revenue - a.revenue)[0]
  const largestTypes = largest ? current.filter((row) => row.service === largest.service) : []
  const largestTop = topType(largestTypes)
  const revenueSentence = !largest || !largestTop
    ? EMPTY
    : `${largest.service} is ${formatPct(largest.revenueShare)} of revenue. ${largestTop.type} is ${shareOf(largestTop.revenue, largest.revenue)} of that line, ${formatExactMoney(largestTop.revenue)}.`

  const entrySlices = view.entries.map((entry) => {
    const group = ENTRY_GROUPS.find((item) => item.label === entry.label)
    const matched = group ? current.filter((row) => group.match(row.type)) : []
    const types = [...tally(matched, (row) => displayType(row.type))].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    return {
      label: entry.label,
      value: formatCount(entry.current),
      share: types.length ? types.map(([type, count]) => `${type} ${formatCount(count)}`).join("; ") : "—",
      amount: entry.current,
    }
  })
  const mover = [...view.entries].filter((entry) => entry.pct != null).sort((a, b) => Math.abs(b.pct ?? 0) - Math.abs(a.pct ?? 0))[0] ?? [...view.entries].sort((a, b) => b.current - a.current)[0]
  const moverSlice = entrySlices.find((item) => item.label === mover?.label)
  const entrySentence = !mover || !moverSlice
    ? EMPTY
    : mover.pct == null
      ? `${mover.label} is ${formatCount(mover.current)} visits.${moverSlice.share === "—" ? "" : ` It counts ${moverSlice.share}.`}`
      : `${mover.label} is ${formatCount(mover.current)} visits (${formatSignedPct(mover.pct)}).${moverSlice.share === "—" ? "" : ` It counts ${moverSlice.share}.`}`

  const priced = view.types.filter((row) => row.selfPayAvg != null && row.fee)
  const gapOf = (row: (typeof view.types)[number]) => (row.fee ? ((row.selfPayAvg! - row.fee) / row.fee) * 100 : 0)
  const above = priced.filter((row) => gapOf(row) > 0).length
  const priceSlices = [...priced]
    .sort((a, b) => Math.abs(gapOf(b)) - Math.abs(gapOf(a)))
    .slice(0, 8)
    .map((row) => ({
      label: row.type,
      value: formatExactMoney(row.selfPayAvg ?? 0),
      share: formatSignedPct(gapOf(row)),
      amount: gapOf(row),
    }))
  const widestPrice = priceSlices[0]
  const priceSentence = !priced.length
    ? "No treatment in this table has both a self-pay average and a fee-page price."
    : `${formatCount(above)} of ${formatCount(priced.length)} treatments are paid above the fee page.${widestPrice ? ` The widest gap is ${widestPrice.label} at ${widestPrice.share}.` : ""}`

  return {
    revenue: made(revenueSentence, revenueSlices, "Revenue", "Largest appointment type"),
    entries: made(entrySentence, entrySlices.filter((item) => item.amount > 0), "Visits now", "Appointment types inside the bar"),
    prices: made(priceSentence, priceSlices, "Median paid", "Paid vs list"),
  }
}

function revenueMix(rows: Visit[]): Slice[] {
  return sumSlices([...tally(rows, (row) => row.service, (row) => row.revenue)].map(([label, amount]) => ({ label, amount })), formatExactMoney)
}

export function patientsBreakdowns(rows: Visit[], range: Range): {
  tiers: BreakdownView
  firstServices: BreakdownView
  visits: BreakdownView
  funnel: BreakdownView
  values: BreakdownView[]
  lapsed: BreakdownView
} {
  const period = periodOf(rows, range)
  const { current } = period
  const spend = spendOf(current)
  const tierSlices = SPEND_TIERS.map((tier) => {
    const ids = new Set([...spend.entries()].filter(([, amount]) => tier.test(amount)).map(([id]) => id))
    const matched = current.filter((row) => ids.has(row.patientId))
    const revenue = matched.reduce((sum, row) => sum + row.revenue, 0)
    const best = bestScore(scoreRows(matched))
    const inside = best && revenue ? `${best.service} is ${shareOf(best.revenue, revenue)}` : best ? best.service : "—"
    return { label: `${tier.label} · ${formatCount(ids.size)} patients`, value: formatExactMoney(revenue), share: inside, amount: revenue, patients: ids.size }
  }).filter((item) => item.patients > 0)
  const richestTier = [...tierSlices].sort((a, b) => b.amount - a.amount)[0]
  const tierSentence = !current.length || !richestTier
    ? EMPTY
    : `${richestTier.label.split(" · ")[0]} holds the most revenue, ${richestTier.value}.${richestTier.share === "—" ? "" : ` Inside it, ${richestTier.share}.`}`

  const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range))
  const history = byPatient(rows)
  const firstGroups = new Map<string, Visit[]>()
  for (const row of starters) {
    const list = firstGroups.get(row.service) ?? []
    list.push(row)
    firstGroups.set(row.service, list)
  }
  const firstSlices = [...firstGroups.entries()]
    .filter(([, people]) => people.length >= 30)
    .map(([service, people]) => {
      const types = tally(people, (row) => displayType(row.type))
      const top = [...types.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
      const revenue = people.reduce((sum, person) => sum + (history.get(person.patientId) ?? []).reduce((inner, visit) => inner + visit.revenue, 0), 0)
      const average = revenue / people.length
      return {
        label: service,
        value: formatExactMoney(average),
        share: top ? `${top[0]} · ${shareOf(top[1], people.length)}` : "—",
        amount: average,
      }
    })
    .sort((a, b) => b.amount - a.amount)
  const firstSentence = !firstSlices.length
    ? "No first-service group has 30 patients in this range."
    : `${firstSlices[0].label} averages ${firstSlices[0].value}. The most common first visit is ${firstSlices[0].share.replace(" · ", ", ")} of these patients.`

  const counts = tally(current, (row) => row.patientId)
  const buckets = ["1", "2", "3", "4", "5", "6+"]
  const bucketSlices = buckets.map((label) => {
    const ids = new Set([...counts.entries()].filter(([, count]) => (label === "6+" ? count >= 6 : count === Number(label))).map(([id]) => id))
    const matched = current.filter((row) => ids.has(row.patientId))
    const revenue = matched.reduce((sum, row) => sum + row.revenue, 0)
    const best = bestScore(scoreRows(matched))
    return {
      label: label === "6+" ? "6 or more" : label,
      value: formatExactMoney(revenue),
      share: best && revenue ? `${best.service} is ${shareOf(best.revenue, revenue)} · ${shareOf(ids.size, counts.size)} of patients` : `${shareOf(ids.size, counts.size)} of patients`,
      amount: revenue,
    }
  })
  const singleBucket = bucketSlices[0]
  const visitSentence = !counts.size
    ? EMPTY
    : `Patients with one visit are ${shareOf([...counts.values()].filter((count) => count === 1).length, counts.size)} of patients, and their visits come to ${singleBucket.value}. ${singleBucket.share.includes("·") ? `${singleBucket.share.split(" · ")[0]}.` : ""}`.trim()

  const cohort = starters.filter((row) => isJourneyStart(row.type))
  const startSlices = sumSlices([...tally(cohort, (row) => displayType(row.type))].map(([label, amount]) => ({ label, amount })), formatCount)
  const funnelSentence = !cohort.length
    ? "No early-pregnancy patients started in this range."
    : `${startSlices[0].label} is the most common starting visit, ${startSlices[0].share} of the cohort (${startSlices[0].value}).`

  const groups = {
    package: [] as string[],
    nipt: [] as string[],
    single: [] as string[],
  }
  for (const start of cohort) {
    const visits = history.get(start.patientId) ?? []
    const nipt = visits.some((visit) => visit.service === "NIPT screening")
    const maternity = visits.some((visit) => visit.service === "Maternity packages")
    if (maternity) groups.package.push(start.patientId)
    else if (nipt) groups.nipt.push(start.patientId)
    if (visits.length === 1) groups.single.push(start.patientId)
  }
  const valueViews = [groups.package, groups.nipt, groups.single].map((ids) => {
    const visits = ids.flatMap((id) => history.get(id) ?? [])
    const revenue = visits.reduce((sum, visit) => sum + visit.revenue, 0)
    const slices = revenueMix(visits)
    const average = ids.length ? revenue / ids.length : null
    const sentence = !ids.length || average == null
      ? "No patients in this group."
      : `These ${formatCount(ids.length)} patients average ${formatTileMoney(average)}. ${slices[0] ? `${slices[0].label} is ${slices[0].share} of their revenue (${slices[0].value}).` : ""}`
    return made(sentence, ids.length ? slices : [], "Revenue", "Share")
  })

  const cutoff = addMonths(range.end, -6)
  const lapsedCounts = new Map<string, number>()
  for (const visits of history.values()) {
    if (visits.length < 2) continue
    const first = visits.find((visit) => visit.isFirstVisit) ?? visits[0]
    const last = visits[visits.length - 1]
    if (!inRange(first.firstVisitDate, range) || !(last.date < cutoff)) continue
    const bucket = visits.length >= 6 ? "6 or more" : String(visits.length)
    lapsedCounts.set(bucket, (lapsedCounts.get(bucket) ?? 0) + 1)
  }
  const lapsedOrder = ["2", "3", "4", "5", "6 or more"]
  const lapsedSlices = lapsedOrder
    .filter((label) => lapsedCounts.has(label))
    .map((label) => slice(label === "6 or more" ? "6 or more visits" : `${label} visits`, lapsedCounts.get(label) ?? 0, [...lapsedCounts.values()].reduce((sum, value) => sum + value, 0), formatCount))
  const lapsedTotal = [...lapsedCounts.values()].reduce((sum, value) => sum + value, 0)
  const lapsedRanked = [...lapsedSlices].sort((a, b) => b.amount - a.amount)
  const lapsedSentence = !lapsedRanked.length
    ? "No lapsed repeat patients in this cohort."
    : `${formatCount(lapsedTotal)} lapsed repeat patients. The largest group had ${lapsedRanked[0].label}, ${lapsedRanked[0].share} of them.`

  return {
    tiers: made(tierSentence, current.length ? tierSlices : [], "Revenue", "Largest service"),
    firstServices: made(firstSentence, firstSlices, "Average value", "Most common first visit"),
    visits: made(visitSentence, current.length ? bucketSlices : [], "Revenue", "Largest service · patients"),
    funnel: made(funnelSentence, startSlices, "Patients", "Share of the cohort"),
    values: valueViews,
    lapsed: made(lapsedSentence, lapsedRanked, "Patients", "Share"),
  }
}

function missingVisits(rows: Visit[], range: Range): Visit[] {
  const period = periodOf(rows, range)
  const cutoff = addDays(period.maxDate, -30)
  return period.current.filter((row) => row.basis === "No invoice found" && row.date < cutoff && row.payer !== "No charge" && !["Maternity packages", "Surgery & deliveries", "Dietetics"].includes(row.service) && !row.type.trim().toLowerCase().startsWith("package"))
}

function invoicedMedian(rows: Visit[], type: string): number {
  const values = rows.filter((row) => row.type === type && row.basis !== "No invoice found").map((row) => row.revenue)
  return median(values) ?? 0
}

export function operationsBreakdowns(rows: Visit[], range: Range): {
  clinicians: BreakdownView
  sites: BreakdownView
  payers: BreakdownView
  weekdays: BreakdownView
  uninvoiced: BreakdownView
  upside: BreakdownView
} {
  const view = operations(rows, range)
  const period = periodOf(rows, range)
  const { current } = period
  const totalRevenue = current.reduce((sum, row) => sum + row.revenue, 0)
  const clinicianSlices = view.clinicians.map((row) => {
    const matched = current.filter((visit) => visit.clinician === row.clinician)
    const best = bestScore(scoreRows(matched))
    const clinicianRevenue = matched.reduce((sum, visit) => sum + visit.revenue, 0)
    return {
      label: row.clinician,
      value: formatExactMoney(row.current),
      share: best && clinicianRevenue ? `${best.service} is ${shareOf(best.revenue, clinicianRevenue)}` : "—",
      amount: row.current,
    }
  })
  const leadRows = current.filter((row) => row.clinician === LEAD_CONSULTANT)
  const leadRevenue = leadRows.reduce((sum, row) => sum + row.revenue, 0)
  const leadBest = bestScore(scoreRows(leadRows))
  const second = clinicianSlices.find((item) => item.label !== LEAD_CONSULTANT)
  const clinicianSentence = !clinicianSlices.length
    ? EMPTY
    : !leadRows.length
      ? `${clinicianSlices[0].label} is the largest bar. ${clinicianSlices[0].share} of their revenue.`
      : `${LEAD_CONSULTANT} is ${shareOf(leadRevenue, totalRevenue)} of revenue.${leadBest ? ` ${leadBest.service} is ${shareOf(leadBest.revenue, leadRevenue)} of that.` : ""}${second ? ` ${second.label} is next. ${second.share.charAt(0).toUpperCase()}${second.share.slice(1)} of their revenue.` : ""}`

  const siteSlices = view.sites.map((row) => {
    const matched = current.filter((visit) => visit.site === row.site)
    const best = bestScore(scoreRows(matched))
    return {
      label: row.site,
      value: formatExactMoney(row.revenue),
      share: best && row.revenue ? `${best.service} is ${shareOf(best.revenue, row.revenue)}` : "—",
      amount: row.revenue,
    }
  })
  const siteSentence = !siteSlices.length ? EMPTY : `${siteSlices[0].label} is ${shareOf(siteSlices[0].amount, totalRevenue)} of revenue (${siteSlices[0].value}). ${siteSlices[0].share} of that site.`

  const payerSlices = view.payers.map((row) => {
    const matched = current.filter((visit) => visit.payer === row.payer)
    const best = bestScore(scoreRows(matched))
    return {
      label: row.payer,
      value: formatExactMoney(row.current),
      share: best && row.current ? `${best.service} is ${shareOf(best.revenue, row.current)}` : "—",
      amount: row.current,
    }
  })
  const payerSentence = !payerSlices.length ? EMPTY : `${payerSlices[0].label} is ${shareOf(payerSlices[0].amount, totalRevenue)} of revenue (${payerSlices[0].value}). ${payerSlices[0].share} of it.`

  const dayVisits = Array.from({ length: 7 }, () => new Map<string, number>())
  const dayTotals = Array.from({ length: 7 }, () => ({ visits: 0, days: new Set<string>() }))
  for (const row of current) {
    const index = weekdayIndex(row.date)
    dayVisits[index].set(row.site, (dayVisits[index].get(row.site) ?? 0) + 1)
    dayTotals[index].visits += 1
    dayTotals[index].days.add(row.date)
  }
  const weekdaySlices = [1, 2, 3, 4, 5, 6, 0].map((index) => {
    const sites = [...dayVisits[index].entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const average = dayTotals[index].days.size ? dayTotals[index].visits / dayTotals[index].days.size : 0
    const top = sites[0]
    return {
      label: WEEKDAYS[index],
      value: formatOneDecimal(average),
      share: top ? `${top[0]} is ${shareOf(top[1], dayTotals[index].visits)} · ${formatCount(dayTotals[index].days.size)} open days` : "—",
      amount: average,
    }
  })
  const busiestDay = [...weekdaySlices].sort((a, b) => b.amount - a.amount)[0]
  const weekdaySentence = !current.length || !busiestDay || busiestDay.amount === 0
    ? EMPTY
    : `${busiestDay.label} is the busiest, averaging ${busiestDay.value} appointments. ${busiestDay.share.split(" · ")[0]} of that day's visits.`

  const missing = missingVisits(rows, range)
  const estimatedByService = new Map<string, number>()
  for (const row of missing) estimatedByService.set(row.service, (estimatedByService.get(row.service) ?? 0) + invoicedMedian(rows, row.type))
  const topMissing = [...estimatedByService.entries()].sort((a, b) => b[1] - a[1])[0]
  const missingTypes = topMissing ? missing.filter((row) => row.service === topMissing[0]) : []
  const typeEstimate = new Map<string, { visits: number; estimated: number }>()
  for (const row of missingTypes) {
    const item = typeEstimate.get(displayType(row.type)) ?? { visits: 0, estimated: 0 }
    item.visits += 1
    item.estimated += invoicedMedian(rows, row.type)
    typeEstimate.set(displayType(row.type), item)
  }
  const uninvoicedSlices = [...typeEstimate.entries()]
    .sort((a, b) => b[1].estimated - a[1].estimated || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([type, item]) => ({
      label: type,
      value: formatExactMoney(item.estimated),
      share: `${formatCount(item.visits)} visits · ${shareOf(item.estimated, topMissing?.[1] ?? 0)}`,
      amount: item.estimated,
    }))
  const uninvoicedSentence = !topMissing
    ? "No unmatched invoices in this range."
    : `${topMissing[0]} is ${shareOf(topMissing[1], view.uninvoicedTotal.estimated)} of the estimated value, ${formatExactMoney(topMissing[1])}.${uninvoicedSlices[0] ? ` ${uninvoicedSlices[0].label} is the largest type inside it, ${uninvoicedSlices[0].share}.` : ""}`

  const days = Math.max(1, daysInclusive(range.start, range.end))
  const factor = 365 / days
  const upsideSlices = view.levers.map((lever) => ({
    label: lever.title,
    value: formatTileMoney(lever.value * factor),
    share: view.upside ? shareOf(lever.value * factor, view.upside) : "0.0%",
    amount: lever.value * factor,
  }))
  const upsideSentence = !upsideSlices.length
    ? "None of the lever rules apply in this range."
    : `${upsideSlices[0].label} is the largest piece, ${upsideSlices[0].value} a year, ${upsideSlices[0].share} of the combined figure.`

  return {
    clinicians: made(clinicianSentence, clinicianSlices, "Revenue", "Largest service"),
    sites: made(siteSentence, siteSlices, "Revenue", "Largest service"),
    payers: made(payerSentence, payerSlices, "Revenue", "Largest service"),
    weekdays: made(weekdaySentence, current.length ? weekdaySlices : [], "Appointments per open day", "Busiest site"),
    uninvoiced: made(uninvoicedSentence, uninvoicedSlices, "Estimated value", "Visits · share of this service"),
    upside: made(upsideSentence, upsideSlices, "Per year", "Share of the total"),
  }
}

function moneySlices(matched: Visit[], labelOf: (row: Visit) => string): Slice[] {
  const total = matched.reduce((sum, row) => sum + row.revenue, 0)
  const map = new Map<string, { revenue: number; visits: number }>()
  for (const row of matched) {
    const label = labelOf(row) || "Not recorded"
    const item = map.get(label) ?? { revenue: 0, visits: 0 }
    item.revenue += row.revenue
    item.visits += 1
    map.set(label, item)
  }
  return [...map.entries()]
    .sort((a, b) => b[1].revenue - a[1].revenue || b[1].visits - a[1].visits || a[0].localeCompare(b[0]))
    .map(([label, item]) => ({
      label,
      value: formatExactMoney(item.revenue),
      share: `${shareOf(item.revenue, total)} · ${formatCount(item.visits)} appointments`,
      amount: item.revenue,
    }))
}

function countSlices(matched: Visit[], labelOf: (row: Visit) => string): Slice[] {
  const map = tally(matched, labelOf)
  const total = matched.length
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => slice(label || "Not recorded", count, total, formatCount))
}

function leadSentence(title: string, matched: Visit[], slices: Slice[]): string {
  if (!matched.length || !slices[0]) return "No visits in this date range."
  return `${title} is ${formatExactMoney(matched.reduce((sum, row) => sum + row.revenue, 0))} from ${formatCount(matched.length)} appointments. ${slices[0].label} is the largest part, ${slices[0].share}.`
}

function journeyPeople(rows: Visit[], range: Range): { start: Visit; visits: Visit[] }[] {
  const history = byPatient(rows)
  return rows
    .filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range) && isJourneyStart(row.type))
    .map((start) => ({ start, visits: history.get(start.patientId) ?? [] }))
}

export function itemBreakdown(rows: Visit[], range: Range, kind: string, key: string, scope?: string): BreakdownView | null {
  const period = periodOf(rows, range)
  const { current, prior, enough } = period
  if (kind === "service" || kind === "mix") {
    const matched = current.filter((row) => row.service === key)
    const slices = moneySlices(matched, (row) => displayType(row.type))
    return made(leadSentence(key, matched, slices), slices, "Revenue", "Share · appointments")
  }
  if (kind === "type" || kind === "treatment") {
    const matched = current.filter((row) => (row.treatment === key || displayType(row.type) === key) && (!scope || row.clinician === scope))
    const slices = moneySlices(matched, (row) => (kind === "treatment" ? row.site : row.clinician))
    const who = scope ? `${scope}, ${key}` : key
    return made(leadSentence(who, matched, slices), slices, "Revenue", kind === "treatment" ? "Share · appointments" : "Share · appointments")
  }
  if (kind === "treatment-other" && scope) {
    const mine = current.filter((row) => row.clinician === scope)
    const ranked = moneySlices(mine, (row) => displayType(row.type))
    const hidden = ranked.slice(8)
    return made(
      hidden.length ? `${scope}'s smaller treatments, outside the eight largest slices.` : "No further treatments.",
      hidden,
      "Revenue",
      "Share of this consultant",
    )
  }
  if (kind === "entry") {
    const group = ENTRY_GROUPS.find((item) => item.label === key)
    const matched = group ? current.filter((row) => group.match(row.type)) : []
    const slices = countSlices(matched, (row) => displayType(row.type))
    const previous = group && enough ? prior.filter((row) => group.match(row.type)).length : null
    const sentence = !matched.length
      ? "No visits in this date range."
      : `${key} is ${formatCount(matched.length)} appointments${previous == null ? "" : ` (${formatCount(previous)} in the comparison period)`}. ${slices[0] ? `${slices[0].label} is ${slices[0].share}.` : ""}`
    return made(sentence, slices, "Appointments", "Share of this group")
  }
  if (kind === "month" || kind === "demand") {
    const chartStart = kind === "demand" ? range.start : enough ? period.previous.start : range.start
    const matched = rows.filter((row) => row.month === key && row.date >= chartStart && row.date <= range.end)
    if (kind === "demand") {
      const first = matched.filter((row) => row.isFirstVisit && row.month >= FIRST_TIME_FROM)
      const slices = countSlices(first, (row) => row.service)
      const gynae = matched.filter((row) => isGynaeInitial(row.type)).length
      const sentence = !first.length
        ? `${shortMonth(key)} has no first-time patients from March 2025. Gynae initials that month: ${formatCount(gynae)}.`
        : `${shortMonth(key)} has ${formatCount(first.length)} first-time patients. ${slices[0].label} is ${slices[0].share}. Gynae initials that month: ${formatCount(gynae)}.`
      return made(sentence, slices, "First-time patients", "Share")
    }
    const slices = moneySlices(matched, (row) => row.service)
    return made(leadSentence(shortMonth(key), matched, slices), slices, "Revenue", "Share · appointments")
  }
  if (kind === "change") {
    const names = new Set([...current, ...prior].filter((row) => row.service === key).map((row) => displayType(row.type)))
    const slices = [...names].map((type) => {
      const now = current.filter((row) => row.service === key && displayType(row.type) === type).reduce((sum, row) => sum + row.revenue, 0)
      const then = enough ? prior.filter((row) => row.service === key && displayType(row.type) === type).reduce((sum, row) => sum + row.revenue, 0) : null
      return { type, now, then, change: then == null ? now : now - then }
    }).sort((a, b) => a.change - b.change || a.type.localeCompare(b.type))
    const viewSlices = slices.map((item) => ({
      label: item.type,
      value: formatExactMoney(item.change),
      share: item.then == null ? `${formatExactMoney(item.now)} now` : `${formatExactMoney(item.now)} now · ${formatExactMoney(item.then)} before`,
      amount: item.change,
    }))
    const fall = viewSlices.find((item) => item.amount < 0)
    const sentence = !viewSlices.length
      ? "No visits in this date range."
      : !enough
        ? `${key} in this period, by appointment type.`
        : `${key} changed by ${formatExactMoney(slices.reduce((sum, item) => sum + item.change, 0))}.${fall ? ` The largest fall inside it is ${fall.label}, ${fall.value}.` : ""}`
    return made(sentence, viewSlices, enough ? "Change" : "Revenue", "This period")
  }
  if (kind === "tier") {
    const tier = SPEND_TIERS.find((item) => item.label === key)
    const spend = spendOf(current)
    const ids = new Set([...spend.entries()].filter(([, amount]) => tier?.test(amount)).map(([id]) => id))
    const matched = current.filter((row) => ids.has(row.patientId))
    const primary = primaryService(matched)
    const slices = moneySlices(matched, (row) => primary.get(row.patientId) ?? row.service)
    const sentence = !ids.size || !slices[0]
      ? "No patients in this tier."
      : `${formatCount(ids.size)} patients spent ${key.toLowerCase()} in this period, ${formatExactMoney(matched.reduce((sum, row) => sum + row.revenue, 0))} in total. Grouped by the service they spent most on, ${slices[0].label} is ${slices[0].share}.`
    return made(sentence, slices, "Revenue", "Share · appointments")
  }
  if (kind === "first-service") {
    const starters = rows.filter((row) => row.isFirstVisit && inRange(row.firstVisitDate, range) && row.service === key)
    const history = byPatient(rows)
    const later = starters.flatMap((row) => history.get(row.patientId) ?? [])
    const slices = moneySlices(later, (row) => row.service)
    const sentence = !starters.length || !slices[0]
      ? "No patients started with this service in the range."
      : `${formatCount(starters.length)} patients started with ${key}. Across all their visits, ${slices[0].label} is ${slices[0].share}.`
    return made(sentence, slices, "Revenue", "Share · appointments")
  }
  if (kind === "visit-bucket") {
    const counts = tally(current, (row) => row.patientId)
    const ids = new Set([...counts.entries()].filter(([, count]) => (key === "6+" ? count >= 6 : count === Number(key))).map(([id]) => id))
    const matched = current.filter((row) => ids.has(row.patientId))
    const primary = primaryService(matched)
    const slices = moneySlices(matched, (row) => primary.get(row.patientId) ?? row.service)
    const label = key === "6+" ? "6 or more visits" : `${key} visit${key === "1" ? "" : "s"}`
    const sentence = !ids.size || !slices[0]
      ? "No patients in this group."
      : `${formatCount(ids.size)} patients had ${label} in this period. Grouped by the service they spent most on, ${slices[0].label} is ${slices[0].share}.`
    return made(sentence, slices, "Revenue", "Share · appointments")
  }
  if (kind === "funnel") {
    const people = journeyPeople(rows, range).filter((person) => {
      const visits = person.visits
      if (key === "Came back for any further visit") return visits.length > 1
      if (key === "Had any NIPT visit") return visits.some((visit) => visit.service === "NIPT screening")
      if (key === "Had an anomaly or growth scan") return visits.some((visit) => /anomaly|growth/i.test(visit.type))
      if (key === "Had a maternity package visit") return visits.some((visit) => visit.service === "Maternity packages")
      return false
    })
    const slices = countSlices(people.map((person) => person.start), (row) => displayType(row.type))
    const sentence = !people.length || !slices[0]
      ? "No patients in this step."
      : `${formatCount(people.length)} patients in “${key}”. ${slices[0].label} was the most common starting visit, ${slices[0].share}.`
    return made(sentence, slices, "Patients", "Share of this step")
  }
  if (kind === "lapsed") {
    const cutoff = addMonths(range.end, -6)
    const history = byPatient(rows)
    const people = [...history.values()].filter((visits) => {
      if (visits.length < 2) return false
      const first = visits.find((visit) => visit.isFirstVisit) ?? visits[0]
      const last = visits[visits.length - 1]
      return inRange(first.firstVisitDate, range) && last.date < cutoff && first.service === key
    })
    const slices = moneySlices(people.flat(), (row) => row.service)
    const sentence = !people.length || !slices[0]
      ? "No lapsed repeat patients in this group."
      : `${formatCount(people.length)} lapsed repeat patients started with ${key}. ${slices[0].label} is ${slices[0].share} of what they have spent.`
    return made(sentence, slices, "Revenue", "Share · appointments")
  }
  if (kind === "clinician") {
    const matched = current.filter((row) => row.clinician === key)
    const slices = moneySlices(matched, (row) => displayType(row.type))
    return made(leadSentence(key, matched, slices), slices, "Revenue", "Share · appointments")
  }
  if (kind === "site" || kind === "payer") {
    const matched = current.filter((row) => (kind === "site" ? row.site : row.payer) === key)
    const slices = moneySlices(matched, (row) => row.service)
    return made(leadSentence(key, matched, slices), slices, "Revenue", "Share · appointments")
  }
  if (kind === "weekday") {
    const index = WEEKDAYS.indexOf(key)
    const matched = current.filter((row) => weekdayIndex(row.date) === index)
    const slices = moneySlices(matched, (row) => row.service)
    return made(leadSentence(key, matched, slices), slices, "Revenue", "Share · appointments")
  }
  if (kind === "uninvoiced") {
    const matched = missingVisits(rows, range).filter((row) => row.service === key)
    const map = new Map<string, { visits: number; estimated: number }>()
    for (const row of matched) {
      const type = displayType(row.type)
      const item = map.get(type) ?? { visits: 0, estimated: 0 }
      item.visits += 1
      item.estimated += invoicedMedian(rows, row.type)
      map.set(type, item)
    }
    const total = [...map.values()].reduce((sum, item) => sum + item.estimated, 0)
    const slices = [...map.entries()]
      .sort((a, b) => b[1].estimated - a[1].estimated || a[0].localeCompare(b[0]))
      .map(([type, item]) => ({
        label: type,
        value: formatExactMoney(item.estimated),
        share: `${formatCount(item.visits)} visits · ${shareOf(item.estimated, total)}`,
        amount: item.estimated,
      }))
    const sentence = !slices.length
      ? "No unmatched invoices in this service."
      : `${key} has ${formatCount(matched.length)} unmatched visits, estimated ${formatExactMoney(total)}. ${slices[0].label} is the largest type, ${slices[0].share}.`
    return made(sentence, slices, "Estimated value", "Visits · share")
  }
  return null
}
