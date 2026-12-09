export const SERVICE_LINES = [
  "Physiotherapy",
  "Paediatrics",
  "NIPT screening",
  "Maternity packages",
  "Surgery & deliveries",
  "Pregnancy scans & obstetrics",
  "Dietetics",
  "GP & health packages",
  "Diagnostic ultrasound",
  "Pathology & other",
  "Gynaecology",
] as const

export type ServiceLine = (typeof SERVICE_LINES)[number]

export type Range = { start: string; end: string }

export type Channel = "Remote" | "In person"
export type VisitKind = "Initial" | "Follow-up" | ""

export type Visit = {
  date: string
  month: string
  patientId: string
  type: string
  clinician: string
  site: string
  payer: string
  status: string
  revenue: number
  basis: string
  service: ServiceLine
  order: number
  isFirstVisit: boolean
  firstVisitDate: string
  /** Fee-page treatment. Insured, remote and deposit wording is removed before matching. */
  treatment: string
  channel: Channel
  visitKind: VisitKind
  /** False for hospital operations, pathology add-ons, and anything with no fee-page row. */
  listed: boolean
  fee: number | null
}

export type PriceItem = { name: string; price: number; section: string; notes: string }

export type Dataset = {
  visits: Visit[]
  prices: Map<string, number>
  priceItems: PriceItem[]
  minDate: string
  maxDate: string
}

const PREGNANCY_KEYS = ["viability", "growth", "anomaly", "nuchal", "cervical", "4d", "obstetric", "package scan", "recurrent miscarriage"]

export function serviceLine(type: string): ServiceLine {
  const name = type.toLowerCase()
  if (name.includes("physio")) return "Physiotherapy"
  if (name.includes("paediatric")) return "Paediatrics"
  if (name.includes("nipt")) return "NIPT screening"
  if (name.includes("maternity")) return "Maternity packages"
  if (name.includes("portland")) return "Surgery & deliveries"
  if (name.includes("gynaecology") && name.includes("obstetric")) return "Gynaecology"
  if (PREGNANCY_KEYS.some((key) => name.includes(key))) return "Pregnancy scans & obstetrics"
  if (name.includes("dietitian")) return "Dietetics"
  if (name.startsWith("package") || name.includes("gp ")) return "GP & health packages"
  if (name.startsWith("ultrasound")) return "Diagnostic ultrasound"
  if (name.includes("blood") || name.includes("meet")) return "Pathology & other"
  return "Gynaecology"
}

export type EntryGroup = { id: string; label: string; match: (type: string) => boolean }

export const ENTRY_GROUPS: EntryGroup[] = [
  { id: "gynae-initial", label: "Gynaecology consultation", match: (type) => isGynaeInitial(type) },
  { id: "gynae-scan", label: "Consult and ultrasound", match: (type) => /consultation and ultrasound/i.test(bareType(type)) },
  {
    id: "early",
    label: "Early pregnancy scans",
    match: (type) => type === "Ultrasound: Viability Scan (with Consultant) (deposit)" || type === "Ultrasound: Viability Scan (with Specialty Doctor) (deposit)",
  },
  { id: "obs", label: "Obstetrics consultation", match: (type) => type === "Obstetrics Consultation +/- pregnancy scan (deposit)" },
  { id: "paed", label: "Paediatric initial", match: (type) => /paediatric/i.test(type) && !/follow/i.test(type) },
  { id: "gp", label: "GP consultation", match: (type) => /gp initial consultation/i.test(type) },
  {
    id: "physio",
    label: "Physiotherapy initial",
    match: (type) => type === "Physiotherapy Initial Appointment" || type === "Physiotherapy Initial Appointment (Belgravia)",
  },
  { id: "nipt", label: "NIPT tests", match: (type) => type.toLowerCase().includes("nipt") },
]

export function isGynaeInitial(type: string): boolean {
  const name = bareType(type)
  return name.includes("gynaecology") && name.includes("initial")
}

export function isJourneyStart(type: string): boolean {
  return (
    type === "Ultrasound: Viability Scan (with Consultant) (deposit)" ||
    type === "Ultrasound: Viability Scan (with Specialty Doctor) (deposit)" ||
    type === "Obstetrics Consultation +/- pregnancy scan (deposit)" ||
    type === "Ultrasound: Nuchal translucency Scan (deposit)"
  )
}

export function normaliseName(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim()
}

export function displayType(type: string): string {
  return type.replace(/\s*\(deposit\)\s*$/i, "").replace(/\s+/g, " ").trim()
}

