import csvText from "../../data/Creeds_Master_Sales_Lines_2024-01-01_to_2026-09-30.csv?raw"
import reconciliationText from "../../data/Invoice_Reconciliation.csv?raw"
import { displayCustomer, displayProduct } from "../lib/money"

export const FINANCE_RE =
  /FINANC|LEASING|CLOSE BROTHERS|INVESTEC|NOVUNA|SIEMENS|LOMBARD|QUANTUM FUNDING/i
export const YTD_MONTH = 9
export const BIG_INVOICE = 20_000
export const AS_OF = Date.UTC(2026, 8, 30)
export const VALUE_FROM = Date.UTC(2024, 9, 1)
const ATTACH_DAYS = 365
const ATTACH_CUTOFF = Date.UTC(2025, 8, 30)
const DAY_MS = 86_400_000
const CPI_BY_YEAR: Record<number, number> = { 2024: 100, 2025: 103.4, 2026: 107 }

export type YearCompare = "overall" | "2026-2025" | "2026-2024" | "2025-2024" | "2025-2024-full"
export type TabId = "story" | "overview" | "quality" | "customers" | "products" | "equipment"

export type InvoiceSize = "all" | "big" | "small"

export type Filters = {
  compare: YearCompare
  invoiceSize: InvoiceSize
  includeFinance: boolean
  includeInterfood: boolean
}

export const DEFAULT_FILTERS: Filters = {
  compare: "2026-2025",
  invoiceSize: "all",
  includeFinance: true,
  // The blueprint headline (£1,377,867, +9% run-rate) includes the £11,918 of Interfood sales.
  includeInterfood: true,
}

export type SalesLine = {
  invoiceNumber: string
  invoiceDate: string
  dateUtc: number
  year: number
  month: number
  accountRef: string
  customerName: string
  lineType: string
  docType: string
  registerType: string
  productCode: string
  description: string
  quantity: number
  unitPrice: number
  netAmount: number
  estimated: boolean
  isConsumable: boolean
  isEquipment: boolean
  isFinance: boolean
  isPureFinance: boolean
  isInterfood: boolean
  isBig: boolean
}

export type Trust = {
  invoices: number
  within5pShare: number
  estimatedShare: number
}

export type LapsedOrder = {
  date: string
  items: string
  net: number
}

export type LapsedProduct = {
  name: string
  units: number
  orders: number
  unitsAtOnce: number
  revenue: number
  intervalDays: number | null
  lastDate: string
}

export type LapsedRow = {
  accountRef: string
  name: string
  lastDate: string
  gapDays: number
  silentDays: number
  overdue: number
  orders: number
  valuePerYear: number
  usuallyBuys: string
  products: LapsedProduct[]
  history: LapsedOrder[]
}

export type YearSales = {
  year: number
  total: number
  runRate: number
  big: number
  bigCount: number
  consumables: number
  equipment: number
  customers: number
  orders: number
  aov: number
  everydayOrders: number
  everydayAov: number
  ordersPerCustomer: number
  spendPerCustomer: number
  top1Share: number | null
  top10Share: number | null
  top1Name: string
  finance: number
  financeFull: number
  creditRate: number
}

export type BridgeStepId = "prior" | "lost" | "down" | "up" | "new" | "other" | "latest"

export type BridgeStep = {
  id: BridgeStepId
  name: string
  customers: number
  delta: number
  base: number
  height: number
  kind: "total" | "down" | "up"
}

export type BridgeCustomer = {
  accountRef: string
  name: string
  prior: number
  latest: number
  delta: number
  priorInvoices: number
  latestInvoices: number
  priorUnits: number
  latestUnits: number
}

export type BridgeProduct = {
  name: string
  units: number
  net: number
  invoices: number
  lastDate: string
}

export type BigInvoiceRow = {
  invoiceNumber: string
  date: string
  dateUtc: number
  customer: string
  accountRef: string
  mainItem: string
  net: number
  finance: boolean
  ordersNextYear: number | null
  cameBack: boolean | null
  largestLater: number | null
  laterNets: number[]
}

/** Yes: another invoice followed. No: a full year passed with none. Soon: the year is not over yet. */
export function orderedAgain(row: BigInvoiceRow): "yes" | "no" | "soon" | "na" {
  if (row.net < 0 || row.cameBack == null) return "na"
  if (row.cameBack) return "yes"
  if (row.dateUtc + 365 * 86_400_000 > AS_OF) return "soon"
  return "no"
}

export type ProductRow = {
  code: string
  description: string
  list: Record<number, number | null>
  realised: Record<number, number | null>
  units: Record<number, number>
  revenue: number
  listChange: number | null
  realisedChange: number | null
  unitsChange: number | null
  kind: "Machine" | "Sundry"
}

export type MachineCompanion = {
  name: string
  units: number
  invoices: number
  net: number
}

export type MachineBuyer = {
  accountRef: string
  name: string
  firstDate: string
  firstUtc: number
  machine: string
  machineCode: string
  machineNet: number
  daysSince: number
  attached: boolean
  spendAfter: number
  companion: string
  companionUnits: number
  companionScope: "machine" | "type" | "none"
  companions: MachineCompanion[]
}

export type AccountProduct = {
  rank: number
  name: string
  units: number
  net: number
  invoices: number
}

export type PeriodSales = {
  total: number
  runRate: number
  big: number
  bigCount: number
  customers: number
  orders: number
  aov: number
  everydayOrders: number
  everydayAov: number
  top10Share: number | null
  top1Name: string
  finance: number
  creditRate: number
}

export type DashboardModel = {
  focus: number
  base: number
  overall: boolean
  throughMonth: number
  monthsLabel: string
  span: string
  period: PeriodSales
  years: YearSales[]
  chartYears: YearSales[]
  focusYear: YearSales
  baseYear: YearSales
  year2024: YearSales
  rolling: { month: string; label: string; value: number; vsPeak: number | null }[]
  peakRolling: number
  peakLabel: string
  endRolling: number
  lapsed: LapsedRow[]
  lapsedValue: number
  attach: {
    buyers: number
    hits: number
    rate: number | null
    averageSpend: number
    perYear: number
    upsideAt75: number
  }
  activeCustomers: { year: number; customers: number }[]
  bridge: BridgeStep[]
  bridgeCustomers: BridgeCustomer[]
  bridgePriorProducts: Map<string, BridgeProduct[]>
  bridgeLatestProducts: Map<string, BridgeProduct[]>
  bridgePriorLabel: string
  bridgeLatestLabel: string
  bridgePriorYear: number
  bridgeLatestYear: number
  prior12: number
  latest12: number
  lostCustomers: number
  lostValue: number
  wonCustomers: number
  wonValue: number
  monthly: {
    label: string
    tick: string
    runRate: number
    big: number
    average: number | null
    bigDetail: string
  }[]
  customerChange: { name: string; change: number; before: number; after: number; kind: "gain" | "fall" | "other"; pureFinance: boolean }[]
  quarters: { label: string; quarter: number; runRate: number; big: number; total: number }[]
  bigInvoices: BigInvoiceRow[]
  accountProducts: Map<string, AccountProduct[]>
  directComeback: number | null
  bigFollowUp: {
    count: number
    financeShare: number | null
    eligible: number
    returned: number
    comeback: number | null
    medianLater: number | null
    repeatBigShare: number | null
  }
  newCustomers: { label: string; count: number }[]
  products: ProductRow[]
  catalogue: ProductRow[]
  priceIndex: { year: number; list: number | null; realised: number | null; cpi: number }[]
  listUnchangedShare: number | null
  discounts: { year: number; rate: number | null }[]
  equipmentMix: { year: number; category: string; value: number }[]
  equipmentCategories: string[]
  suppliers: { name: string; value: number; share: number }[]
  buyers: MachineBuyer[]
  financeFull: { year: number; full: number; ytd: number }[]
  q4Gap: number
}

