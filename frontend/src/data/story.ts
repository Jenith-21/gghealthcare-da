import { displayCustomer, displayProduct } from "../lib/money"
import { AS_OF, FINANCE_RE, loadLines, type SalesLine } from "./sales"

export type StoryGroup = "all" | "consumables" | "machines"
export type StoryWindow = "last24" | "full" | "jan-sep" | "full-years"

export type StoryFilters = {
  group: StoryGroup
  window: StoryWindow
  includeFinance: boolean
}

export const DEFAULT_STORY_FILTERS: StoryFilters = {
  group: "all",
  window: "full",
  includeFinance: true,
}

const LAST_24 = Date.UTC(2024, 9, 1)
const FULL_START = Date.UTC(2024, 0, 1)
const JAN_SEP_2024 = { start: Date.UTC(2024, 0, 1), end: Date.UTC(2024, 8, 30), label: "Jan–Sep 2024" }
const JAN_SEP_2025 = { start: Date.UTC(2025, 0, 1), end: Date.UTC(2025, 8, 30), label: "Jan–Sep 2025" }
const JAN_SEP_2026 = { start: Date.UTC(2026, 0, 1), end: Date.UTC(2026, 8, 30), label: "Jan–Sep 2026" }
const YEAR_2024 = { start: Date.UTC(2024, 0, 1), end: Date.UTC(2024, 11, 31), label: "Jan–Dec 2024" }
const YEAR_2025 = { start: Date.UTC(2025, 0, 1), end: Date.UTC(2025, 11, 31), label: "Jan–Dec 2025" }

function windowSpan(window: StoryWindow): { start: number; end: number; label: string } {
  if (window === "last24") return { start: LAST_24, end: AS_OF, label: "last 24 months" }
  if (window === "jan-sep") return JAN_SEP_2026
  if (window === "full-years") return YEAR_2025
  return { start: FULL_START, end: AS_OF, label: "Jan 2024 – Sep 2026" }
}

function compareSpans(window: StoryWindow): { start: number; end: number; label: string }[] {
  if (window === "jan-sep") return [JAN_SEP_2025, JAN_SEP_2024]
  if (window === "full-years") return [YEAR_2024]
  return []
}
const PRIOR_START = Date.UTC(2024, 9, 1)
const PRIOR_END = Date.UTC(2025, 8, 30)
const LATEST_START = Date.UTC(2025, 9, 1)
const MACHINE_CUTOFF = Date.UTC(2025, 8, 30)
const ACTIVE_FROM = Date.UTC(2026, 6, 1)
const SLOWING_FROM = Date.UTC(2026, 0, 1)

const CONSUMABLE_CATEGORIES: [string, RegExp][] = [
  ["Proving baskets", /PROVING BASKET|BANNETON|BASKET/i],
  ["Rack covers", /RACK COVER/i],
  ["Piping / savoy bags", /SAVOY|PIPING|BAG/i],
  ["Release agents", /RELEASE|SPRAY|OIL/i],
  ["Baking trays & tins", /TRAY|TIN|PAN|SHEET/i],
  ["Peels", /PEEL/i],
  ["Mitts & gloves", /MITT|GLOVE/i],
  ["Couche & cloth", /COUCHE|CLOTH|CANVAS|LINEN/i],
  ["Cutters & tools", /CUTTER|SCRAPER|LAME|KNIFE|BLADE|DOCKER|BRUSH|NOZZLE|SCOOP/i],
  ["Paper & liners", /PAPER|LINER|CASE|SILICON|MAT/i],
  ["Spares & parts", /SPARE|BELT|MOTOR|SWITCH|BEARING|ELEMENT|SEAL|GASKET|PART|FITTING|BOARD|SENSOR|THERMO/i],
  ["Racks & trolleys", /RACK|TROLLEY|DOLLY/i],
]

const CUSTOMER_TYPES: [string, RegExp][] = [
  ["Supermarket / retail chain", /TESCO|SAINSBURY|ASDA|MORRISON|WAITROSE|M&S|MARKS|CO-OP|COOP|ALDI|LIDL|FENWICK|HARRODS|SELFRIDGE/i],
  ["Equipment trade / engineer", /EQUIPMENT|ENGINEER|MAINTENANCE|SERVICES|SYSTEMS|INTEGRATED|REFRIG|ELECTRICAL|TECHNICAL|MONO/i],
  ["Hospitality", /HOTEL|RESTAURANT|CAFE|COFFEE|KITCHEN|CATERING|PUB|INN|BISTRO|DELI/i],
  ["Education / public sector", /SCHOOL|COLLEGE|UNIVERSITY|ACADEMY|COUNCIL|NHS|HOSPITAL|PRISON/i],
  ["Bakery / patisserie", /BAKER|BAKERY|BAKEHOUSE|BOULANG|PATISS|BREAD|CAKE|BAKES|DOUGH|CROISSANT|BAGEL|FLOUR|OVEN/i],
]

const TRADE_RE = /MAINTENANCE|SYSTEMS|INTEGRATED|EQUIPMENT|ENGINEER|SERVICES/i
const MULTISITE_RE = /TESCO|COSTCO|SAMWORTH|HIGGIDY|CAKESMITH|W C ROWE|\bROWE\b/i

const MACHINE_TYPES: [string, RegExp][] = [
  ["Ovens", /OVEN/i],
  ["Mixers", /MIXER/i],
  ["Provers & retarders", /PROVER|RETARDER|PROOFER/i],
  ["Dividers & moulders", /DIVIDER|ROUNDER|MOULDER|HOPPER/i],
  ["Pastry brakes & sheeters", /BRAKE|SHEETER/i],
  ["Slicers", /SLICER/i],
  ["Cutting tables", /CUTTING TABLE/i],
  ["Blast freezers", /FREEZER/i],
  ["Bagging machines", /BAGGING/i],
]

export type TrendLabel = "Growing" | "Declining" | "Growing (uneven)" | "Declining (uneven)" | "Stable"
export type SegmentName = "Core regulars" | "Regulars" | "Occasional" | "One-off"
export type Activity = "Active" | "Slowing" | "Gone quiet"

export type StoryProduct = {
  code: string
  name: string
  category: string
  revenue: number
  customers: number
  invoices: number
  units24: number
  units: [number, number, number]
  fullUnits: [number, number]
  trend: TrendLabel
  singleCustomer: boolean
  driver: string
  change: number
  buyers: { account: string; name: string; revenue: number; units: number }[]
}

export type StoryCustomerProduct = { code: string; name: string; net: number; units: number; band: string }

export type StoryCustomer = {
  account: string
  name: string
  segment: SegmentName
  revenue: number
  orders: number
  aov: number
  products: number
  lastDate: string
  lastUtc: number
  activity: Activity
  spendChange: number | null
  topProducts: string
  catalogue: StoryCustomerProduct[]
  multiSite: boolean
  type: string
}