/** Appointment type with payer, channel and booking-template words removed. */
export function bareType(type: string): string {
  return type
    .replace(/\s*\(deposit\)/gi, "")
    .replace(/\binsured\b/gi, "")
    .replace(/\bremote\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

export function channelOf(type: string): Channel {
  return /remote/i.test(type) ? "Remote" : "In person"
}

export type Classified = { treatment: string; visitKind: VisitKind; listed: boolean }

/** Fee-page treatment for one appointment type. `firstPhysio` splits the insured physio type that covers both visits. */
export function classifyType(type: string, firstPhysio = false): Classified {
  const name = bareType(type)
  const found = (treatment: string, visitKind: VisitKind = "", listed = true): Classified => ({ treatment, visitKind, listed })
  if (name.includes("portland")) return found("Hospital operation / delivery", "", false)
  if (name.includes("blood test") || name.includes("pathology")) return found("Pathology add-on", "", false)
  if (name.includes("maternity")) return found("Maternity Care Package")
  if (name.includes("lletz")) return found("LLETZ Surgery")
  if (name.includes("follicular")) return found("Follicular Tracking Scan with review")
  if (name.includes("implant") && name.includes("removal")) return found("Consultation and implant removal")
  if (name.includes("implant")) return found("Consultation and implant fitting")
  if (name.includes("coil removal")) return found("Consultation, ultrasound and coil removal")
  if (name.includes("hormonal coil")) return found("Consultation, ultrasound and hormonal coil fitting")
  if (name.includes("copper coil")) return found("Consultation, ultrasound and copper coil fitting")
  if (name.includes("colposcopy")) return found("Consultation and colposcopy")
  if (name.includes("consultation and ultrasound") || name.includes("cons ultrasound") || (name.includes("consultation ultrasound") && name.includes("coil") === false && name.includes("gynaecology"))) return found("Combined Consultation and Ultrasound")
  if (name.includes("paediatric")) return found("Paediatric Consultation", name.includes("follow") ? "Follow-up" : "Initial")
  if (name.includes("physio")) {
    if (name.includes("mummy")) return found("Mummy MOT (75 min)")
    if (name.includes("baby") || name.includes("child")) return found("Baby/Child MOT (60 min)")
    if (name.includes("initial/")) return firstPhysio ? found("Initial Consultation (60 min)", "Initial") : found("Follow-up Consultation (45 min)", "Follow-up")
    if (name.includes("follow")) return found("Follow-up Consultation (45 min)", "Follow-up")
    return found("Initial Consultation (60 min)", "Initial")
  }
  if (name.includes("consultation gynaecology")) return found("Follow Up Gynaecology Consultation", "Follow-up")
  if (name.includes("obstetric")) return found("Obstetrics (Pregnancy) Consultation")
  if (name.includes("follow up") && (name.includes("gynaecology") || name === "follow up consultation")) return found("Follow Up Gynaecology Consultation", "Follow-up")
  if (name.includes("gynaecology") && name.includes("initial")) return found("Gynaecology Consultation", "Initial")
  if (name.includes("viability") && (name.includes("specialty") || name.includes("sonographer"))) return found("Early Pregnancy/Viability Scan (with Sonographer)")
  if (name.includes("viability")) return found("Early Pregnancy/Viability Scan (with Consultant)")
  if (name.includes("growth") && (name.includes("specialty") || name.includes("sonographer"))) return found("Growth Scan (with Sonographer)")
  if (name.includes("growth")) return found("Growth Scan (with Consultant)")
  if (name.includes("nuchal")) return found("Nuchal Translucency Scan")
  if (name.includes("anomaly")) return found("Anomaly Scan")
  if (name.includes("cervical")) return found("Cervical Length Scan")
  if (name.includes("package scan") && name.includes("sonographer")) return found("Pregnancy Scan Package (with Sonographer)")
  if (name.includes("package scan")) return found("Pregnancy Scan Package (with Consultant)")
  if (name.includes("gynaecology scan") || (name.includes("gynaecology") && name.includes("ultrasound") && !name.includes("consultation"))) return found("Gynaecology Ultrasound")
  if (name.includes("both breast")) return found("Breast Ultrasound (both)")
  if (name.includes("single breast")) return found("Breast Ultrasound (single)")
  if (name.includes("abdominal")) return found("Abdominal Ultrasound")
  if (name.includes("kidney")) return found("Kidney Ultrasound")
  if (name.includes("thyroid")) return found("Thyroid Ultrasound")
  if (name.includes("testic")) return found("Testicular Ultrasound")
  if (name.includes("vascular")) return found("Vascular Ultrasound (small bumps)")
  if (name.includes("hip")) return found("Hip Ultrasound (up to 6 months)")
  if (name.includes("microdeletion")) return found("Panorama full microdeletion")
  if (name.includes("di-george") || name.includes("digeorge") || name.includes("22q")) return found("Panorama + 22q DiGeorge")
  if (name.includes("illumina")) return found("Illumina Test")
  if (name.includes("vistara")) return found("Vistara Test")
  if (name.includes("horizon")) return found("Horizon")
  if (name.includes("premium")) return found("Premium Package (initial + 3 follow-ups)")
  if (name.includes("six month")) return found("Six Months Weight Loss Package")
  if (name.includes("3 month") || name.includes("three month")) return found("Three Months Weight Loss Package")
  if (name.includes("dietitian") || name.includes("nutrition")) {
    if (name.includes("meet")) return found(displayType(type), "", false)
    if (name.includes("follow")) return found("Follow-up Consultation")
    return found("Initial Consultation")
  }
  if (name.includes("gp ") || name.startsWith("gp")) return found("GP Consultation", name.includes("follow") ? "Follow-up" : "Initial")
  if (name.includes("well-woman") || name.includes("well woman")) return found("Well-Woman Package")
  if (name.includes("well-man") || name.includes("well man")) return found("Well-Man Package")
  if (name.includes("hpv")) return found("HPV / STD Package")
  if (/\bfemale\b/.test(name) && name.includes("fertility")) return found("Female Fertility Package")
  if (/\bmale\b/.test(name) && name.includes("fertility")) return found("Male Fertility Package")
  if (name.includes("sexual health") && name.includes("women")) return found("Sexual Health Package for Women")
  if (name.includes("sexual health") && name.includes("men")) return found("Sexual Health Package for Men")
  if (name.includes("menopause")) return found("Menopause Package")
  if (name.includes("asthma")) return found("Asthma Review Package")
  if (name.includes("erectile")) return found("Erectile Dysfunction Package")
  if (name.includes("breast screening")) return found("Breast Screening Package")
  if (name.includes("miscarriage 2") || name.includes("second trimester")) return found("Recurrent Miscarriage Package 2")
  if (name.includes("miscarriage")) return found("Recurrent Miscarriage Package 1")
  if (name.includes("4d")) return found(displayType(type), "", false)
  if (name.includes("meet")) return found(displayType(type), "", false)
  if (name.includes("gynaecology")) return found("Gynaecology Consultation")
  return found(displayType(type), "", false)
}

/** Closest Horizon panel. Invoices under £150 are deposits and stay on Horizon 27. */
export function horizonTreatment(revenue: number, items: PriceItem[]): string | null {
  const panels = items.filter((item) => normaliseName(item.name).startsWith("horizon"))
  if (!panels.length) return null
  if (revenue < 150) return panels.find((item) => item.name.includes("27"))?.name ?? panels[0].name
  let best = panels[0]
  let gap = Math.abs(revenue - best.price)
  for (const item of panels.slice(1)) {
    const diff = Math.abs(revenue - item.price)
    if (diff < gap) {
      best = item
      gap = diff
    }
  }
  return best.name
}

export function feeFor(treatment: string, items: PriceItem[]): number | null {
  if (treatment === "Maternity Care Package") return null
  const match = items.find((item) => normaliseName(item.name) === normaliseName(treatment))
  return match ? match.price : null
}

export function listPriceKey(type: string): string | null {
  const found = classifyType(type)
  return found.listed && found.treatment !== "Horizon" && found.treatment !== "Maternity Care Package" ? found.treatment : null
}

export function listPrice(type: string, prices: Map<string, number>): number | null {
  const key = listPriceKey(type)
  if (!key) return null
  const price = prices.get(normaliseName(key))
  return price == null ? null : price
}

export function applyTreatments(visits: Visit[], items: PriceItem[]): Visit[] {
  const firstPhysio = new Map<string, { date: string; order: number }>()
  for (const visit of visits) {
    if (!visit.type.toLowerCase().includes("physio")) continue
    const current = firstPhysio.get(visit.patientId)
    if (!current || visit.date < current.date || (visit.date === current.date && visit.order < current.order)) {
      firstPhysio.set(visit.patientId, { date: visit.date, order: visit.order })
    }
  }
  return visits.map((visit) => {
    const first = firstPhysio.get(visit.patientId)
    const classified = classifyType(visit.type, first?.order === visit.order)
    let treatment = classified.treatment
    let listed = classified.listed
    if (treatment === "Horizon") {
      const panel = horizonTreatment(visit.revenue, items)
      treatment = panel ?? "Horizon"
      listed = panel != null
    }
    const fee = listed ? feeFor(treatment, items) : null
    return { ...visit, treatment, channel: channelOf(visit.type), visitKind: classified.visitKind, listed, fee }
  })
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1))
  const last = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate()
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), Math.min(day, last))).toISOString().slice(0, 10)
}