let cachedLines: SalesLine[] | null = null
let cachedTrust: Trust | null = null

export function loadLines(): SalesLine[] {
  if (cachedLines) return cachedLines
  const records = parseCsv(csvText)
  const draft = records.map(toLine)
  const financeInvoices = new Set<string>()
  const accountInvoices = new Map<string, Set<string>>()
  for (const line of draft) {
    if (FINANCE_RE.test(line.customerName)) financeInvoices.add(line.invoiceNumber)
    if (!line.accountRef) continue
    const invoices = accountInvoices.get(line.accountRef) ?? new Set<string>()
    invoices.add(line.invoiceNumber)
    accountInvoices.set(line.accountRef, invoices)
  }
  const pureFinance = new Set<string>()
  for (const [account, invoices] of accountInvoices) {
    if ([...invoices].every((invoice) => financeInvoices.has(invoice))) pureFinance.add(account)
  }
  const invoiceNet = new Map<string, number>()
  for (const line of draft) invoiceNet.set(line.invoiceNumber, (invoiceNet.get(line.invoiceNumber) ?? 0) + line.netAmount)
  const big = new Set<string>()
  for (const [invoice, net] of invoiceNet) {
    if (Math.abs(net) >= BIG_INVOICE) big.add(invoice)
  }
  cachedLines = draft.map((line) => ({
    ...line,
    isFinance: financeInvoices.has(line.invoiceNumber),
    isPureFinance: line.accountRef ? pureFinance.has(line.accountRef) : false,
    isBig: big.has(line.invoiceNumber),
  }))
  return cachedLines
}

export function loadTrust(): Trust {
  if (cachedTrust) return cachedTrust
  const rows = parseCsv(reconciliationText)
  let within = 0
  for (const row of rows) {
    if (Math.abs(Number(row.difference) || 0) <= 0.05) within += 1
  }
  const lines = loadLines()
  let estimated = 0
  let total = 0
  for (const line of lines) {
    total += line.netAmount
    if (line.estimated) estimated += line.netAmount
  }
  cachedTrust = {
    invoices: rows.length,
    within5pShare: rows.length ? within / rows.length : 0,
    estimatedShare: total ? estimated / total : 0,
  }
  return cachedTrust
}

export const SPAN = "Jan 2024 – Sep 2026"

export function comparePair(compare: YearCompare): { focus: number; base: number; overall: boolean; throughMonth: number } {
  if (compare === "overall") return { focus: 2026, base: 2024, overall: true, throughMonth: YTD_MONTH }
  if (compare === "2026-2024") return { focus: 2026, base: 2024, overall: false, throughMonth: YTD_MONTH }
  if (compare === "2025-2024") return { focus: 2025, base: 2024, overall: false, throughMonth: YTD_MONTH }
  if (compare === "2025-2024-full") return { focus: 2025, base: 2024, overall: false, throughMonth: 12 }
  return { focus: 2026, base: 2025, overall: false, throughMonth: YTD_MONTH }
}

export function inFocusPeriod(date: string, focus: number, overall: boolean, throughMonth = YTD_MONTH): boolean {
  if (overall) return true
  const [year, month] = date.split("-").map(Number)
  return year === focus && month <= throughMonth
}

export function compareWindow(compare: YearCompare): string {
  if (compare === "overall") return SPAN
  if (compare === "2026-2024") return "Jan 2026 – Sep 2026 vs Jan 2024 – Sep 2024"
  if (compare === "2025-2024") return "Jan 2025 – Sep 2025 vs Jan 2024 – Sep 2024"
  if (compare === "2025-2024-full") return "Jan 2025 – Dec 2025 vs Jan 2024 – Dec 2024"
  return "Jan 2026 – Sep 2026 vs Jan 2025 – Sep 2025"
}

export function buildModel(lines: SalesLine[], filters: Filters): DashboardModel {
  const { focus, base, overall, throughMonth } = comparePair(filters.compare)
  const monthsLabel = throughMonth >= 12 ? "Jan–Dec" : "Jan–Sep"
  const shown = lines.filter((line) => passes(line, filters))
  const names = latestNames(shown.length ? shown : lines)
  const matched = shown.filter((line) => line.month <= throughMonth)
  const compareYears = throughMonth >= 12 ? [2024, 2025] : [2024, 2025, 2026]
  const years = compareYears.map((year) => yearSales(matched, throughMonth >= 12 ? matched : shown, year, names))
  const chartYears = throughMonth >= 12 ? years : [2024, 2025, 2026].map((year) => yearSales(shown, shown, year, names))
  const byYear = new Map(years.map((year) => [year.year, year]))
  const focusYear = byYear.get(focus)!
  const baseYear = byYear.get(base)!
  const year2024 = byYear.get(2024)!
  const period = periodSales(shown, names)

  const consumables = shown.filter((line) => line.isConsumable && !line.isFinance)
  const rolling = rollingConsumables(consumables)
  const peak = rolling.reduce((best, point) => (point.value > best.value ? point : best), rolling[0])
  const end = rolling[rolling.length - 1]

  const lapsed = lapsedCustomers(consumables, names)
  const attach = attachStats(shown.filter((line) => !line.isFinance))
  const bridgePack = customerBridge(consumables, filters.compare, names)
  const activeCustomers = compareYears.map((year) => ({
    year,
    customers: distinct(consumables.filter((line) => line.year === year && line.month <= throughMonth)),
  }))

  const monthly = monthlySplit(shown)
  const customerChange = accountChanges(matched, focus, base, names)
  const quarters = quarterly(shown)
  const bigInvoices = bigRegister(shown, names)
  const accountProducts = accountCatalogue(shown)
  const directComeback = comebackRate(bigInvoices)
  const newCustomers = newCustomerQuarters(consumables)
  const productYears = overall ? [2024, 2025, 2026] : [base, focus].sort((a, b) => a - b)
  const productPack = productStats(shown.filter((line) => line.isConsumable), productYears, base, focus, throughMonth)
  const catalogue = productCatalogue(shown.filter((line) => line.isConsumable || line.isEquipment), productYears, base, focus, throughMonth)
  const equipmentLines = shown.filter((line) => line.isEquipment)
  const mix = equipmentMix(equipmentLines)
  const suppliers = supplierShares(equipmentLines)
  const buyers = machineBuyers(shown.filter((line) => !line.isFinance), names)
  const financeFull = compareYears.map((year) => ({
    year,
    full: sum(shown.filter((line) => line.isFinance && line.year === year)),
    ytd: sum(shown.filter((line) => line.isFinance && line.year === year && line.month <= throughMonth)),
  }))
  const q4_24 = quarters.find((quarter) => quarter.label === "2024 Q4")?.total ?? 0
  const q4_25 = quarters.find((quarter) => quarter.label === "2025 Q4")?.total ?? 0

  return {
    focus,
    base,
    overall,
    throughMonth,
    monthsLabel,
    span: SPAN,
    period,
    years,
    chartYears,
    focusYear,
    baseYear,
    year2024,
    rolling: rolling.map((point) => ({
      ...point,
      vsPeak: peak.value ? (point.value - peak.value) / peak.value : null,
    })),
    peakRolling: peak?.value ?? 0,
    peakLabel: peak?.label ?? "",
    endRolling: end?.value ?? 0,
    lapsed,
    lapsedValue: lapsed.reduce((total, row) => total + row.valuePerYear, 0),
    attach,
    activeCustomers,
    bridge: bridgePack.steps,
    bridgeCustomers: bridgePack.customers,
    bridgePriorProducts: bridgePack.priorProducts,
    bridgeLatestProducts: bridgePack.latestProducts,
    bridgePriorLabel: bridgePack.priorLabel,
    bridgeLatestLabel: bridgePack.latestLabel,
    bridgePriorYear: bridgePack.priorYear,
    bridgeLatestYear: bridgePack.latestYear,
    prior12: bridgePack.prior,
    latest12: bridgePack.latest,
    lostCustomers: bridgePack.lostCustomers,
    lostValue: bridgePack.lostValue,
    wonCustomers: bridgePack.wonCustomers,
    wonValue: bridgePack.wonValue,
    monthly,
    customerChange,
    quarters,
    bigInvoices,
    accountProducts,
    directComeback,
    bigFollowUp: followUpStats(bigInvoices),
    newCustomers,
    products: productPack.rows,
    catalogue,
    priceIndex: productPack.index,
    listUnchangedShare: productPack.unchanged,
    discounts: productPack.discounts,
    equipmentMix: mix.rows,
    equipmentCategories: mix.categories,
    suppliers,
    buyers,
    financeFull,
    q4Gap: q4_24 - q4_25,
  }
}