export type StorySegment = {
  name: SegmentName
  customers: number
  revenue: number
  medianAov: number
  medianOrders: number
  quiet: number
}

export type WinRow = {
  account: string
  name: string
  prior: number
  priorOrders: number
  latest: number
  latestOrders: number
  lastDate: string
  bought: string
  purchases: { name: string; net: number; units: number }[]
}

export type MachineModel = { code: string; name: string; revenue: number; units: number; invoices: number }
export type BigCustomer = {
  account: string
  name: string
  orders: number
  revenue: number
  firstDate: string
  consumables: number
  segment: string
  type: string
  churned: boolean
}

export type Check = { label: string; expected: number; actual: number; ok: boolean }

export type StoryCompare = {
  label: string
  net: number
  orders: number
  customers: number
  aov: number
  median: number
  consumableOrders: number
  consumableRevenue: number
  machineOrders: number
  machineRevenue: number
  productsSold: number
  productsTo80: number
  productTop20: number
  longTail: number
  custCount: number
  custTo80: number
  custTop20: number
  oneCustomers: number
}

export type StoryMixLine = {
  year: number
  month: number
  category: string
  group: "consumable" | "machine"
  band: string
  type: string
  account: string
  customer: string
  code: string
  name: string
  net: number
  units: number
  price: number
  invoice: string
}

export type StoryModel = {
  filters: StoryFilters
  meetingCut: boolean
  windowLabel: string
  compares: StoryCompare[]
  checks: Check[]
  mix: StoryMixLine[]
  chapter1: {
    net: number
    orders: number
    customers: number
    aov: number
    median: number
    histogram: { label: string; orders: number; from: number; to: number }[]
    medianBin: string
    meanBin: string
  }
  chapter2: {
    consumables: OrderSide
    machines: OrderSide
    otherOrders: number
    otherRevenue: number
    bands: { label: string; orders: number; revenue: number }[]
    machineUnder1000: number
    bigWithoutMachine: number
    aovTrend: { consumables: number[]; machines: number[] }
  }
  chapter3: {
    sold: number
    ever: number
    to80: number
    top20Share: number
    longTail: number
    total: number
    pareto: { label: string; revenue: number; cum: number; tail: boolean }[]
    categories: { name: string; revenue: number; share: number }[]
    products: StoryProduct[]
    growers: { name: string; code: string; change: number; units: [number, number, number]; driver: string }[]
    decliners: { name: string; code: string; change: number; units: [number, number, number]; driver: string }[]
    byUnits: { name: string; code: string; units: number; customers: number }
    byReach: { name: string; code: string; customers: number }[]
  }
  chapter4: {
    customers: number
    total: number
    to80: number
    top20Share: number
    top50Share: number
    oneShareCustomers: number
    oneShareRevenue: number
  segments: StorySegment[]
  top: StoryCustomer[]
  roster: StoryCustomer[]
    types: { type: string; customers: number; revenue: number; pattern: string }[]
    heatmap: { type: string; cells: { category: string; share: number }[] }[]
    categories: string[]
    priceBands: string[]
    priceHeatmap: { type: string; cells: { band: string; share: number }[] }[]
    priceSummary: { band: string; revenue: number; share: number; products: number }[]
    bestShare: number
    bestName: string
  }
  chapter5: {
    good: number
    goodRevenue: number
    churned: WinRow[]
    halved: WinRow[]
    churnedRevenue: number
    halvedLoss: number
    held: number
    heldRevenue: number
    eased: number
    easedRevenue: number
  }
  chapter6: {
    orders: number
    revenue: number
    aov: number
    customers: number
    types: { type: string; revenue: number; orders: number }[]
    ovenMixerShare: number
    trends: { type: string; years: [number, number, number]; trend: TrendLabel }[]
    models: MachineModel[]
    modelCount: number
    modelsTo80: number
    cohort: number
    orderedAgain: number
    boughtConsumables: number
    becameRegular: number
    boughtAnother: number
    medianBuyers: number
    medianOthers: number
    medianOrdersBuyers: number
    medianOrdersOthers: number
    bigCustomers: BigCustomer[]
    coreAmongBig: number
    noConsumables: number
  }
}

type OrderSide = {
  orders: number
  revenue: number
  aov: number
  median: number
  customers: number
}

type Invoice = {
  net: number
  dateUtc: number
  date: string
  year: number
  month: number
  account: string
  register: string
  finance: boolean
  hasMachine: boolean
  hasConsumable: boolean
  consumableNet: number
  machines: { net: number; code: string; desc: string; qty: number }[]
}

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function trendLabel(a: number, b: number, c: number): TrendLabel {
  if (a <= 0) return "Stable"
  const ratio = (c - a) / a
  if (b > a && c > b && c > a * 1.1) return "Growing"
  if (b < a && c < b && c < a * 0.9) return "Declining"
  if (ratio > 0.2) return "Growing (uneven)"
  if (ratio < -0.2) return "Declining (uneven)"
  return "Stable"
}

function categoryOf(description: string): string {
  return CONSUMABLE_CATEGORIES.find(([, pattern]) => pattern.test(description))?.[0] ?? "Other"
}

function machineType(description: string): string {
  return MACHINE_TYPES.find(([, pattern]) => pattern.test(description))?.[0] ?? "Other"
}

function customerType(name: string): string {
  return CUSTOMER_TYPES.find(([, pattern]) => pattern.test(name))?.[0] ?? "Unclassified"
}

function activityOf(dateUtc: number): Activity {
  if (dateUtc >= ACTIVE_FROM) return "Active"
  if (dateUtc >= SLOWING_FROM) return "Slowing"
  return "Gone quiet"
}

function segmentOf(orders: number, revenue: number): SegmentName {
  if (orders >= 6 && revenue >= 2000) return "Core regulars"
  if (orders >= 4) return "Regulars"
  if (orders >= 2) return "Occasional"
  return "One-off"
}

function priceBand(net: number): string {
  if (net <= 250) return "Under £250"
  if (net <= 1000) return "£250–1k"
  if (net <= 5000) return "£1k–5k"
  if (net < 20000) return "£5k–20k"
  return "£20k+"
}

const LIST_BANDS = ["Under £5", "£5–£20", "£20–£50", "£50–£100", "£100–£250", "£250–£1,000"]