export function daysInclusive(start: string, end: string): number {
  const from = Date.parse(`${start}T00:00:00Z`)
  const to = Date.parse(`${end}T00:00:00Z`)
  return Math.round((to - from) / 86400000) + 1
}

export function previousRange(range: Range): Range {
  const end = addDays(range.start, -1)
  const days = daysInclusive(range.start, range.end)
  return { start: addDays(end, -(days - 1)), end }
}

/** N calendar months ending on the latest date in the data. */
export function lastMonths(maxDate: string, months: number): Range {
  const [year, month] = maxDate.split("-").map(Number)
  const start = new Date(Date.UTC(year, month - 1 - (months - 1), 1)).toISOString().slice(0, 10)
  return { start, end: maxDate }
}

export function inRange(date: string, range: Range): boolean {
  return date >= range.start && date <= range.end
}

/** Clinic sites, largest first. */
export function clinicSites(rows: Visit[]): string[] {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.site, (counts.get(row.site) ?? 0) + 1)
  return [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b))
}

export function monthsBetween(start: string, end: string): string[] {
  const months: string[] = []
  let cursor = start.slice(0, 7)
  const last = end.slice(0, 7)
  while (cursor <= last) {
    months.push(cursor)
    const [year, month] = cursor.split("-").map(Number)
    cursor = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7)
  }
  return months
}