function passes(line: SalesLine, filters: Filters): boolean {
  if (filters.invoiceSize === "big" && !line.isBig) return false
  if (filters.invoiceSize === "small" && line.isBig) return false
  if (!filters.includeFinance && line.isFinance) return false
  if (!filters.includeInterfood && line.isInterfood) return false
  return true
}

function orderStats(rows: SalesLine[]): { orders: number; everydayOrders: number; everydayNet: number } {
  const nets = new Map<string, number>()
  for (const line of rows) nets.set(line.invoiceNumber, (nets.get(line.invoiceNumber) ?? 0) + line.netAmount)
  let orders = 0
  let everydayOrders = 0
  let everydayNet = 0
  for (const net of nets.values()) {
    if (net <= 0) continue
    orders += 1
    if (net < BIG_INVOICE) {
      everydayOrders += 1
      everydayNet += net
    }
  }
  return { orders, everydayOrders, everydayNet }
}

function yearSales(ytd: SalesLine[], all: SalesLine[], year: number, names: Map<string, string>): YearSales {
  const rows = ytd.filter((line) => line.year === year)
  const total = sum(rows)
  const bigRows = rows.filter((line) => line.isBig)
  const big = sum(bigRows)
  const booked = orderStats(rows)
  const consumableRows = rows.filter((line) => line.isConsumable && !line.isFinance && line.accountRef)
  const customers = distinct(consumableRows)
  const invoices = new Set(consumableRows.map((line) => line.invoiceNumber)).size
  const consumablesNet = sum(consumableRows)
  const ranked = [...rankedAccounts(rows).entries()].sort((a, b) => b[1] - a[1])
  const full = all.filter((line) => line.year === year)
  const positive = sum(full.filter((line) => line.netAmount > 0))
  const credits = -sum(full.filter((line) => line.netAmount < 0))
  return {
    year,
    total,
    runRate: total - big,
    big,
    bigCount: new Set(bigRows.map((line) => line.invoiceNumber)).size,
    consumables: sum(rows.filter((line) => line.isConsumable && !line.isFinance)),
    equipment: sum(rows.filter((line) => line.isEquipment)),
    customers,
    orders: booked.orders,
    aov: booked.orders ? total / booked.orders : 0,
    everydayOrders: booked.everydayOrders,
    everydayAov: booked.everydayOrders ? booked.everydayNet / booked.everydayOrders : 0,
    ordersPerCustomer: customers ? invoices / customers : 0,
    spendPerCustomer: customers ? consumablesNet / customers : 0,
    top1Share: total && ranked.length ? ranked[0][1] / total : null,
    top10Share: total ? ranked.slice(0, 10).reduce((share, entry) => share + entry[1], 0) / total : null,
    top1Name: ranked.length ? names.get(ranked[0][0]) ?? ranked[0][0] : "",
    finance: sum(rows.filter((line) => line.isFinance)),
    financeFull: sum(full.filter((line) => line.isFinance)),
    creditRate: positive ? credits / positive : 0,
  }
}

function periodSales(lines: SalesLine[], names: Map<string, string>): PeriodSales {
  const total = sum(lines)
  const bigRows = lines.filter((line) => line.isBig)
  const big = sum(bigRows)
  const consumableRows = lines.filter((line) => line.isConsumable && !line.isFinance && line.accountRef)
  const booked = orderStats(lines)
  const ranked = [...rankedAccounts(lines).entries()].sort((a, b) => b[1] - a[1])
  const positive = sum(lines.filter((line) => line.netAmount > 0))
  const credits = -sum(lines.filter((line) => line.netAmount < 0))
  return {
    total,
    runRate: total - big,
    big,
    bigCount: new Set(bigRows.map((line) => line.invoiceNumber)).size,
    customers: distinct(consumableRows),
    orders: booked.orders,
    aov: booked.orders ? total / booked.orders : 0,
    everydayOrders: booked.everydayOrders,
    everydayAov: booked.everydayOrders ? booked.everydayNet / booked.everydayOrders : 0,
    top10Share: total ? ranked.slice(0, 10).reduce((share, entry) => share + entry[1], 0) / total : null,
    top1Name: ranked.length ? names.get(ranked[0][0]) ?? ranked[0][0] : "",
    finance: sum(lines.filter((line) => line.isFinance)),
    creditRate: positive ? credits / positive : 0,
  }
}

function rollingConsumables(lines: SalesLine[]): { month: string; label: string; value: number }[] {
  const months = monthRange(2024, 1, 2026, 9)
  const totals = new Map(months.map((month) => [month.key, 0]))
  for (const line of lines) {
    const key = monthKey(line.year, line.month)
    if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + line.netAmount)
  }
  const points: { month: string; label: string; value: number }[] = []
  for (let index = 11; index < months.length; index += 1) {
    let value = 0
    for (let back = 0; back < 12; back += 1) value += totals.get(months[index - back].key) ?? 0
    points.push({ month: months[index].key, label: months[index].label, value })
  }
  return points
}

function productIntervals(byDate: Map<number, { net: number; items: Map<string, { name: string; qty: number; net: number }> }> | undefined): LapsedProduct[] {
  const products = new Map<string, { name: string; quantities: { date: number; qty: number; net: number }[] }>()
  for (const [dateUtc, day] of byDate ?? []) {
    for (const [code, item] of day.items) {
      const stat = products.get(code) ?? { name: item.name, quantities: [] }
      stat.quantities.push({ date: dateUtc, qty: item.qty, net: item.net })
      products.set(code, stat)
    }
  }
  return [...products.values()]
    .map((stat) => {
      const byDay = new Map<number, { qty: number; net: number }>()
      for (const entry of stat.quantities) {
        const day = byDay.get(entry.date) ?? { qty: 0, net: 0 }
        day.qty += entry.qty
        day.net += entry.net
        byDay.set(entry.date, day)
      }
      const dates = [...byDay.keys()].sort((a, b) => a - b)
      const quantities = dates.map((date) => byDay.get(date)?.qty ?? 0)
      const gaps: number[] = []
      for (let index = 1; index < dates.length; index += 1) gaps.push((dates[index] - dates[index - 1]) / DAY_MS)
      return {
        name: stat.name,
        units: quantities.reduce((total, qty) => total + qty, 0),
        orders: dates.length,
        unitsAtOnce: median(quantities),
        revenue: [...byDay.values()].reduce((total, day) => total + day.net, 0),
        intervalDays: gaps.length ? Math.round(median(gaps)) : null,
        lastDate: iso(dates[dates.length - 1]),
      }
    })
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
}

function orderQty(qty: number): string {
  if (!qty) return ""
  const rounded = Math.round(qty * 10) / 10
  return ` × ${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}`
}