function listBand(price: number): string {
  if (price < 5) return "Under £5"
  if (price < 20) return "£5–£20"
  if (price < 50) return "£20–£50"
  if (price < 100) return "£50–£100"
  if (price < 250) return "£100–£250"
  return "£250–£1,000"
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

function check(label: string, expected: number, actual: number, checks: Check[]) {
  const ok = expected === 0 ? Math.abs(actual) < 1 : Math.abs(actual - expected) / Math.abs(expected) <= 0.01
  checks.push({ label, expected, actual, ok })
}

function orderSide(invoices: Invoice[]): OrderSide {
  const customers = new Set(invoices.map((invoice) => invoice.account).filter(Boolean))
  const revenue = invoices.reduce((total, invoice) => total + invoice.net, 0)
  return {
    orders: invoices.length,
    revenue,
    aov: invoices.length ? revenue / invoices.length : 0,
    median: median(invoices.map((invoice) => invoice.net)),
    customers: customers.size,
  }
}

function reachCount(ranked: number[], total: number): number {
  let running = 0
  for (let index = 0; index < ranked.length; index += 1) {
    running += ranked[index]
    if (running >= total * 0.8) return index + 1
  }
  return ranked.length
}

function periodSnapshot(lines: SalesLine[], invoices: Map<string, Invoice>, filters: StoryFilters, start: number, end: number, label: string): StoryCompare {
  const positive = [...invoices.values()].filter((invoice) => invoice.register === "Inv" && invoice.net > 0 && invoice.dateUtc >= start && invoice.dateUtc <= end)
  const kind = (invoice: Invoice) => (invoice.hasMachine ? "machine" : invoice.hasConsumable ? "consumable" : "other")
  const opening = positive.filter((invoice) => filters.group === "all" || kind(invoice) === (filters.group === "machines" ? "machine" : "consumable"))
  const net = filters.group === "all"
    ? lines.filter((line) => line.dateUtc >= start && line.dateUtc <= end).reduce((total, line) => total + line.netAmount, 0)
    : opening.reduce((total, invoice) => total + invoice.net, 0)
  const orderRevenue = opening.reduce((total, invoice) => total + invoice.net, 0)
  const consumables = orderSide(positive.filter((invoice) => kind(invoice) === "consumable"))
  const machines = orderSide(positive.filter((invoice) => kind(invoice) === "machine"))
  const products = new Map<string, { revenue: number; invoices: Set<string> }>()
  const customers = new Map<string, { revenue: number; invoices: Set<string> }>()
  for (const line of lines) {
    if (!line.isConsumable || (!filters.includeFinance && line.isFinance) || !line.accountRef) continue
    if (line.dateUtc < start || line.dateUtc > end) continue
    const product = products.get(line.productCode) ?? { revenue: 0, invoices: new Set<string>() }
    product.revenue += line.netAmount
    product.invoices.add(line.invoiceNumber)
    products.set(line.productCode, product)
    const customer = customers.get(line.accountRef) ?? { revenue: 0, invoices: new Set<string>() }
    customer.revenue += line.netAmount
    customer.invoices.add(line.invoiceNumber)
    customers.set(line.accountRef, customer)
  }
  const rankedProducts = [...products.values()].sort((a, b) => b.revenue - a.revenue)
  const productTotal = rankedProducts.reduce((total, product) => total + product.revenue, 0)
  const activeCustomers = [...customers.values()].filter((row) => row.revenue > 0).sort((a, b) => b.revenue - a.revenue)
  const customerTotal = activeCustomers.reduce((total, row) => total + row.revenue, 0)
  return {
    label,
    net,
    orders: opening.length,
    customers: new Set(opening.map((invoice) => invoice.account).filter(Boolean)).size,
    aov: opening.length ? orderRevenue / opening.length : 0,
    median: median(opening.map((invoice) => invoice.net)),
    consumableOrders: consumables.orders,
    consumableRevenue: consumables.revenue,
    machineOrders: machines.orders,
    machineRevenue: machines.revenue,
    productsSold: rankedProducts.filter((product) => product.revenue > 0).length,
    productsTo80: reachCount(rankedProducts.map((product) => product.revenue), productTotal),
    productTop20: productTotal ? rankedProducts.slice(0, 20).reduce((total, product) => total + product.revenue, 0) / productTotal : 0,
    longTail: [...products.values()].filter((product) => product.invoices.size <= 2 && (product.revenue !== 0 || product.invoices.size > 0)).length,
    custCount: activeCustomers.length,
    custTo80: reachCount(activeCustomers.map((row) => row.revenue), customerTotal),
    custTop20: customerTotal ? activeCustomers.slice(0, 20).reduce((total, row) => total + row.revenue, 0) / customerTotal : 0,
    oneCustomers: activeCustomers.filter((row) => row.invoices.size === 1).length,
  }
}

export function buildStory(lines: SalesLine[], filters: StoryFilters): StoryModel {
  const span = windowSpan(filters.window)
  const start = span.start
  const end = span.end
  const windowLabel = span.label
  const names = latestNames(lines)
  const invoices = new Map<string, Invoice>()
  const ever = new Set<string>()
  const listPrices = new Map<string, number>()

  type ProductAgg = {
    code: string
    desc: string
    revenue: number
    invoices: Set<string>
    customers: Map<string, number>
    buyerUnits: Map<string, number>
    units: [number, number, number]
    fullUnits: [number, number]
    windowUnits: number
    revJan: [number, number]
    custUnits: Map<string, [number, number]>
  }
  const products = new Map<string, ProductAgg>()
  type CustomerAgg = {
    revenue: number
    invoices: Set<string>
    lastUtc: number
    lastDate: string
    y2025: number
    y2026: number
    products: Map<string, { name: string; net: number; units: number }>
  }
  const customers = new Map<string, CustomerAgg>()
  const latestAny = new Map<string, number>()
  const priorCust = new Map<string, CustomerAgg>()
  const latestCust = new Map<string, CustomerAgg>()

  const touch = (bucket: Map<string, CustomerAgg>, account: string, invoice: string, dateUtc: number, date: string, net: number, code: string, desc: string, qty: number, year?: number) => {
    const row = bucket.get(account) ?? { revenue: 0, invoices: new Set<string>(), lastUtc: 0, lastDate: "", y2025: 0, y2026: 0, products: new Map() }
    row.revenue += net
    row.invoices.add(invoice)
    if (dateUtc >= row.lastUtc) {
      row.lastUtc = dateUtc
      row.lastDate = date
    }
    if (year === 2025) row.y2025 += net
    if (year === 2026) row.y2026 += net
    const item = row.products.get(code) ?? { name: displayProduct(desc), net: 0, units: 0 }
    item.net += net
    item.units += qty
    row.products.set(code, item)
    bucket.set(account, row)
  }

  for (const line of lines) {
    const invoice = invoices.get(line.invoiceNumber) ?? {
      net: 0,
      dateUtc: line.dateUtc,
      date: line.invoiceDate,
      year: line.year,
      month: line.month,
      account: line.accountRef,
      register: line.registerType,
      finance: false,
      hasMachine: false,
      hasConsumable: false,
      consumableNet: 0,
      machines: [],
    }
    invoice.net += line.netAmount
    if (line.dateUtc < invoice.dateUtc) {
      invoice.dateUtc = line.dateUtc
      invoice.date = line.invoiceDate
      invoice.year = line.year
      invoice.month = line.month
    }
    if (line.accountRef) invoice.account = line.accountRef
    if (line.registerType) invoice.register = line.registerType
    if (line.isFinance) invoice.finance = true
    if (line.isEquipment) {
      invoice.hasMachine = true
      invoice.machines.push({ net: line.netAmount, code: line.productCode, desc: line.description, qty: line.quantity })
    }
    if (line.isConsumable) {
      invoice.hasConsumable = true
      invoice.consumableNet += line.netAmount
      if (line.unitPrice > 0) listPrices.set(line.productCode, line.unitPrice)
      if (line.quantity !== 0 || line.netAmount !== 0) ever.add(line.productCode)
    }
    invoices.set(line.invoiceNumber, invoice)

    const financeOut = !filters.includeFinance && line.isFinance
    if (!line.isConsumable || financeOut || !line.accountRef) continue
    if (!latestAny.has(line.accountRef) || line.dateUtc >= (latestAny.get(line.accountRef) ?? 0)) latestAny.set(line.accountRef, line.dateUtc)
    const inWindow = line.dateUtc >= start && line.dateUtc <= end
    if (inWindow) {
      const product = products.get(line.productCode) ?? {
        code: line.productCode,
        desc: line.description,
        revenue: 0,
        invoices: new Set<string>(),
        customers: new Map<string, number>(),
        buyerUnits: new Map<string, number>(),
        units: [0, 0, 0],
        fullUnits: [0, 0],
        windowUnits: 0,
        revJan: [0, 0],
        custUnits: new Map<string, [number, number]>(),
      }
      if (!product.desc && line.description) product.desc = line.description
      product.revenue += line.netAmount
      product.invoices.add(line.invoiceNumber)
      product.customers.set(line.accountRef, (product.customers.get(line.accountRef) ?? 0) + line.netAmount)
      product.buyerUnits.set(line.accountRef, (product.buyerUnits.get(line.accountRef) ?? 0) + line.quantity)
      product.windowUnits += line.quantity
      products.set(line.productCode, product)
      touch(customers, line.accountRef, line.invoiceNumber, line.dateUtc, line.invoiceDate, line.netAmount, line.productCode, line.description || line.productCode, line.quantity, line.month <= 9 ? line.year : undefined)
    }
    if (line.month <= 9 && line.year >= 2024 && line.year <= 2026) {
      const product = products.get(line.productCode) ?? {
        code: line.productCode,
        desc: line.description,
        revenue: 0,
        invoices: new Set<string>(),
        customers: new Map<string, number>(),
        buyerUnits: new Map<string, number>(),
        units: [0, 0, 0],
        fullUnits: [0, 0],
        windowUnits: 0,
        revJan: [0, 0],
        custUnits: new Map<string, [number, number]>(),
      }
      if (!product.desc && line.description) product.desc = line.description
      product.units[line.year - 2024] += line.quantity
      if (line.year === 2024 || line.year === 2026) {
        const pair = product.custUnits.get(line.accountRef) ?? [0, 0]
        pair[line.year === 2024 ? 0 : 1] += line.quantity
        product.custUnits.set(line.accountRef, pair)
        product.revJan[line.year === 2024 ? 0 : 1] += line.netAmount
      }
      products.set(line.productCode, product)
    }
    if (line.year === 2024 || line.year === 2025) {
      const product = products.get(line.productCode)
      if (product) product.fullUnits[line.year - 2024] += line.quantity
    }
    if (line.dateUtc >= PRIOR_START && line.dateUtc <= PRIOR_END) {
      touch(priorCust, line.accountRef, line.invoiceNumber, line.dateUtc, line.invoiceDate, line.netAmount, line.productCode, line.description || line.productCode, line.quantity)
    }
    if (line.dateUtc >= LATEST_START && line.dateUtc <= AS_OF) {
      touch(latestCust, line.accountRef, line.invoiceNumber, line.dateUtc, line.invoiceDate, line.netAmount, line.productCode, line.description || line.productCode, line.quantity)
    }
  }

  const positive = [...invoices.values()].filter((invoice) => invoice.register === "Inv" && invoice.net > 0 && invoice.dateUtc >= start && invoice.dateUtc <= end)
  const positiveIds = new Set(positive)
  const mix: StoryMixLine[] = []
  for (const line of lines) {
    if (!line.isConsumable && !line.isEquipment) continue
    const invoice = invoices.get(line.invoiceNumber)
    if (!invoice || !positiveIds.has(invoice)) continue
    const accountName = (line.accountRef && names.get(line.accountRef)) || displayCustomer(line.customerName || line.accountRef || "")
    mix.push({
      year: invoice.year,
      month: invoice.month,
      category: line.isEquipment ? machineType(line.description) : categoryOf(line.description),
      group: line.isEquipment ? "machine" : "consumable",
      band: priceBand(line.unitPrice > 0 ? line.unitPrice : line.quantity ? Math.abs(line.netAmount / line.quantity) : 0),
      type: customerType(accountName),
      account: line.accountRef || line.invoiceNumber,
      customer: accountName || "Unknown",
      code: line.productCode,
      name: displayProduct(line.description || line.productCode),
      net: line.netAmount,
      units: line.quantity,
      price: line.unitPrice,
      invoice: line.invoiceNumber,
    })
  }
  const typed = (invoice: Invoice) => (invoice.hasMachine ? "machine" : invoice.hasConsumable ? "consumable" : "other")
  const opening = positive.filter((invoice) => filters.group === "all" || typed(invoice) === (filters.group === "machines" ? "machine" : "consumable"))
  const net = filters.group === "all"
    ? lines.filter((line) => line.dateUtc >= start && line.dateUtc <= end).reduce((total, line) => total + line.netAmount, 0)
    : opening.reduce((total, invoice) => total + invoice.net, 0)
  const orderRevenue = opening.reduce((total, invoice) => total + invoice.net, 0)
  const histogramEdges = [10, 20, 40, 80, 160, 320, 640, 1250, 2500, 5000, 10000, 20000, 40000, 100000]
  const histogram = histogramEdges.slice(0, -1).map((edge, index) => ({
    label: index === histogramEdges.length - 2 ? `£${Math.round(edge / 1000)}k+` : `£${edge >= 1000 ? `${Math.round(edge / 1000)}k` : edge}`,
    orders: 0,
    from: edge,
    to: histogramEdges[index + 1],
  }))
  for (const invoice of opening) {
    const bin = histogram.find((item, index) => invoice.net >= item.from && (index === histogram.length - 1 || invoice.net < item.to))
    if (bin) bin.orders += 1
    else if (invoice.net < histogram[0].from && histogram[0]) histogram[0].orders += 1
  }
  const mean = opening.length ? orderRevenue / opening.length : 0
  const med = median(opening.map((invoice) => invoice.net))
  const binLabel = (value: number) => histogram.find((item, index) => value >= item.from && (index === histogram.length - 1 || value < item.to))?.label ?? histogram[0]?.label ?? ""

  const consumableOrders = positive.filter((invoice) => typed(invoice) === "consumable")
  const machineOrders = positive.filter((invoice) => typed(invoice) === "machine")
  const otherOrders = positive.filter((invoice) => typed(invoice) === "other")
  const bandOrder = ["Under £250", "£250–1k", "£1k–5k", "£5k–20k", "£20k+"]
  const bandMap = new Map(bandOrder.map((label) => [label, { label, orders: 0, revenue: 0 }]))
  for (const invoice of positive) {
    const band = bandMap.get(priceBand(invoice.net))
    if (!band) continue
    band.orders += 1
    band.revenue += invoice.net
  }
  const aovTrend = { consumables: [0, 0, 0], machines: [0, 0, 0] }
  for (const kind of ["consumable", "machine"] as const) {
    for (const year of [2024, 2025, 2026]) {
      const rows = [...invoices.values()].filter((invoice) => invoice.register === "Inv" && invoice.net > 0 && invoice.year === year && invoice.month <= 9 && typed(invoice) === kind)
      const revenue = rows.reduce((total, invoice) => total + invoice.net, 0)
      aovTrend[kind === "consumable" ? "consumables" : "machines"][year - 2024] = rows.length ? revenue / rows.length : 0
    }
  }

  const productRows: StoryProduct[] = [...products.values()].map((product) => {
    const customerRevenue = [...product.customers.entries()].sort((a, b) => b[1] - a[1])
    const topShare = product.revenue > 0 && customerRevenue.length ? customerRevenue[0][1] / product.revenue : 0
    const single = topShare >= 0.8
    const singleName = single ? names.get(customerRevenue[0][0]) ?? customerRevenue[0][0] : ""
    const delta = product.units[2] - product.units[0]
    let driver = "—"
    if (singleName) driver = `${singleName} only`
    else if (Math.abs(delta) >= 1) {
      const moves = [...product.custUnits.entries()]
        .map(([account, units]) => ({ name: names.get(account) ?? account, from: units[0], to: units[1], change: units[1] - units[0] }))
        .filter((move) => (delta < 0 ? move.change < 0 : move.change > 0))
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      const top = moves[0]
      if (!top || Math.abs(top.change) / Math.abs(delta) < 0.35) driver = "broad-based"
      else {
        driver = moves
          .filter((move) => Math.abs(move.change) / Math.abs(delta) >= 0.2)
          .slice(0, 3)
          .map((move) => `${move.name} (${Math.round(move.from).toLocaleString("en-GB")} → ${Math.round(move.to).toLocaleString("en-GB")})`)
          .join(", ")
      }
    }
    return {
      code: product.code,
      name: displayProduct(product.desc || product.code),
      category: categoryOf(product.desc || product.code),
      revenue: product.revenue,
      customers: product.customers.size,
      invoices: product.invoices.size,
      units24: product.windowUnits,
      units: product.units.map((value) => Math.round(value)) as [number, number, number],
      fullUnits: product.fullUnits.map((value) => Math.round(value)) as [number, number],
      trend: trendLabel(product.units[0], product.units[1], product.units[2]),
      singleCustomer: single,
      driver,
      change: product.revJan[1] - product.revJan[0],
      buyers: [...product.customers.entries()].map(([account, revenue]) => ({
        account,
        name: names.get(account) ?? account,
        revenue,
        units: product.buyerUnits.get(account) ?? 0,
      })),
    }
  })
  const rankedProducts = [...productRows].sort((a, b) => b.revenue - a.revenue)
  const productTotal = rankedProducts.reduce((total, product) => total + product.revenue, 0)
  let running = 0
  let to80 = rankedProducts.length
  for (let index = 0; index < rankedProducts.length; index += 1) {
    running += rankedProducts[index].revenue
    if (running >= productTotal * 0.8) {
      to80 = index + 1
      break
    }
  }
  const sold = rankedProducts.filter((product) => product.revenue > 0).length
  const longTail = productRows.filter((product) => product.invoices <= 2 && (product.revenue !== 0 || product.invoices > 0)).length
  const pareto = rankedProducts.slice(0, to80).map((product, index) => {
    const cum = rankedProducts.slice(0, index + 1).reduce((total, item) => total + item.revenue, 0)
    return { label: String(index + 1), revenue: product.revenue, cum: productTotal ? (cum / productTotal) * 100 : 0, tail: false }
  })
  const tailRevenue = rankedProducts.slice(to80).reduce((total, product) => total + product.revenue, 0)
  if (tailRevenue > 0) pareto.push({ label: "Tail", revenue: tailRevenue, cum: 100, tail: true })
  const categoryRevenue = new Map<string, number>()
  for (const product of productRows) categoryRevenue.set(product.category, (categoryRevenue.get(product.category) ?? 0) + product.revenue)
  const categories = [...categoryRevenue.entries()]
    .map(([name, revenue]) => ({ name, revenue, share: productTotal ? revenue / productTotal : 0 }))
    .sort((a, b) => b.revenue - a.revenue)
  const movers = productRows.filter((product) => product.change !== 0 && (products.get(product.code)?.revJan[0] ?? 0) + (products.get(product.code)?.revJan[1] ?? 0) >= 1500)
  const growers = [...movers].sort((a, b) => b.change - a.change).slice(0, 10).map((product) => ({ name: product.name, code: product.code, change: product.change, units: product.units, driver: product.driver }))
  const decliners = [...movers].sort((a, b) => a.change - b.change).slice(0, 10).map((product) => ({ name: product.name, code: product.code, change: product.change, units: product.units, driver: product.driver }))
  const byUnits = [...productRows].sort((a, b) => b.units24 - a.units24)[0]
  const byReach = [...productRows].sort((a, b) => b.customers - a.customers).slice(0, 2)

  const activeCustomers = [...customers.entries()].filter(([, row]) => row.revenue > 0)
  const customerTotal = activeCustomers.reduce((total, [, row]) => total + row.revenue, 0)
  const storyCustomers: StoryCustomer[] = activeCustomers.map(([account, row]) => {
    const orders = row.invoices.size
    const catalogue = [...row.products.entries()]
      .map(([code, item]) => {
        const list = listPrices.get(code)
        const price = list && list > 0 ? list : item.units ? Math.abs(item.net / item.units) : 0
        return { code, name: item.name, net: item.net, units: item.units, band: listBand(price) }
      })
      .sort((a, b) => b.net - a.net || b.units - a.units)
    const name = names.get(account) ?? account
    const spendChange = row.y2025 ? ((row.y2026 - row.y2025) / row.y2025) * 100 : null
    return {
      account,
      name,
      segment: segmentOf(orders, row.revenue),
      revenue: row.revenue,
      orders,
      aov: orders ? row.revenue / orders : 0,
      products: row.products.size,
      lastDate: row.lastDate,
      lastUtc: row.lastUtc,
      activity: activityOf(latestAny.get(account) ?? row.lastUtc),
      spendChange,
      topProducts: catalogue.slice(0, 3).map((item) => item.name).join(", "),
      catalogue,
      multiSite: MULTISITE_RE.test(name),
      type: customerType(name),
    }
  })
  const segments: StorySegment[] = (["Core regulars", "Regulars", "Occasional", "One-off"] as SegmentName[]).map((name) => {
    const rows = storyCustomers.filter((customer) => customer.segment === name)
    return {
      name,
      customers: rows.length,
      revenue: rows.reduce((total, customer) => total + customer.revenue, 0),
      medianAov: median(rows.map((customer) => customer.aov)),
      medianOrders: median(rows.map((customer) => customer.orders)),
      quiet: rows.filter((customer) => customer.activity === "Gone quiet").length,
    }
  })
  const customersByRevenue = [...storyCustomers].sort((a, b) => b.revenue - a.revenue)
  let customerRunning = 0
  let customersTo80 = customersByRevenue.length
  for (let index = 0; index < customersByRevenue.length; index += 1) {
    customerRunning += customersByRevenue[index].revenue
    if (customerRunning >= customerTotal * 0.8) {
      customersTo80 = index + 1
      break
    }
  }
  const typeCategory = new Map<string, Map<string, number>>()
  const typeCustomers = new Map<string, Set<string>>()
  const productCategory = new Map(productRows.map((product) => [product.code, product.category]))
  for (const customer of storyCustomers) {
    typeCustomers.set(customer.type, (typeCustomers.get(customer.type) ?? new Set()).add(customer.account))
    const cells = typeCategory.get(customer.type) ?? new Map<string, number>()
    for (const item of customer.catalogue) {
      const category = productCategory.get(item.code) ?? categoryOf(item.name)
      cells.set(category, (cells.get(category) ?? 0) + item.net)
    }
    typeCategory.set(customer.type, cells)
  }
  const heatmapCategories = categories.map((category) => category.name).slice(0, 8)
  const heatmap = [...typeCategory.entries()]
    .map(([type, cells]) => {
      const total = [...cells.values()].reduce((sum, value) => sum + value, 0)
      return {
        type,
        revenue: total,
        customers: typeCustomers.get(type)?.size ?? 0,
        cells: heatmapCategories.map((category) => ({ category, share: total ? (cells.get(category) ?? 0) / total : 0 })),
        pattern: heatmapCategories
          .map((category) => ({ category, share: total ? (cells.get(category) ?? 0) / total : 0 }))
          .sort((a, b) => b.share - a.share)
          .slice(0, 3)
          .filter((item) => item.share >= 0.08)
          .map((item) => `${item.category} ${Math.round(item.share * 100)}%`)
          .join(", "),
      }
    })
    .sort((a, b) => b.revenue - a.revenue)

  const typeBand = new Map<string, Map<string, number>>()
  const bandRevenue = new Map<string, number>()
  const bandProducts = new Map<string, Set<string>>()
  for (const customer of storyCustomers) {
    const cells = typeBand.get(customer.type) ?? new Map<string, number>()
    for (const item of customer.catalogue) {
      cells.set(item.band, (cells.get(item.band) ?? 0) + item.net)
      bandRevenue.set(item.band, (bandRevenue.get(item.band) ?? 0) + item.net)
      if (item.net !== 0) {
        const codes = bandProducts.get(item.band) ?? new Set<string>()
        codes.add(item.code)
        bandProducts.set(item.band, codes)
      }
    }
    typeBand.set(customer.type, cells)
  }
  const priceHeatmap = heatmap.map((row) => {
    const cells = typeBand.get(row.type) ?? new Map<string, number>()
    const total = [...cells.values()].reduce((sum, value) => sum + value, 0)
    return {
      type: row.type,
      cells: LIST_BANDS.map((band) => ({ band, share: total ? (cells.get(band) ?? 0) / total : 0 })),
    }
  })
  const priceSummary = LIST_BANDS.map((band) => ({
    band,
    revenue: bandRevenue.get(band) ?? 0,
    share: customerTotal ? (bandRevenue.get(band) ?? 0) / customerTotal : 0,
    products: bandProducts.get(band)?.size ?? 0,
  }))

  const goodAccounts = [...priorCust.entries()].filter(([, row]) => row.revenue >= 1000 || row.invoices.size >= 4)
  const winRow = (account: string, prior: CustomerAgg): WinRow => {
    const latest = latestCust.get(account)
    const purchases = [...prior.products.values()]
      .sort((a, b) => b.net - a.net || b.units - a.units)
      .map((item) => ({ name: item.name, net: item.net, units: item.units }))
    const bought = purchases.slice(0, 3).map((item) => item.name).join(", ")
    return {
      account,
      name: names.get(account) ?? account,
      prior: prior.revenue,
      priorOrders: prior.invoices.size,
      latest: latest?.revenue ?? 0,
      latestOrders: latest?.invoices.size ?? 0,
      lastDate: prior.lastDate,
      bought,
      purchases,
    }
  }
  const churnedRows = goodAccounts
    .filter(([account]) => (latestCust.get(account)?.revenue ?? 0) <= 0)
    .map(([account, prior]) => winRow(account, prior))
    .sort((a, b) => b.prior - a.prior)
  const halvedRows = goodAccounts
    .filter(([account, prior]) => {
      const latest = latestCust.get(account)?.revenue ?? 0
      return latest > 0 && latest < prior.revenue * 0.5
    })
    .map(([account, prior]) => winRow(account, prior))
    .sort((a, b) => b.prior - a.prior)
  const heldRows = goodAccounts.filter(([account, prior]) => (latestCust.get(account)?.revenue ?? 0) >= prior.revenue && (latestCust.get(account)?.revenue ?? 0) > 0)
  const easedRows = goodAccounts.filter(([account, prior]) => {
    const latest = latestCust.get(account)?.revenue ?? 0
    return latest > 0 && latest < prior.revenue && latest >= prior.revenue * 0.5
  })

  const bigInvoices = [...invoices.entries()].filter(([, invoice]) => invoice.register === "Inv" && invoice.net >= 20000)
  const bigTypes = new Map<string, { revenue: number; orders: number }>()
  const bigByAccount = new Map<string, { revenue: number; orders: number; firstUtc: number; firstDate: string; name: string }>()
  for (const [, invoice] of bigInvoices) {
    const main = [...invoice.machines].sort((a, b) => b.net - a.net)[0]
    const type = main ? machineType(main.desc) : "Other"
    const bucket = bigTypes.get(type) ?? { revenue: 0, orders: 0 }
    bucket.revenue += invoice.net
    bucket.orders += 1
    bigTypes.set(type, bucket)
    if (!invoice.account) continue
    const account = bigByAccount.get(invoice.account) ?? { revenue: 0, orders: 0, firstUtc: invoice.dateUtc, firstDate: invoice.date, name: names.get(invoice.account) ?? invoice.account }
    account.revenue += invoice.net
    account.orders += 1
    if (invoice.dateUtc < account.firstUtc) {
      account.firstUtc = invoice.dateUtc
      account.firstDate = invoice.date
    }
    bigByAccount.set(invoice.account, account)
  }
  const churnedAccounts = new Set(churnedRows.map((row) => row.account))
  const customerByAccount = new Map(storyCustomers.map((customer) => [customer.account, customer]))
  const bigCustomers: BigCustomer[] = [...bigByAccount.entries()]
    .map(([account, row]) => {
      const customer = customerByAccount.get(account)
      const name = row.name
      const finance = FINANCE_RE.test(name)
      const type = finance ? "Finance company" : TRADE_RE.test(name) ? "Trade / reseller" : customerType(name) === "Bakery / patisserie" ? "Bakery" : customerType(name)
      return {
        account,
        name,
        orders: row.orders,
        revenue: row.revenue,
        firstDate: row.firstDate,
        consumables: customer?.revenue ?? 0,
        segment: customer?.segment ?? "None",
        type,
        churned: churnedAccounts.has(account),
      }
    })
    .sort((a, b) => b.revenue - a.revenue)

  const machineTrends = new Map<string, [number, number, number]>()
  const modelAgg = new Map<string, MachineModel>()
  const firstMachine = new Map<string, { dateUtc: number; invoice: string }>()
  const accountInvoices = new Map<string, Invoice[]>()
  const modelInvoices = new Map<string, Set<string>>()
  for (const [number, invoice] of invoices) {
    if (invoice.account) {
      const list = accountInvoices.get(invoice.account) ?? []
      list.push(invoice)
      accountInvoices.set(invoice.account, list)
    }
    const seenCodes = new Set<string>()
    for (const machine of invoice.machines) {
      if (invoice.month <= 9 && invoice.year >= 2024 && invoice.year <= 2026) {
        const years = machineTrends.get(machineType(machine.desc)) ?? [0, 0, 0]
        years[invoice.year - 2024] += machine.net
        machineTrends.set(machineType(machine.desc), years)
      }
      const model = modelAgg.get(machine.code) ?? { code: machine.code, name: displayProduct(machine.desc), revenue: 0, units: 0, invoices: 0 }
      model.revenue += machine.net
      model.units += machine.qty
      modelAgg.set(machine.code, model)
      if (!seenCodes.has(machine.code)) {
        const invoicesForCode = modelInvoices.get(machine.code) ?? new Set<string>()
        invoicesForCode.add(number)
        modelInvoices.set(machine.code, invoicesForCode)
        seenCodes.add(machine.code)
      }
    }
    if (invoice.hasMachine && invoice.account) {
      const previous = firstMachine.get(invoice.account)
      if (!previous || invoice.dateUtc < previous.dateUtc || (invoice.dateUtc === previous.dateUtc && number < previous.invoice)) {
        firstMachine.set(invoice.account, { dateUtc: invoice.dateUtc, invoice: number })
      }
    }
  }
  for (const [code, model] of modelAgg) model.invoices = modelInvoices.get(code)?.size ?? 0
  const pure = new Set(lines.filter((line) => line.isPureFinance).map((line) => line.accountRef))
  const cohort = [...firstMachine.entries()].filter(([account, first]) => !pure.has(account) && first.dateUtc <= MACHINE_CUTOFF)
  let orderedAgain = 0
  let boughtConsumables = 0
  let becameRegular = 0
  let boughtAnother = 0
  for (const [account, first] of cohort) {
    const history = accountInvoices.get(account) ?? []
    const later = history.filter((invoice) => invoice.dateUtc > first.dateUtc)
    if (later.some((invoice) => invoice.register === "Inv" && invoice.net > 0)) orderedAgain += 1
    const consumableLater = later.filter((invoice) => invoice.hasConsumable && !invoice.finance)
    if (consumableLater.length) boughtConsumables += 1
    if (consumableLater.length >= 3) becameRegular += 1
    if (later.some((invoice) => invoice.hasMachine)) boughtAnother += 1
  }
  const machineAccounts = new Set([...firstMachine.keys()].filter((account) => !pure.has(account)))
  const buyerSpend: number[] = []
  const buyerOrders: number[] = []
  const otherSpend: number[] = []
  const otherOrderCounts: number[] = []
  for (const [account, row] of activeCustomers) {
    if (machineAccounts.has(account)) {
      buyerSpend.push(row.revenue)
      buyerOrders.push(row.invoices.size)
    } else {
      otherSpend.push(row.revenue)
      otherOrderCounts.push(row.invoices.size)
    }
  }
  const soldModels = [...modelAgg.values()].filter((model) => model.revenue > 0).sort((a, b) => b.revenue - a.revenue)
  const modelTotal = soldModels.reduce((total, model) => total + model.revenue, 0)
  let modelRunning = 0
  let modelsTo80 = soldModels.length
  for (let index = 0; index < soldModels.length; index += 1) {
    modelRunning += soldModels[index].revenue
    if (modelRunning >= modelTotal * 0.8) {
      modelsTo80 = index + 1
      break
    }
  }
  const bigRevenue = bigInvoices.reduce((total, [, invoice]) => total + invoice.net, 0)
  const ovenMixer = (bigTypes.get("Ovens")?.revenue ?? 0) + (bigTypes.get("Mixers")?.revenue ?? 0)

  const checks: Check[] = []
  if (filters.group === "all" && filters.window === "last24" && !filters.includeFinance) {
    check("Net sales", 4118952, Math.round(net), checks)
    check("Orders", 6396, opening.length, checks)
    check("Order customers", 1968, new Set(opening.map((invoice) => invoice.account).filter(Boolean)).size, checks)
    check("Average order", 651, Math.round(mean), checks)
    check("Median order", 156, Math.round(med), checks)
    check("Consumable orders", 6175, consumableOrders.length, checks)
    check("Consumable revenue", 1670037, Math.round(consumableOrders.reduce((total, invoice) => total + invoice.net, 0)), checks)
    check("Machine orders", 197, machineOrders.length, checks)
    check("Machine revenue", 2489231, Math.round(machineOrders.reduce((total, invoice) => total + invoice.net, 0)), checks)
    check("Products sold", 864, sold, checks)
    check("Products to 80%", 129, to80, checks)
    check("Long tail", 332, longTail, checks)
    check("Core regulars", 112, segments[0].customers, checks)
    check("Core revenue", 903675, Math.round(segments[0].revenue), checks)
    check("Regulars", 307, segments[1].customers, checks)
    check("One-off customers", 994, segments[3].customers, checks)
    check("Customers to 80%", 404, customersTo80, checks)
    check("Good customers", 269, goodAccounts.length, checks)
    check("Churned", 43, churnedRows.length, checks)
    check("Churned revenue", 85392, Math.round(churnedRows.reduce((total, row) => total + row.prior, 0)), checks)
    check("Halved", 78, halvedRows.length, checks)
    check("Halved loss", 113020, Math.round(halvedRows.reduce((total, row) => total + (row.prior - row.latest), 0)), checks)
    check("Big orders", 45, bigInvoices.length, checks)
    check("Big revenue", 1477334, Math.round(bigRevenue), checks)
    check("Machine cohort", 132, cohort.length, checks)
    check("Median machine-buyer sundries", 921, Math.round(median(buyerSpend)), checks)
    check("Median other sundries", 207, Math.round(median(otherSpend)), checks)
  }

  const compares = compareSpans(filters.window).map((item) => periodSnapshot(lines, invoices, filters, item.start, item.end, item.label))

  return {
    filters,
    meetingCut: filters.group === "all" && filters.window === "last24" && !filters.includeFinance,
    windowLabel,
    compares,
    checks,
    mix,
    chapter1: {
      net,
      orders: opening.length,
      customers: new Set(opening.map((invoice) => invoice.account).filter(Boolean)).size,
      aov: opening.length ? orderRevenue / opening.length : 0,
      median: med,
      histogram: histogram.map(({ label, orders, from, to }) => ({ label, orders, from, to })),
      medianBin: binLabel(med),
      meanBin: binLabel(mean),
    },
    chapter2: {
      consumables: orderSide(consumableOrders),
      machines: orderSide(machineOrders),
      otherOrders: otherOrders.length,
      otherRevenue: otherOrders.reduce((total, invoice) => total + invoice.net, 0),
      bands: bandOrder.map((label) => bandMap.get(label)!),
      machineUnder1000: positive.filter((invoice) => invoice.net <= 1000 && invoice.hasMachine).length,
      bigWithoutMachine: positive.filter((invoice) => invoice.net >= 20000 && !invoice.hasMachine).length,
      aovTrend,
    },
    chapter3: {
      sold,
      ever: ever.size,
      to80,
      top20Share: productTotal ? rankedProducts.slice(0, 20).reduce((total, product) => total + product.revenue, 0) / productTotal : 0,
      longTail,
      total: productTotal,
      pareto,
      categories,
      products: rankedProducts,
      growers,
      decliners,
      byUnits: byUnits ? { name: byUnits.name, code: byUnits.code, units: byUnits.units24, customers: byUnits.customers } : { name: "—", code: "", units: 0, customers: 0 },
      byReach: byReach.map((product) => ({ name: product.name, code: product.code, customers: product.customers })),
    },
    chapter4: {
      customers: storyCustomers.length,
      total: customerTotal,
      to80: customersTo80,
      top20Share: customerTotal ? customersByRevenue.slice(0, 20).reduce((total, customer) => total + customer.revenue, 0) / customerTotal : 0,
      top50Share: customerTotal ? customersByRevenue.slice(0, 50).reduce((total, customer) => total + customer.revenue, 0) / customerTotal : 0,
      oneShareCustomers: storyCustomers.length ? segments[3].customers / storyCustomers.length : 0,
      oneShareRevenue: customerTotal ? segments[3].revenue / customerTotal : 0,
      segments,
      top: customersByRevenue.slice(0, 20),
      roster: customersByRevenue,
      types: heatmap.map((row) => ({ type: row.type, customers: row.customers, revenue: row.revenue, pattern: row.pattern })),
      heatmap: heatmap.map((row) => ({ type: row.type, cells: row.cells })),
      categories: heatmapCategories,
      priceBands: LIST_BANDS,
      priceHeatmap,
      priceSummary,
      bestShare: customerTotal && customersByRevenue[0] ? customersByRevenue[0].revenue / customerTotal : 0,
      bestName: customersByRevenue[0]?.name ?? "",
    },
    chapter5: {
      good: goodAccounts.length,
      goodRevenue: goodAccounts.reduce((total, [, row]) => total + row.revenue, 0),
      churned: churnedRows,
      halved: halvedRows,
      churnedRevenue: churnedRows.reduce((total, row) => total + row.prior, 0),
      halvedLoss: halvedRows.reduce((total, row) => total + (row.prior - row.latest), 0),
      held: heldRows.length,
      heldRevenue: heldRows.reduce((total, [, prior]) => total + prior.revenue, 0),
      eased: easedRows.length,
      easedRevenue: easedRows.reduce((total, [account, prior]) => total + (prior.revenue - (latestCust.get(account)?.revenue ?? 0)), 0),
    },
    chapter6: {
      orders: bigInvoices.length,
      revenue: bigRevenue,
      aov: bigInvoices.length ? bigRevenue / bigInvoices.length : 0,
      customers: bigByAccount.size,
      types: [...bigTypes.entries()].map(([type, row]) => ({ type, revenue: row.revenue, orders: row.orders })).sort((a, b) => b.revenue - a.revenue),
      ovenMixerShare: bigRevenue ? ovenMixer / bigRevenue : 0,
      trends: [...machineTrends.entries()]
        .map(([type, years]) => ({ type, years: years.map((value) => value) as [number, number, number], trend: trendLabel(years[0], years[1], years[2]) }))
        .sort((a, b) => b.years[0] + b.years[1] + b.years[2] - (a.years[0] + a.years[1] + a.years[2])),
      models: soldModels.slice(0, 12),
      modelCount: soldModels.length,
      modelsTo80,
      cohort: cohort.length,
      orderedAgain,
      boughtConsumables,
      becameRegular,
      boughtAnother,
      medianBuyers: median(buyerSpend),
      medianOthers: median(otherSpend),
      medianOrdersBuyers: median(buyerOrders),
      medianOrdersOthers: median(otherOrderCounts),
      bigCustomers,
      coreAmongBig: bigCustomers.filter((customer) => customer.segment === "Core regulars").length,
      noConsumables: bigCustomers.filter((customer) => customer.consumables <= 0).length,
    },
  }
}

export function loadStory(filters: StoryFilters): StoryModel {
  return buildStory(loadLines(), filters)
}