export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function formatRange(range: Range): string {
  const format = (iso: string) => {
    const [year, month, day] = iso.split("-").map(Number)
    const name = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]
    return `${day} ${name} ${year}`
  }
  return `${format(range.start)} – ${format(range.end)}`
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits
  const sign = value < 0 ? -1 : 1
  return (sign * Math.round(Math.abs(value) * factor)) / factor
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Visits that were invoiced and were not a no-charge appointment. */
export function invoicedVisits(visits: Visit[]): Visit[] {
  return visits.filter((visit) => visit.basis !== "No invoice found" && visit.payer !== "No charge")
}

/** Overall, self-pay, and insured averages for the bill column. */
export function billParts(visits: Visit[]): { visits: number; revenue: number; selfPay: number | null; insured: number | null } {
  const billed = invoicedVisits(visits)
  const sum = (list: Visit[]) => list.reduce((total, visit) => total + visit.revenue, 0)
  const average = (list: Visit[]) => (list.length ? sum(list) / list.length : null)
  return {
    visits: billed.length,
    revenue: sum(billed),
    selfPay: average(billed.filter((visit) => visit.payer === "Self-pay")),
    insured: average(billed.filter((visit) => visit.payer === "Insured")),
  }
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  const source = text.replace(/^\uFEFF/, "")
  for (let index = 0; index < source.length; index++) {
    const character = source[index]
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          cell += '"'
          index += 1
        } else quoted = false
      } else cell += character
    } else if (character === '"') quoted = true
    else if (character === ",") {
      row.push(cell)
      cell = ""
    } else if (character === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else if (character !== "\r") cell += character
  }
  if (cell.length || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((line) => line.some((value) => value.trim() !== ""))
}

export function parseMoney(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, "")
  if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === "-.") return 0
  const amount = Number(cleaned)
  return Number.isFinite(amount) ? amount : 0
}

export function parseDate(value: string): string | null {
  const text = value.trim()
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const uk = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/)
  if (uk) return `${uk[3]}-${uk[2].padStart(2, "0")}-${uk[1].padStart(2, "0")}`
  if (/^\d+(\.\d+)?$/.test(text)) {
    const serial = Math.round(Number(text))
    if (serial > 20000 && serial < 80000) return new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 10)
  }
  return null
}

function headerToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}

function columnIndex(headers: string[], accept: (header: string) => boolean): number {
  return headers.findIndex((header) => accept(headerToken(header)))
}