function lapsedCustomers(lines: SalesLine[], names: Map<string, string>): LapsedRow[] {
  const dates = new Map<string, Set<number>>()
  const value = new Map<string, number>()
  const products = new Map<string, Map<string, { spend: number; name: string }>>()
  const orders = new Map<string, Map<number, { net: number; items: Map<string, { name: string; qty: number; net: number }> }>>()
  for (const line of lines) {
    if (!line.accountRef) continue
    const seen = dates.get(line.accountRef) ?? new Set<number>()
    seen.add(line.dateUtc)
    dates.set(line.accountRef, seen)
    if (line.dateUtc >= VALUE_FROM && line.dateUtc <= AS_OF) {
      value.set(line.accountRef, (value.get(line.accountRef) ?? 0) + line.netAmount)
    }
    if (line.productCode) {
      const basket = products.get(line.accountRef) ?? new Map()
      const item = basket.get(line.productCode) ?? { spend: 0, name: line.description || line.productCode }
      item.spend += line.netAmount
      basket.set(line.productCode, item)
      products.set(line.accountRef, basket)
    }
    const byDate = orders.get(line.accountRef) ?? new Map()
    const day = byDate.get(line.dateUtc) ?? { net: 0, items: new Map() }
    day.net += line.netAmount
    const key = line.productCode || line.description || "Item"
    const ordered = day.items.get(key) ?? { name: displayProduct(line.description || line.productCode || "Item"), qty: 0, net: 0 }
    ordered.qty += line.quantity
    ordered.net += line.netAmount
    day.items.set(key, ordered)
    byDate.set(line.dateUtc, day)
    orders.set(line.accountRef, byDate)
  }
  const rows: LapsedRow[] = []
  for (const [accountRef, dateSet] of dates) {
    const ordered = [...dateSet].sort((a, b) => a - b)
    if (ordered.length < 4) continue
    const gaps: number[] = []
    for (let index = 1; index < ordered.length; index += 1) gaps.push((ordered[index] - ordered[index - 1]) / DAY_MS)
    const gapDays = median(gaps)
    const silentDays = Math.round((AS_OF - ordered[ordered.length - 1]) / DAY_MS)
    if (silentDays < 90 || silentDays < 3 * gapDays) continue
    const valuePerYear = (value.get(accountRef) ?? 0) / 2
    if (!(valuePerYear > 0)) continue
    const usual = [...(products.get(accountRef)?.values() ?? [])].sort((a, b) => b.spend - a.spend).slice(0, 2)
    rows.push({
      accountRef,
      name: names.get(accountRef) ?? accountRef,
      lastDate: iso(ordered[ordered.length - 1]),
      gapDays: Math.round(gapDays),
      silentDays,
      overdue: gapDays ? silentDays / gapDays : 0,
      orders: ordered.length,
      valuePerYear,
      usuallyBuys: usual.map((item) => displayProduct(item.name)).join(" · "),
      products: productIntervals(orders.get(accountRef)),
      history: [...(orders.get(accountRef)?.entries() ?? [])]
        .sort((a, b) => b[0] - a[0])
        .map(([dateUtc, day]) => ({
          date: iso(dateUtc),
          items: [...day.items.values()]
            .sort((a, b) => b.net - a.net)
            .map((item) => `${item.name}${orderQty(item.qty)}`)
            .join(" · "),
          net: day.net,
        })),
    })
  }
  rows.sort((a, b) => b.valuePerYear - a.valuePerYear)
  return rows
}

function attachStats(lines: SalesLine[]): DashboardModel["attach"] {
  const buyers = machineBuyers(lines, latestNames(lines))
  const eligible = buyers.filter((buyer) => buyer.firstUtc <= ATTACH_CUTOFF)
  const hits = eligible.filter((buyer) => buyer.attached)
  const averageSpend = hits.length ? hits.reduce((total, buyer) => total + buyer.spendAfter, 0) / hits.length : 0
  const perYear = eligible.length / 21 * 12
  const rate = eligible.length ? hits.length / eligible.length : null
  const upsideAt75 = rate == null ? 0 : Math.max(0, 0.75 - rate) * perYear * averageSpend
  return { buyers: eligible.length, hits: hits.length, rate, averageSpend, perYear, upsideAt75 }
}

function machineBuyers(lines: SalesLine[], names: Map<string, string>): MachineBuyer[] {
  const equipment = new Map<string, SalesLine[]>()
  const consumables = new Map<string, SalesLine[]>()
  for (const line of lines) {
    if (!line.accountRef) continue
    if (line.isEquipment && line.netAmount > 0) {
      const list = equipment.get(line.accountRef) ?? []
      list.push(line)
      equipment.set(line.accountRef, list)
    }
    if (line.isConsumable) {
      const list = consumables.get(line.accountRef) ?? []
      list.push(line)
      consumables.set(line.accountRef, list)
    }
  }
  const rows: MachineBuyer[] = []
  const withMachine = new Map<string, Map<string, { name: string; units: number; net: number; invoices: Set<string> }>>()
  const withType = new Map<string, Map<string, { name: string; units: number; net: number; invoices: Set<string> }>>()
  const addCompanion = (bucket: Map<string, Map<string, { name: string; units: number; net: number; invoices: Set<string> }>>, key: string, line: SalesLine) => {
    const basket = bucket.get(key) ?? new Map()
    const item = basket.get(line.productCode) ?? { name: displayProduct(line.description || line.productCode), units: 0, net: 0, invoices: new Set<string>() }
    item.units += line.quantity
    item.net += line.netAmount
    item.invoices.add(line.invoiceNumber)
    basket.set(line.productCode, item)
    bucket.set(key, basket)
  }
  for (const [accountRef, machines] of equipment) {
    machines.sort((a, b) => a.dateUtc - b.dateUtc || b.netAmount - a.netAmount)
    const firstUtc = machines[0].dateUtc
    const firstLines = machines.filter((line) => line.dateUtc === firstUtc)
    const main = firstLines.reduce((best, line) => (line.netAmount > best.netAmount ? line : best))
    const later = (consumables.get(accountRef) ?? []).filter(
      (line) => line.dateUtc > firstUtc && line.dateUtc <= firstUtc + ATTACH_DAYS * DAY_MS,
    )
    const together = (consumables.get(accountRef) ?? []).filter(
      (line) => line.quantity > 0 && line.dateUtc >= firstUtc && line.dateUtc <= firstUtc + ATTACH_DAYS * DAY_MS,
    )
    const category = machineCategory(main.description || main.productCode)
    for (const line of together) {
      addCompanion(withMachine, main.productCode, line)
      addCompanion(withType, category, line)
    }
    const spendAfter = sum(later)
    rows.push({
      accountRef,
      name: names.get(accountRef) ?? accountRef,
      firstDate: machines[0].invoiceDate,
      firstUtc,
      machine: displayProduct(main.description || main.productCode),
      machineCode: main.productCode,
      machineNet: sum(firstLines),
      daysSince: Math.round((AS_OF - firstUtc) / DAY_MS),
      attached: spendAfter > 0,
      spendAfter,
      companion: "",
      companionUnits: 0,
      companionScope: "none",
      companions: [],
    })
  }
  const rankBasket = (basket: Map<string, { name: string; units: number; net: number; invoices: Set<string> }> | undefined): MachineCompanion[] =>
    [...(basket?.values() ?? [])]
      .map((item) => ({ name: item.name, units: item.units, net: item.net, invoices: item.invoices.size }))
      .sort((a, b) => b.units - a.units || b.net - a.net)
  for (const row of rows) {
    const exact = rankBasket(withMachine.get(row.machineCode))
    const typed = rankBasket(withType.get(machineCategory(row.machine)))
    const list = exact.length ? exact : typed
    row.companions = list.slice(0, 20)
    row.companion = list[0]?.name ?? ""
    row.companionUnits = list[0]?.units ?? 0
    row.companionScope = exact.length ? "machine" : typed.length ? "type" : "none"
  }
  rows.sort((a, b) => b.machineNet - a.machineNet)
  return rows
}

function machineCategory(description: string): string {
  const rules: [string, RegExp][] = [
    ["Ovens", /\bOVEN\b|DECK OVEN|ROTARY/i],
    ["Mixers", /MIXER/i],
    ["Provers & retarders", /PROVER|RETARDER|RETARD/i],
    ["Dividers & moulders", /DIVIDER|MOULDER/i],
    ["Pastry brakes & sheeters", /BRAKE|SHEETER/i],
    ["Slicers", /SLICER/i],
  ]
  return rules.find(([, pattern]) => pattern.test(description))?.[0] ?? "Other"
}

function bridgeBounds(compare: YearCompare): { priorStart: number; priorEnd: number; latestStart: number; latestEnd: number; priorLabel: string; latestLabel: string; priorYear: number; latestYear: number } {
  if (compare === "overall") {
    return {
      priorStart: Date.UTC(2024, 9, 1),
      priorEnd: Date.UTC(2025, 8, 30),
      latestStart: Date.UTC(2025, 9, 1),
      latestEnd: AS_OF,
      priorLabel: "Oct 2024 – Sep 2025",
      latestLabel: "Oct 2025 – Sep 2026",
      priorYear: 2025,
      latestYear: 2026,
    }
  }
  const { focus, base, throughMonth } = comparePair(compare)
  const endMonth = throughMonth >= 12 ? 11 : 8
  const endDay = throughMonth >= 12 ? 31 : 30
  const label = throughMonth >= 12 ? "Jan–Dec" : "Jan–Sep"
  return {
    priorStart: Date.UTC(base, 0, 1),
    priorEnd: Date.UTC(base, endMonth, endDay),
    latestStart: Date.UTC(focus, 0, 1),
    latestEnd: Date.UTC(focus, endMonth, endDay),
    priorLabel: `${label} ${base}`,
    latestLabel: `${label} ${focus}`,
    priorYear: base,
    latestYear: focus,
  }
}

function customerBridge(lines: SalesLine[], compare: YearCompare, names: Map<string, string>): {
  steps: BridgeStep[]
  customers: BridgeCustomer[]
  priorProducts: Map<string, BridgeProduct[]>
  latestProducts: Map<string, BridgeProduct[]>
  priorLabel: string
  latestLabel: string
  priorYear: number
  latestYear: number
  prior: number
  latest: number
  lostCustomers: number
  lostValue: number
  wonCustomers: number
  wonValue: number
} {
  const window = bridgeBounds(compare)
  type ProductTally = { name: string; units: number; net: number; invoices: Set<string>; lastDate: string; lastUtc: number }
  type Bucket = { net: number; invoices: Set<string>; units: number; products: Map<string, ProductTally> }
  const empty = (): Bucket => ({ net: 0, invoices: new Set(), units: 0, products: new Map() })
  const prior = new Map<string, Bucket>()
  const latest = new Map<string, Bucket>()
  const add = (bucket: Map<string, Bucket>, line: SalesLine) => {
    const current = bucket.get(line.accountRef) ?? empty()
    current.net += line.netAmount
    current.invoices.add(line.invoiceNumber)
    if (line.lineType === "PRODUCT" && line.productCode) {
      current.units += line.quantity
      const product = current.products.get(line.productCode) ?? { name: displayProduct(line.description || line.productCode), units: 0, net: 0, invoices: new Set<string>(), lastDate: line.invoiceDate, lastUtc: line.dateUtc }
      product.units += line.quantity
      product.net += line.netAmount
      product.invoices.add(line.invoiceNumber)
      if (line.dateUtc >= product.lastUtc) {
        product.lastUtc = line.dateUtc
        product.lastDate = line.invoiceDate
      }
      if (line.description) product.name = displayProduct(line.description)
      current.products.set(line.productCode, product)
    }
    bucket.set(line.accountRef, current)
  }
  for (const line of lines) {
    if (!line.accountRef) continue
    if (line.dateUtc >= window.priorStart && line.dateUtc <= window.priorEnd) add(prior, line)
    if (line.dateUtc >= window.latestStart && line.dateUtc <= window.latestEnd) add(latest, line)
  }
  const accounts = new Set([...prior.keys(), ...latest.keys()])
  const customers: BridgeCustomer[] = []
  const priorProducts = new Map<string, BridgeProduct[]>()
  const latestProducts = new Map<string, BridgeProduct[]>()
  const ranked = (bucket: Bucket | undefined): BridgeProduct[] =>
    [...(bucket?.products.values() ?? [])]
      .map((product) => ({ name: product.name, units: product.units, net: product.net, invoices: product.invoices.size, lastDate: product.lastDate }))
      .sort((a, b) => b.units - a.units || b.net - a.net)
  let lostCustomers = 0
  let lostDelta = 0
  let lostValue = 0
  let downCustomers = 0
  let downDelta = 0
  let upCustomers = 0
  let upDelta = 0
  let wonCustomers = 0
  let wonDelta = 0
  let wonValue = 0
  let otherDelta = 0
  for (const account of accounts) {
    const before = prior.get(account)
    const after = latest.get(account)
    const beforeNet = before?.net ?? 0
    const afterNet = after?.net ?? 0
    const delta = afterNet - beforeNet
    customers.push({
      accountRef: account,
      name: names.get(account) ?? account,
      prior: beforeNet,
      latest: afterNet,
      delta,
      priorInvoices: before?.invoices.size ?? 0,
      latestInvoices: after?.invoices.size ?? 0,
      priorUnits: before?.units ?? 0,
      latestUnits: after?.units ?? 0,
    })
    priorProducts.set(account, ranked(before))
    latestProducts.set(account, ranked(after))
    if (beforeNet > 0 && afterNet <= 0) {
      lostCustomers += 1
      lostDelta += delta
      lostValue += beforeNet
    } else if (beforeNet <= 0 && afterNet > 0) {
      wonCustomers += 1
      wonDelta += delta
      wonValue += afterNet
    } else if (beforeNet > 0 && afterNet > 0 && afterNet < beforeNet) {
      downCustomers += 1
      downDelta += delta
    } else if (beforeNet > 0 && afterNet > 0 && afterNet >= beforeNet) {
      upCustomers += 1
      upDelta += delta
    } else {
      otherDelta += delta
    }
  }
  const priorTotal = [...prior.values()].reduce((total, bucket) => total + bucket.net, 0)
  const latestTotal = [...latest.values()].reduce((total, bucket) => total + bucket.net, 0)
  const priorCount = [...prior.values()].filter((bucket) => bucket.net > 0).length
  const latestCount = [...latest.values()].filter((bucket) => bucket.net > 0).length
  const movements: { id: BridgeStepId; name: string; customers: number; delta: number; kind: "down" | "up" }[] = [
    { id: "lost", name: "Lost customers", customers: lostCustomers, delta: lostDelta, kind: "down" },
    { id: "down", name: "Retained, spending less", customers: downCustomers, delta: downDelta, kind: "down" },
    { id: "up", name: "Retained, spending more", customers: upCustomers, delta: upDelta, kind: "up" },
    { id: "new", name: "New customers", customers: wonCustomers, delta: wonDelta, kind: "up" },
  ]
  if (Math.abs(otherDelta) >= 1) movements.push({ id: "other", name: "Other movement", customers: 0, delta: otherDelta, kind: otherDelta < 0 ? "down" : "up" })
  let cursor = priorTotal
  const steps: BridgeStep[] = [{ id: "prior", name: window.priorLabel, customers: priorCount, delta: priorTotal, base: 0, height: priorTotal, kind: "total" }]
  for (const movement of movements) {
    if (movement.kind === "down") {
      cursor += movement.delta
      steps.push({ ...movement, base: cursor, height: -movement.delta })
    } else {
      steps.push({ ...movement, base: cursor, height: movement.delta })
      cursor += movement.delta
    }
  }
  steps.push({ id: "latest", name: window.latestLabel, customers: latestCount, delta: latestTotal, base: 0, height: latestTotal, kind: "total" })
  return {
    steps,
    customers,
    priorProducts,
    latestProducts,
    priorLabel: window.priorLabel,
    latestLabel: window.latestLabel,
    priorYear: window.priorYear,
    latestYear: window.latestYear,
    prior: priorTotal,
    latest: latestTotal,
    lostCustomers,
    lostValue,
    wonCustomers,
    wonValue,
  }
}