export function loadPriceItems(text: string): PriceItem[] {
  const table = parseCsv(text)
  if (!table.length) return []
  const nameIndex = columnIndex(table[0], (header) => header === "treatment" || header.includes("name") || header.includes("appointment"))
  const priceIndex = columnIndex(table[0], (header) => header.includes("price") || header.includes("amount"))
  const sectionIndex = columnIndex(table[0], (header) => header === "section")
  const notesIndex = columnIndex(table[0], (header) => header === "notes")
  if (nameIndex < 0 || priceIndex < 0) throw new Error("Price list needs a name column and a price column.")
  console.info(`[gg] Price list columns: "${table[0][nameIndex]}" → name, "${table[0][priceIndex]}" → price`)
  const items: PriceItem[] = []
  for (const row of table.slice(1)) {
    const name = (row[nameIndex] ?? "").trim()
    if (!name) continue
    items.push({
      name,
      price: parseMoney(row[priceIndex] ?? ""),
      section: sectionIndex < 0 ? "" : (row[sectionIndex] ?? "").trim(),
      notes: notesIndex < 0 ? "" : (row[notesIndex] ?? "").trim(),
    })
  }
  return items
}

export function loadPriceList(text: string): Map<string, number> {
  const prices = new Map<string, number>()
  for (const item of loadPriceItems(text)) prices.set(normaliseName(item.name), item.price)
  return prices
}

export function loadVisits(text: string): Visit[] {
  const table = parseCsv(text)
  if (!table.length) return []
  const headers = table[0]
  const index = {
    date: columnIndex(headers, (header) => header.includes("date")),
    patient: columnIndex(headers, (header) => header.includes("patient")),
    type: columnIndex(headers, (header) => header.includes("type")),
    clinician: columnIndex(headers, (header) => header.includes("clinician")),
    site: columnIndex(headers, (header) => header.includes("site")),
    payer: columnIndex(headers, (header) => header.includes("payer")),
    status: columnIndex(headers, (header) => header.includes("status")),
    amount: columnIndex(headers, (header) => header.includes("amount") || header.includes("transaction")),
    basis: columnIndex(headers, (header) => header.includes("basis")),
  }
  const missing = Object.entries(index).filter(([, value]) => value < 0).map(([key]) => key)
  if (missing.length) throw new Error(`Appointments file is missing columns: ${missing.join(", ")}`)
  console.info(`[gg] Appointment columns: ${Object.entries(index).map(([key, value]) => `${headers[value]} → ${key}`).join("; ")}`)

  const raw: Omit<Visit, "isFirstVisit" | "firstVisitDate" | "month" | "service" | "treatment" | "channel" | "visitKind" | "listed" | "fee">[] = []
  for (const row of table.slice(1)) {
    const date = parseDate(row[index.date] ?? "")
    const patientId = (row[index.patient] ?? "").trim()
    if (!date || !patientId) continue
    raw.push({
      date,
      patientId,
      type: (row[index.type] ?? "").trim(),
      clinician: (row[index.clinician] ?? "").trim() || "Not recorded",
      site: (row[index.site] ?? "").trim() || "Not recorded",
      payer: (row[index.payer] ?? "").trim() || "Not specified",
      status: (row[index.status] ?? "").trim(),
      revenue: parseMoney(row[index.amount] ?? ""),
      basis: (row[index.basis] ?? "").trim() || "No invoice found",
      order: raw.length,
    })
  }

  const first = new Map<string, { date: string; order: number }>()
  for (const row of raw) {
    const current = first.get(row.patientId)
    if (!current || row.date < current.date || (row.date === current.date && row.order < current.order)) {
      first.set(row.patientId, { date: row.date, order: row.order })
    }
  }

  return raw.map((row) => {
    const start = first.get(row.patientId)!
    return {
      ...row,
      month: row.date.slice(0, 7),
      service: serviceLine(row.type),
      firstVisitDate: start.date,
      isFirstVisit: row.date === start.date && row.order === start.order,
      treatment: "",
      channel: "In person",
      visitKind: "",
      listed: false,
      fee: null,
    }
  })
}

export function buildDataset(appointmentsCsv: string, priceListCsv: string): Dataset {
  const priceItems = loadPriceItems(priceListCsv)
  const visits = applyTreatments(loadVisits(appointmentsCsv), priceItems)
  const dates = visits.map((visit) => visit.date).sort()
  const prices = new Map<string, number>()
  for (const item of priceItems) prices.set(normaliseName(item.name), item.price)
  return {
    visits,
    prices,
    priceItems,
    minDate: dates[0] ?? "",
    maxDate: dates[dates.length - 1] ?? "",
  }
}