function monthlySplit(lines: SalesLine[]): DashboardModel["monthly"] {
  const months = monthRange(2024, 1, 2026, 9)
  const runRate = new Map(months.map((month) => [month.key, 0]))
  const big = new Map(months.map((month) => [month.key, 0]))
  const detail = new Map<string, Map<string, { name: string; item: string; net: number }>>()
  const invoiceNet = new Map<string, number>()
  for (const line of lines) invoiceNet.set(line.invoiceNumber, (invoiceNet.get(line.invoiceNumber) ?? 0) + line.netAmount)
  for (const line of lines) {
    const key = monthKey(line.year, line.month)
    if (!runRate.has(key)) continue
    if (line.isBig) big.set(key, (big.get(key) ?? 0) + line.netAmount)
    else runRate.set(key, (runRate.get(key) ?? 0) + line.netAmount)
    if (line.isBig) {
      const invoices = detail.get(key) ?? new Map()
      const current = invoices.get(line.invoiceNumber) ?? { name: displayCustomer(line.customerName), item: "", net: invoiceNet.get(line.invoiceNumber) ?? 0 }
      if (line.netAmount > 0 && line.description) current.item = current.item || displayProduct(line.description)
      invoices.set(line.invoiceNumber, current)
      detail.set(key, invoices)
    }
  }
  return months.map((month, index) => {
    const trail = [0, 1, 2].map((back) => (index - back >= 0 ? runRate.get(months[index - back].key) ?? 0 : null))
    const ready = trail.every((value) => value != null)
    const invoices = [...(detail.get(month.key)?.values() ?? [])].sort((a, b) => b.net - a.net).slice(0, 3)
    return {
      label: month.label,
      tick: index % 3 === 0 ? month.tick : "",
      runRate: runRate.get(month.key) ?? 0,
      big: big.get(month.key) ?? 0,
      average: ready ? (trail as number[]).reduce((total, value) => total + value, 0) / 3 : null,
      bigDetail: invoices.map((invoice) => `${invoice.name} · ${invoice.item || "Invoice"} · ${Math.round(invoice.net).toLocaleString("en-GB")}`).join("; "),
    }
  })
}

function accountChanges(lines: SalesLine[], focus: number, base: number, names: Map<string, string>): DashboardModel["customerChange"] {
  const before = accountTotals(lines.filter((line) => line.year === base))
  const after = accountTotals(lines.filter((line) => line.year === focus))
  const pure = new Set(lines.filter((line) => line.isPureFinance && line.accountRef).map((line) => line.accountRef))
  const accounts = new Set([...before.keys(), ...after.keys()])
  const changes = [...accounts].map((account) => ({
    name: names.get(account) ?? account,
    before: before.get(account) ?? 0,
    after: after.get(account) ?? 0,
    change: (after.get(account) ?? 0) - (before.get(account) ?? 0),
    pureFinance: pure.has(account),
  }))
  const gains = changes.filter((row) => row.change > 0).sort((a, b) => b.change - a.change)
  const falls = changes.filter((row) => row.change < 0).sort((a, b) => a.change - b.change)
  const picked = new Set([...gains.slice(0, 8), ...falls.slice(0, 8)])
  const rest = changes.filter((row) => !picked.has(row))
  const other = rest.reduce((total, row) => total + row.change, 0)
  return [
    ...gains.slice(0, 8).map((row) => ({ ...row, kind: "gain" as const })),
    ...falls.slice(0, 8).map((row) => ({ ...row, kind: "fall" as const })),
    { name: "All other customers", change: other, before: 0, after: 0, pureFinance: false, kind: "other" as const },
  ].sort((a, b) => b.change - a.change)
}

function quarterly(lines: SalesLine[]): DashboardModel["quarters"] {
  const buckets = new Map<string, { runRate: number; big: number }>()
  for (const year of [2024, 2025, 2026]) {
    for (const quarter of [1, 2, 3, 4]) buckets.set(`${year} Q${quarter}`, { runRate: 0, big: 0 })
  }
  for (const line of lines) {
    const quarter = Math.ceil(line.month / 3)
    const key = `${line.year} Q${quarter}`
    const bucket = buckets.get(key)
    if (!bucket) continue
    if (line.isBig) bucket.big += line.netAmount
    else bucket.runRate += line.netAmount
  }
  return [...buckets.entries()]
    .filter(([label]) => label !== "2026 Q4")
    .map(([label, bucket]) => ({
      label,
      quarter: Number(label.slice(-1)),
      runRate: bucket.runRate,
      big: bucket.big,
      total: bucket.runRate + bucket.big,
    }))
}

function accountCatalogue(lines: SalesLine[]): Map<string, AccountProduct[]> {
  const byAccount = new Map<string, Map<string, { name: string; units: number; net: number; invoices: Set<string> }>>()
  for (const line of lines) {
    if (!line.accountRef || line.lineType !== "PRODUCT" || !line.productCode) continue
    const products = byAccount.get(line.accountRef) ?? new Map()
    const current = products.get(line.productCode) ?? { name: displayProduct(line.description || line.productCode), units: 0, net: 0, invoices: new Set<string>() }
    current.units += line.quantity
    current.net += line.netAmount
    current.invoices.add(line.invoiceNumber)
    if (line.description) current.name = displayProduct(line.description)
    products.set(line.productCode, current)
    byAccount.set(line.accountRef, products)
  }
  const catalogue = new Map<string, AccountProduct[]>()
  for (const [account, products] of byAccount) {
    const ranked = [...products.values()]
      .filter((item) => item.units > 0 || item.net > 0)
      .sort((a, b) => b.units - a.units || b.net - a.net)
      .map((item, index) => ({ rank: index + 1, name: item.name, units: item.units, net: item.net, invoices: item.invoices.size }))
    catalogue.set(account, ranked)
  }
  return catalogue
}

function bigRegister(lines: SalesLine[], names: Map<string, string>): BigInvoiceRow[] {
  const invoices = new Map<string, SalesLine[]>()
  for (const line of lines) {
    if (!line.isBig) continue
    const list = invoices.get(line.invoiceNumber) ?? []
    list.push(line)
    invoices.set(line.invoiceNumber, list)
  }
  const byAccount = new Map<string, { dateUtc: number; net: number }[]>()
  const docNet = new Map<string, number>()
  const docDate = new Map<string, number>()
  const docAccount = new Map<string, string>()
  for (const line of lines) {
    docNet.set(line.invoiceNumber, (docNet.get(line.invoiceNumber) ?? 0) + line.netAmount)
    docDate.set(line.invoiceNumber, line.dateUtc)
    if (line.accountRef) docAccount.set(line.invoiceNumber, line.accountRef)
  }
  for (const [invoice, net] of docNet) {
    const account = docAccount.get(invoice)
    if (!account || net <= 0) continue
    const list = byAccount.get(account) ?? []
    list.push({ dateUtc: docDate.get(invoice) ?? 0, net })
    byAccount.set(account, list)
  }
  const rows: BigInvoiceRow[] = []
  for (const [invoiceNumber, group] of invoices) {
    const net = sum(group)
    const main = group.reduce((best, line) => (line.netAmount > best.netAmount ? line : best))
    const accountRef = main.accountRef
    const later = accountRef
      ? (byAccount.get(accountRef) ?? []).filter((invoice) => invoice.dateUtc > main.dateUtc && invoice.dateUtc <= main.dateUtc + ATTACH_DAYS * DAY_MS)
      : []
    const credit = net < 0
    rows.push({
      invoiceNumber,
      date: main.invoiceDate,
      dateUtc: main.dateUtc,
      customer: accountRef ? names.get(accountRef) ?? displayCustomer(main.customerName) : displayCustomer(main.customerName),
      accountRef,
      mainItem: displayProduct(main.description || main.productCode),
      net,
      finance: main.isFinance,
      ordersNextYear: accountRef && !credit ? later.length : null,
      cameBack: accountRef && !credit ? later.length > 0 : null,
      largestLater: later.length ? Math.max(...later.map((invoice) => invoice.net)) : null,
      laterNets: later.map((invoice) => invoice.net),
    })
  }
  rows.sort((a, b) => b.dateUtc - a.dateUtc)
  return rows
}

function directWithFollowUp(rows: BigInvoiceRow[]): BigInvoiceRow[] {
  return rows.filter((row) => !row.finance && row.accountRef && row.dateUtc <= ATTACH_CUTOFF && row.net > 0)
}

function comebackRate(rows: BigInvoiceRow[]): number | null {
  const eligible = directWithFollowUp(rows)
  if (!eligible.length) return null
  return eligible.filter((row) => row.cameBack).length / eligible.length
}

function followUpStats(rows: BigInvoiceRow[]): DashboardModel["bigFollowUp"] {
  const eligible = directWithFollowUp(rows)
  const returned = eligible.filter((row) => row.cameBack)
  const later = returned.flatMap((row) => row.laterNets)
  return {
    count: rows.length,
    financeShare: rows.length ? rows.filter((row) => row.finance).length / rows.length : null,
    eligible: eligible.length,
    returned: returned.length,
    comeback: eligible.length ? returned.length / eligible.length : null,
    medianLater: later.length ? median(later) : null,
    repeatBigShare: returned.length ? returned.filter((row) => (row.largestLater ?? 0) >= BIG_INVOICE).length / returned.length : null,
  }
}

function newCustomerQuarters(lines: SalesLine[]): { label: string; count: number }[] {
  const first = new Map<string, number>()
  for (const line of lines) {
    if (!line.accountRef || line.netAmount <= 0) continue
    const seen = first.get(line.accountRef)
    if (seen == null || line.dateUtc < seen) first.set(line.accountRef, line.dateUtc)
  }
  const counts = new Map<string, number>()
  for (const date of first.values()) {
    const year = new Date(date).getUTCFullYear()
    const quarter = Math.ceil((new Date(date).getUTCMonth() + 1) / 3)
    if (year === 2024 && quarter < 3) continue
    const label = `${year} Q${quarter}`
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const labels: string[] = []
  for (const year of [2024, 2025, 2026]) {
    for (const quarter of [1, 2, 3, 4]) {
      if (year === 2024 && quarter < 3) continue
      if (year === 2026 && quarter === 4) continue
      labels.push(`${year} Q${quarter}`)
    }
  }
  return labels.map((label) => ({ label, count: counts.get(label) ?? 0 }))
}

function productStats(lines: SalesLine[], years: number[], base: number, focus: number, throughMonth: number): {
  rows: ProductRow[]
  index: DashboardModel["priceIndex"]
  unchanged: number | null
  discounts: DashboardModel["discounts"]
} {
  const needed = years.length
  const scoped = lines.filter((line) => line.quantity > 0 && line.productCode && line.productCode !== "G0303" && line.month <= throughMonth && years.includes(line.year))
  const revenue = new Map<string, number>()
  const seenYears = new Map<string, Set<number>>()
  for (const line of scoped) {
    revenue.set(line.productCode, (revenue.get(line.productCode) ?? 0) + line.netAmount)
    const seen = seenYears.get(line.productCode) ?? new Set<number>()
    seen.add(line.year)
    seenYears.set(line.productCode, seen)
  }
  const ranked = [...revenue.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code)
  const inEveryYear = (code: string) => (seenYears.get(code)?.size ?? 0) >= needed
  const scope = ranked.filter(inEveryYear).slice(0, 40)
  const qualified = ranked.slice(0, 40).filter(inEveryYear)
  const codes = qualified.length >= Math.min(39, scope.length) ? qualified : scope
  const grouped = new Map<string, SalesLine[]>()
  for (const line of scoped) {
    if (!codes.includes(line.productCode)) continue
    const list = grouped.get(line.productCode) ?? []
    list.push(line)
    grouped.set(line.productCode, list)
  }
  const rows: ProductRow[] = codes.map((code) => {
    const group = grouped.get(code) ?? []
    const description = displayProduct(group.find((line) => line.description)?.description || code)
    const list: Record<number, number | null> = {}
    const realised: Record<number, number | null> = {}
    const units: Record<number, number> = {}
    for (const year of years) {
      const yearLines = group.filter((line) => line.year === year)
      const qty = yearLines.reduce((total, line) => total + line.quantity, 0)
      units[year] = qty
      list[year] = yearLines.length ? median(yearLines.map((line) => line.unitPrice)) : null
      realised[year] = qty ? sum(yearLines) / qty : null
    }
    return {
      code,
      description,
      list,
      realised,
      units,
      revenue: group.reduce((total, line) => total + line.netAmount, 0),
      listChange: change(list[focus], list[base]),
      realisedChange: change(realised[focus], realised[base]),
      unitsChange: change(units[focus], units[base]),
      kind: "Sundry",
    }
  })
  const weights = rows.map((row) => Math.max(0, (grouped.get(row.code) ?? []).filter((line) => line.year === base).reduce((total, line) => total + line.netAmount, 0)))
  const baseCpi = CPI_BY_YEAR[base] ?? 100
  const index = years.map((year) => ({
    year,
    list: weightedRelative(rows.map((row) => row.list[year]), rows.map((row) => row.list[base]), weights),
    realised: weightedRelative(rows.map((row) => row.realised[year]), rows.map((row) => row.realised[base]), weights),
    cpi: baseCpi ? ((CPI_BY_YEAR[year] ?? 100) / baseCpi) * 100 : 100,
  }))
  const comparable = rows.filter((row) => row.list[base] && row.list[focus])
  const unchanged = comparable.length
    ? comparable.filter((row) => Math.abs((row.list[focus]! - row.list[base]!) / row.list[base]!) <= 0.01).length / comparable.length
    : null
  const discounts = years.map((year) => {
    const yearLines = scoped.filter((line) => line.year === year)
    const gross = yearLines.reduce((total, line) => total + line.quantity * line.unitPrice, 0)
    const net = sum(yearLines)
    return { year, rate: gross ? 1 - net / gross : null }
  })
  return { rows, index, unchanged, discounts }
}

function productCatalogue(lines: SalesLine[], years: number[], base: number, focus: number, throughMonth: number): ProductRow[] {
  const scoped = lines.filter((line) => line.productCode && line.month <= throughMonth && years.includes(line.year))
  const grouped = new Map<string, SalesLine[]>()
  for (const line of scoped) {
    const list = grouped.get(line.productCode) ?? []
    list.push(line)
    grouped.set(line.productCode, list)
  }
  const rows: ProductRow[] = [...grouped.entries()].map(([code, group]) => {
    const sold = group.filter((line) => line.quantity > 0)
    const basis = sold.length ? sold : group
    const description = displayProduct(basis.find((line) => line.description)?.description || code)
    const list: Record<number, number | null> = {}
    const realised: Record<number, number | null> = {}
    const units: Record<number, number> = {}
    for (const year of years) {
      const yearLines = basis.filter((line) => line.year === year)
      const qty = yearLines.reduce((total, line) => total + line.quantity, 0)
      units[year] = qty
      list[year] = yearLines.length ? median(yearLines.map((line) => line.unitPrice)) : null
      realised[year] = qty ? sum(yearLines) / qty : null
    }
    return {
      code,
      description,
      list,
      realised,
      units,
      revenue: basis.reduce((total, line) => total + line.netAmount, 0),
      listChange: change(list[focus], list[base]),
      realisedChange: change(realised[focus], realised[base]),
      unitsChange: change(units[focus], units[base]),
      kind: group.some((line) => line.isEquipment) ? "Machine" : "Sundry",
    }
  })
  return rows.sort((a, b) => b.revenue - a.revenue)
}

function equipmentMix(lines: SalesLine[]): { rows: DashboardModel["equipmentMix"]; categories: string[] } {
  const categories = ["Ovens", "Mixers", "Provers & retarders", "Dividers & moulders", "Pastry brakes & sheeters", "Slicers", "Other"]
  const rules: [string, RegExp][] = [
    ["Ovens", /\bOVEN\b|DECK OVEN|ROTARY/i],
    ["Mixers", /MIXER/i],
    ["Provers & retarders", /PROVER|RETARDER|RETARD/i],
    ["Dividers & moulders", /DIVIDER|MOULDER/i],
    ["Pastry brakes & sheeters", /BRAKE|SHEETER/i],
    ["Slicers", /SLICER/i],
  ]
  const rows: DashboardModel["equipmentMix"] = []
  for (const year of [2024, 2025, 2026]) {
    const totals = new Map(categories.map((category) => [category, 0]))
    for (const line of lines) {
      if (line.year !== year) continue
      const text = line.description.toUpperCase()
      const category = rules.find(([, pattern]) => pattern.test(text))?.[0] ?? "Other"
      totals.set(category, (totals.get(category) ?? 0) + line.netAmount)
    }
    for (const category of categories) rows.push({ year, category, value: totals.get(category) ?? 0 })
  }
  return { rows, categories }
}

function supplierShares(lines: SalesLine[]): DashboardModel["suppliers"] {
  const rules: [string, RegExp][] = [
    ["Tagliavini", /TAGLIAVINI/i],
    ["Ferneto", /FERNETO/i],
    ["ATI mixers", /\bATI\b|ATI\d|AXR\d/i],
    ["CFI", /\bCFI\b/i],
    ["Daub", /DAUB/i],
    ["JAC", /\bJAC\b/i],
  ]
  const totals = new Map<string, number>([...rules.map(([name]) => [name, 0] as [string, number]), ["Other / unbranded", 0]])
  for (const line of lines) {
    const name = rules.find(([, pattern]) => pattern.test(line.description))?.[0] ?? "Other / unbranded"
    totals.set(name, (totals.get(name) ?? 0) + line.netAmount)
  }
  const total = [...totals.values()].reduce((sum, value) => sum + value, 0)
  return [...totals.entries()]
    .map(([name, value]) => ({ name, value, share: total ? value / total : 0 }))
    .sort((a, b) => (a.name === "Other / unbranded" ? 1 : b.name === "Other / unbranded" ? -1 : b.value - a.value))
}

function weightedRelative(current: (number | null)[], base: (number | null)[], weights: number[]): number | null {
  let weighted = 0
  let weight = 0
  for (let index = 0; index < current.length; index += 1) {
    const now = current[index]
    const then = base[index]
    if (now == null || !then || weights[index] <= 0) continue
    weighted += weights[index] * (now / then)
    weight += weights[index]
  }
  return weight ? (weighted / weight) * 100 : null
}

function change(current: number | null, previous: number | null): number | null {
  if (current == null || !previous) return null
  return (current - previous) / previous
}

function rankedAccounts(lines: SalesLine[]): Map<string, number> {
  const weight = new Map<string, Map<string, number>>()
  for (const line of lines) {
    if (!line.accountRef || !line.customerName) continue
    const name = line.customerName.trim().toUpperCase()
    const accounts = weight.get(name) ?? new Map<string, number>()
    accounts.set(line.accountRef, (accounts.get(line.accountRef) ?? 0) + Math.abs(line.netAmount))
    weight.set(name, accounts)
  }
  const home = new Map<string, string>()
  for (const [name, accounts] of weight) {
    let best = ""
    let bestWeight = -1
    for (const [account, value] of accounts) {
      if (value > bestWeight) {
        best = account
        bestWeight = value
      }
    }
    if (best) home.set(name, best)
  }
  const totals = new Map<string, number>()
  for (const line of lines) {
    const name = line.customerName.trim().toUpperCase()
    const account = line.accountRef || home.get(name) || `unnamed:${name || line.invoiceNumber}`
    totals.set(account, (totals.get(account) ?? 0) + line.netAmount)
  }
  return totals
}

function accountTotals(lines: SalesLine[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const line of lines) {
    if (!line.accountRef) continue
    totals.set(line.accountRef, (totals.get(line.accountRef) ?? 0) + line.netAmount)
  }
  return totals
}

function latestNames(lines: SalesLine[]): Map<string, string> {
  const names = new Map<string, { date: number; name: string; finance: boolean }>()
  for (const line of lines) {
    if (!line.accountRef || !line.customerName) continue
    const finance = FINANCE_RE.test(line.customerName)
    const previous = names.get(line.accountRef)
    const newer = !previous || line.dateUtc >= previous.date
    if (!previous || (previous.finance && !finance) || (newer && finance === previous.finance)) {
      names.set(line.accountRef, { date: line.dateUtc, name: line.customerName, finance })
    }
  }
  return new Map([...names].map(([account, value]) => [account, displayCustomer(value.name)]))
}

function distinct(lines: SalesLine[]): number {
  return new Set(lines.map((line) => line.accountRef).filter(Boolean)).size
}

function sum(lines: SalesLine[]): number {
  return lines.reduce((total, line) => total + line.netAmount, 0)
}

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`
}

function monthRange(fromYear: number, fromMonth: number, toYear: number, toMonth: number): { key: string; label: string; tick: string }[] {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const points: { key: string; label: string; tick: string }[] = []
  let year = fromYear
  let month = fromMonth
  while (year < toYear || (year === toYear && month <= toMonth)) {
    points.push({
      key: monthKey(year, month),
      label: `${months[month - 1]} ${year}`,
      tick: `${months[month - 1]} '${String(year).slice(2)}`,
    })
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
  }
  return points
}

function iso(utc: number): string {
  return new Date(utc).toISOString().slice(0, 10)
}

function toLine(row: Record<string, string>): SalesLine {
  const quantity = num(row.quantity)
  const unitPrice = num(row.unit_price)
  const netAmount = num(row.net_amount)
  const invoiceDate = row.invoice_date
  const [yearText, monthText, dayText] = invoiceDate.split("-")
  const stock = row.line_type === "PRODUCT" && row.product_code_class === "STOCK"
  const name = row.customer_name_invoice ?? ""
  return {
    invoiceNumber: row.invoice_number,
    invoiceDate,
    dateUtc: Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)),
    year: Number(row.year) || Number(yearText),
    month: Number(row.month) || Number(monthText),
    accountRef: row.account_ref ?? "",
    customerName: name,
    lineType: row.line_type,
    docType: row.doc_type ?? "",
    registerType: row.register_type ?? "",
    productCode: row.product_code ?? "",
    description: row.product_description_standard || row.product_description || "",
    quantity,
    unitPrice,
    netAmount,
    estimated: row.net_is_estimated === "Y",
    isConsumable: stock && unitPrice < 1000,
    isEquipment: stock && unitPrice >= 1000,
    isFinance: false,
    isPureFinance: false,
    isInterfood: /INTERFOOD/i.test(name),
    isBig: false,
  }
}

function num(value: string | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function parseCsv(text: string): Record<string, string>[] {
  const source = text.replace(/^\uFEFF/, "")
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 1
        } else inQuotes = false
      } else field += char
      continue
    }
    if (char === '"') inQuotes = true
    else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n") {
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else if (char !== "\r") field += char
  }
  if (field.length || row.length) {
    row.push(field)
    rows.push(row)
  }
  const headers = rows[0] ?? []
  return rows.slice(1).filter((cells) => cells.some((cell) => cell !== "")).map((cells) => {
    const record: Record<string, string> = {}
    headers.forEach((header, index) => {
      record[header] = cells[index] ?? ""
    })
    return record
  })
}
