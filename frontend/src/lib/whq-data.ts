import customersCsv from "../../data/Untitled spreadsheet - Customers.csv?raw"
import ordersCsv from "../../data/Untitled spreadsheet - Orders.csv?raw"
import membershipsCsv from "../../data/Untitled spreadsheet - Memberships.csv?raw"
import productsCsv from "../../data/Untitled spreadsheet - Products.csv?raw"
import memberpressCsv from "../../data/Memberpress export Feb 2024 May 2026 ANON - Memberpress export Feb 2024 May 2026 (1).csv?raw"
import memberfulCsv from "../../data/Memberful Member export May 2026 to Nov 2026 ANON - Memberful Member export May 2026 to Nov 2026 (2).csv?raw"

const MEMBERPRESS_FILE = "Memberpress export Feb 2024 May 2026 ANON - Memberpress export Feb 2024 May 2026 (1).csv"
const MEMBERFUL_FILE = "Memberful Member export May 2026 to Nov 2026 ANON - Memberful Member export May 2026 to Nov 2026 (2).csv"

/** List prices used only by the membership run-rate and auto-renew value definitions. */
export const MONTHLY_LIST_PRICE = 20
export const ANNUAL_LIST_PRICE = 190

const SEGMENT_A_MIN = 300
const SEGMENT_B_MIN = 100
const SEGMENT_C_MIN = 0.01
const SEGMENT_B_MAX = 299.99
const SEGMENT_C_MAX = 99.99

const PAID_NOW = new Set(["Monthly - active", "Annual - active"])
const PAID_PLANS = new Set(["Monthly", "Annual"])
export const AUTO_RENEW_CUTOFF = "2027-02-28"
export const REPEAT_QUIET_BEFORE = "2026-06-01"
export const UNRECORDED_LOCATION = "Not recorded (since Jun 2026)"
export const NO_ANSWER = "(No answer)"
export const NO_POSTCODE = "(No postcode)"

export type Customer = {
  customerId: string
  currentMembership: string
  mfPlan: string
  mpCurrentPlan: string
  mfActive: boolean | null
  mfAutoRenew: boolean | null
  mfExpiry: string | null
  mfCreated: string | null
  mfMigrated: boolean | null
  acquisitionChannel: string
  signupGoal: string
  retreatBookings: number | null
  retreatRevenue: number | null
  membershipRevenue: number | null
  donationRevenue: number | null
  totalRevenue: number | null
  everPaidMember: boolean | null
  isRetreatCustomer: boolean | null
  lastWooOrder: string | null
  lastActivity: string | null
  postcodeArea: string
  mpLoginCount: number | null
  mpLastLogin: string | null
  mpEverMonthly: boolean | null
  mpEverAnnual: boolean | null
  mpTotalSpent: number | null
  mfTotalSpend: number | null
  mpFirstTxn: string | null
  mpLastTxn: string | null
}

export type Order = {
  customerId: string
  orderDate: string | null
  orderMonth: string
  isValidSale: boolean | null
  product: string
  category: string
  retreatLocation: string
  retreatDate: string | null
  quantity: number | null
  netRevenue: number | null
  discount: number | null
  coupon: string
  memberDiscountUsed: boolean | null
  orderDatetime: string | null
  flagMissingLineItems: boolean | null
}

export type MembershipRecord = {
  customerId: string
  platform: string
  plan: string
  productId: string
  state: string
  price: number | null
  joined: string | null
  lastPayment: string | null
}

export type ProductRecord = {
  category: string
  product: string
  revenue: number | null
}

export type DateWindow = { start: string | null; end: string | null }

export type WhqData = {
  customers: Customer[]
  orders: Order[]
  sourceOrders: Order[]
  memberships: MembershipRecord[]
  products: ProductRecord[]
  orderWindow: DateWindow | null
  signupWindow: DateWindow | null
  signupChannels: string[] | null
  signupPlans: string[] | null
  retreatView: boolean
}

export type NamedCount = { label: string; count: number; share: number | null }
export type ChannelConversion = { channel: string; signups: number; paid: number; conversion: number | null }
export type GoalConversion = { goal: string; signups: number; paid: number; conversion: number | null }
export type SignupMonth = { month: string; label: string; free: number; paid: number }
export type ExpiryMonth = { month: string; label: string; count: number }
export type ShopMonth = { month: string; label: string; retreat: number; other: number }
export type LocationRow = { location: string; revenue: number; places: number; customers: number }
export type BookingBucket = { label: string; count: number }
export type LeadTime = { median: number | null; included: number; buckets: BookingBucket[] }
export type PricePaidRow = { price: string; places: number; share: number | null; discount: number }
export type RetreatsPerCustomer = { label: string; count: number }
export type CategoryRow = { category: string; orders: number; revenue: number }
export type ProductOrderRow = { product: string; category: string; orders: number; revenue: number }
export type SegmentRow = {
  segment: string
  customers: number
  customerShare: number | null
  revenue: number
  revenueShare: number | null
  average: number | null
  paidNow: number
  retreatCustomers: number
}
export type ValueTypeRow = { type: string; customers: number; average: number | null }
export type BookingAverageRow = { type: string; customers: number; average: number | null }
export type CustomerGroupRow = {
  group: string
  customers: number
  revenue: number
  average: number | null
  segments: { segment: string; customers: number }[]
}
export type RevenueStream = { stream: string; revenue: number; share: number | null }
export type StatusRow = { status: string; customers: number; share: number | null }
export type StorySection = { step: string; title: string; paragraphs: string[] }
export type FindingCard = { label: string; paragraphs: string[] }
export type Kpi = {
  key?: string
  label: string
  value: string
  lines: { text: string; direction: "up" | "down" | "flat"; good?: "up" | "down" }[]
  caption: string
  tone?: "gold" | "red"
  badge?: string
}

function parseCsv(text: string): { header: string[]; rows: Record<string, string>[] } {
  const source = text.replace(/^\uFEFF/, "")
  const table: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 1
        } else quoted = false
      } else field += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1
      row.push(field)
      if (row.some((cell) => cell.length > 0)) table.push(row)
      row = []
      field = ""
    } else field += char
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    if (row.some((cell) => cell.length > 0)) table.push(row)
  }
  const [header = [], ...body] = table
  return {
    header,
    rows: body.map((cells) => {
      const record: Record<string, string> = {}
      header.forEach((name, index) => {
        record[name] = cells[index] ?? ""
      })
      return record
    }),
  }
}

function assertHeaders(header: string[], required: string[], file: string) {
  const missing = required.filter((column) => !header.includes(column))
  if (missing.length) throw new Error(`${file} is missing ${missing.join(", ")}`)
}

function parseNumber(value: string): number | null {
  const cleaned = value.trim().replace(/£/g, "").replace(/,/g, "")
  if (!cleaned) return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

function parseLeadingNumber(value: string): number | null {
  const match = value.trim().replace(/,/g, "").match(/(\d+(?:\.\d+)?)/)
  if (!match) return null
  const parsed = Number(match[1])
  return Number.isFinite(parsed) ? parsed : null
}

function parseBool(value: string): boolean | null {
  const cleaned = value.trim().toLowerCase()
  if (cleaned === "true") return true
  if (cleaned === "false") return false
  return null
}

function parseDate(value: string): string | null {
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : null
}

function blank(value: string): string {
  return value.trim()
}

function amount(value: number | null): number {
  return value ?? 0
}

function isPaidNow(customer: Customer): boolean {
  return PAID_NOW.has(customer.currentMembership)
}

function isNewSignup(customer: Customer): boolean {
  return customer.mfMigrated === false && customer.mfCreated != null
}

function isPaidPlan(plan: string): boolean {
  return PAID_PLANS.has(plan)
}

function isAnnualAutoRenewOff(customer: Customer): boolean {
  return customer.mfPlan === "Annual" && customer.mfActive === true && customer.mfAutoRenew === false
}

function monthLabel(month: string): string {
  const match = month.match(/^(\d{4})-(\d{2})$/)
  if (!match) return month || "—"
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })
}

function share(part: number, whole: number): number | null {
  if (!whole) return null
  return part / whole
}

function mean(values: number[]): number | null {
  if (!values.length) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((left, right) => left - right)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2) return sorted[mid]
  return (sorted[mid - 1] + sorted[mid]) / 2
}

function dayNumber(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  return Date.UTC(year, month - 1, day) / 86400000
}

function loadCustomers(text: string): Customer[] {
  const parsed = parseCsv(text)
  assertHeaders(parsed.header, ["customer_id", "current_membership", "mf_plan", "mp_current_plan", "membership_revenue", "total_revenue", "mf_migrated", "mf_created", "mf_total_spend", "is_retreat_customer", "ever_paid_member", "last_activity", "mp_login_count", "mp_last_login"], "Customers")
  return parsed.rows.map((row) => ({
    customerId: blank(row.customer_id),
    currentMembership: blank(row.current_membership),
    mfPlan: blank(row.mf_plan),
    mpCurrentPlan: blank(row.mp_current_plan),
    mfActive: parseBool(row.mf_active),
    mfAutoRenew: parseBool(row.mf_auto_renew),
    mfExpiry: parseDate(row.mf_expiry),
    mfCreated: parseDate(row.mf_created),
    mfMigrated: parseBool(row.mf_migrated),
    acquisitionChannel: blank(row.acquisition_channel),
    signupGoal: blank(row.signup_goal),
    retreatBookings: parseNumber(row.retreat_bookings),
    retreatRevenue: parseNumber(row.retreat_revenue),
    membershipRevenue: parseNumber(row.membership_revenue),
    donationRevenue: parseNumber(row.donation_revenue_memberful),
    totalRevenue: parseNumber(row.total_revenue),
    everPaidMember: parseBool(row.ever_paid_member),
    isRetreatCustomer: parseBool(row.is_retreat_customer),
    lastWooOrder: parseDate(row.last_woo_order),
    lastActivity: parseDate(row.last_activity),
    postcodeArea: blank(row.postcode_area),
    mpLoginCount: parseNumber(row.mp_login_count),
    mpLastLogin: parseDate(row.mp_last_login),
    mpEverMonthly: parseBool(row.mp_ever_monthly),
    mpEverAnnual: parseBool(row.mp_ever_annual),
    mpTotalSpent: parseNumber(row.mp_total_spent),
    mfTotalSpend: parseNumber(row.mf_total_spend),
    mpFirstTxn: parseDate(row.mp_first_txn),
    mpLastTxn: parseDate(row.mp_last_txn),
  }))
}

function loadOrders(text: string): Order[] {
  const parsed = parseCsv(text)
  assertHeaders(parsed.header, ["is_valid_sale", "net_revenue", "category", "product", "order_date", "order_month", "quantity"], "Orders")
  return parsed.rows.map((row) => ({
    customerId: blank(row.customer_id),
    orderDate: parseDate(row.order_date),
    orderMonth: blank(row.order_month),
    isValidSale: parseBool(row.is_valid_sale),
    product: blank(row.product),
    category: blank(row.category),
    retreatLocation: blank(row.retreat_location),
    retreatDate: parseDate(row.retreat_date),
    quantity: parseNumber(row.quantity),
    netRevenue: parseNumber(row.net_revenue),
    discount: parseNumber(row.discount),
    coupon: blank(row.coupon),
    memberDiscountUsed: parseBool(row.member_discount_used),
    orderDatetime: blank(row.order_datetime) || null,
    flagMissingLineItems: parseBool(row.flag_missing_line_items),
  }))
}

function loadMemberships(text: string): MembershipRecord[] {
  const parsed = parseCsv(text)
  assertHeaders(parsed.header, ["customer_id", "platform", "plan", "product_id", "state", "price"], "Memberships")
  return parsed.rows.map((row) => ({
    customerId: blank(row.customer_id),
    platform: blank(row.platform),
    plan: blank(row.plan),
    productId: blank(row.product_id),
    state: blank(row.state),
    price: parseLeadingNumber(row.price),
    joined: parseDate(row.joined),
    lastPayment: parseDate(row.last_payment),
  }))
}

function loadProducts(text: string): ProductRecord[] {
  const parsed = parseCsv(text)
  assertHeaders(parsed.header, ["category", "product", "revenue"], "Products")
  return parsed.rows.map((row) => ({
    category: blank(row.category),
    product: blank(row.product),
    revenue: parseNumber(row.revenue),
  }))
}

export function loadWhqFromSources(sources: { customers: string; orders: string; memberships: string; products: string }): WhqData {
  const orders = loadOrders(sources.orders)
  return {
    customers: loadCustomers(sources.customers),
    orders,
    sourceOrders: orders,
    memberships: loadMemberships(sources.memberships),
    products: loadProducts(sources.products),
    orderWindow: null,
    signupWindow: null,
    signupChannels: null,
    signupPlans: null,
    retreatView: false,
  }
}

let cached: WhqData | null = null

const SOURCE_TARGETS = {
  memberpressRows: 6116,
  memberpressIds: 6114,
  memberpressSpend: 196069.07,
  memberfulRows: 7540,
  memberfulIds: 7537,
  memberfulSpend: 53124,
  monthly: 543,
  annual: 206,
  bursary: 11,
  blankPlans: 6780,
  inBoth: 5738,
}

type SourceCheck = { passed: boolean; report: string; notes: string[] }

let sourceCheck: SourceCheck | null = null

function pence(value: number): number {
  return Math.round(value * 100)
}

function extremeDate(values: (string | null)[], end: "min" | "max"): string | null {
  const dates = values.filter((value): value is string => value != null)
  if (!dates.length) return null
  return dates.reduce((chosen, value) => (end === "min" ? (value < chosen ? value : chosen) : value > chosen ? value : chosen))
}

function memberfulPlanLabel(plan: string): string {
  const text = plan.trim()
  if (!text) return ""
  if (text === "Bursary donation") return "Bursary donation"
  if (/annual/i.test(text)) return "Annual"
  if (/monthly/i.test(text)) return "Monthly"
  return text
}

function buildSourceCheck(): SourceCheck {
  const memberpress = parseCsv(memberpressCsv).rows
  const memberful = parseCsv(memberfulCsv).rows
  const customers = parseCsv(customersCsv).rows
  const orders = parseCsv(ordersCsv).rows
  const memberpressById = new Map<string, Record<string, string>[]>()
  memberpress.forEach((row) => {
    const id = blank(row.email)
    const rows = memberpressById.get(id) ?? []
    rows.push(row)
    memberpressById.set(id, rows)
  })
  const memberpressSpend = [...memberpressById.values()].reduce((sum, rows) => {
    const kept = [...rows].sort((left, right) => amount(parseNumber(right.txn_count)) - amount(parseNumber(left.txn_count)) || amount(parseNumber(right.total_spent)) - amount(parseNumber(left.total_spent)))[0]
    return sum + amount(parseNumber(kept.total_spent))
  }, 0)
  const memberfulById = new Map<string, Record<string, string>[]>()
  const plans = { Monthly: 0, Annual: 0, "Bursary donation": 0, blank: 0 }
  memberful.forEach((row) => {
    const id = blank(row.Email)
    const rows = memberfulById.get(id) ?? []
    rows.push(row)
    memberfulById.set(id, rows)
    const plan = memberfulPlanLabel(row.Plan ?? "")
    if (plan === "Monthly") plans.Monthly += 1
    else if (plan === "Annual") plans.Annual += 1
    else if (plan === "Bursary donation") plans["Bursary donation"] += 1
    else if (!plan) plans.blank += 1
  })
  const memberfulSpend = memberful.reduce((sum, row) => sum + amount(parseNumber(row["Total Spend"])), 0)
  const cleanedMemberpress = customers.reduce((sum, row) => sum + amount(parseNumber(row.mp_total_spent)), 0)
  const cleanedMemberful = customers.reduce((sum, row) => sum + amount(parseNumber(row.mf_total_spend)), 0)
  let inBoth = 0
  memberpressById.forEach((_rows, id) => {
    if (memberfulById.has(id)) inBoth += 1
  })
  const differences: string[] = []
  const expect = (label: string, actual: number, target: number) => {
    if (pence(actual) !== pence(target)) differences.push(`${label}: ${actual} against ${target}`)
  }
  expect("Memberpress rows", memberpress.length, SOURCE_TARGETS.memberpressRows)
  expect("Memberpress customers", memberpressById.size, SOURCE_TARGETS.memberpressIds)
  expect("Memberpress total_spent", memberpressSpend, SOURCE_TARGETS.memberpressSpend)
  expect("Memberpress total_spent against mp_total_spent", memberpressSpend, cleanedMemberpress)
  expect("Memberful rows", memberful.length, SOURCE_TARGETS.memberfulRows)
  expect("Memberful customers", memberfulById.size, SOURCE_TARGETS.memberfulIds)
  expect("Memberful Total Spend", memberfulSpend, SOURCE_TARGETS.memberfulSpend)
  expect("Memberful Total Spend against mf_total_spend", memberfulSpend, cleanedMemberful)
  expect("Memberful Monthly plans", plans.Monthly, SOURCE_TARGETS.monthly)
  expect("Memberful Annual plans", plans.Annual, SOURCE_TARGETS.annual)
  expect("Memberful Bursary donation plans", plans["Bursary donation"], SOURCE_TARGETS.bursary)
  expect("Memberful blank plans", plans.blank, SOURCE_TARGETS.blankPlans)
  expect("Customers in both exports", inBoth, SOURCE_TARGETS.inBoth)
  const paymentStart = extremeDate(memberpress.map((row) => parseDate(row.first_txn_date)), "min")
  const paymentEnd = extremeDate(memberpress.map((row) => parseDate(row.latest_txn_date)), "max")
  const switchedOff = extremeDate(memberpress.map((row) => parseDate(row.registered)), "max")
  const memberfulStart = extremeDate(memberful.map((row) => parseDate(row["Created at"])), "min")
  const memberfulEnd = extremeDate(memberful.map((row) => parseDate(row["Created at"])), "max")
  const orderStart = extremeDate(orders.map((row) => parseDate(row.order_date)), "min")
  const orderEnd = extremeDate(orders.map((row) => parseDate(row.order_date)), "max")
  const notes = [
    `${MEMBERPRESS_FILE}: ${formatCount(memberpress.length)} rows, ${formatCount(memberpressById.size)} customers. Payments ${formatUkDate(paymentStart)} – ${formatUkDate(paymentEnd)} (switched off ${formatUkDate(switchedOff)}), one row per member with totals.`,
    `${MEMBERFUL_FILE}: ${formatCount(memberful.length)} rows, ${formatCount(memberfulById.size)} customers. ${formatUkDate(memberfulStart)} – ${formatUkDate(memberfulEnd)}, one row per member with current plan, expiry and total spend.`,
    `WooCommerce (two sites, merged): ${formatCount(orders.length)} orders, ${formatUkDate(orderStart)} – ${formatUkDate(orderEnd)}.`,
    "Membership revenue by date is exact from May 2026 only. Before that it is estimated from first and last payment dates.",
  ]
  const report = differences.length
    ? `Source check failed. ${differences.join(". ")}.`
    : `Source check passed. Memberpress ${formatCount(memberpress.length)} rows, ${formatCount(memberpressById.size)} customers, ${formatMoney(memberpressSpend)}. Memberful ${formatCount(memberful.length)} rows, ${formatCount(memberfulById.size)} customers, ${formatMoney(memberfulSpend)}. Plans: Monthly ${formatCount(plans.Monthly)}, Annual ${formatCount(plans.Annual)}, Bursary donation ${formatCount(plans["Bursary donation"])}, blank ${formatCount(plans.blank)}. In both exports: ${formatCount(inBoth)}.`
  return { passed: differences.length === 0, report, notes }
}

function loadSourceCheck(): SourceCheck {
  if (!sourceCheck) {
    sourceCheck = buildSourceCheck()
    console.info(sourceCheck.report)
    if (!sourceCheck.passed) throw new Error(sourceCheck.report)
  }
  return sourceCheck
}

export function sourceFileNotes(): string[] {
  return loadSourceCheck().notes
}

export function getWhq(): WhqData {
  if (!cached) {
    loadSourceCheck()
    cached = loadWhqFromSources({
      customers: customersCsv,
      orders: ordersCsv,
      memberships: membershipsCsv,
      products: productsCsv,
    })
  }
  return cached
}

export function customerCount(data: WhqData): number {
  return data.customers.length
}

export function paidNowCustomers(data: WhqData): Customer[] {
  return data.customers.filter(isPaidNow)
}

export function activeMonthlyCount(data: WhqData): number {
  return data.customers.filter((customer) => customer.currentMembership === "Monthly - active").length
}

export function activeAnnualCount(data: WhqData): number {
  return data.customers.filter((customer) => customer.currentMembership === "Annual - active").length
}

export function freeMemberCount(data: WhqData): number {
  return data.customers.filter((customer) => customer.currentMembership === "Free").length
}

export function membershipRunRate(data: WhqData): number {
  return activeMonthlyCount(data) * MONTHLY_LIST_PRICE * 12 + activeAnnualCount(data) * ANNUAL_LIST_PRICE
}

function inWindow(iso: string | null, window: DateWindow | null): boolean {
  if (!window || (!window.start && !window.end)) return true
  if (!iso) return false
  if (window.start && iso < window.start) return false
  if (window.end && iso > window.end) return false
  return true
}

export function newSignups(data: WhqData): Customer[] {
  return data.customers.filter((customer) => {
    if (!isNewSignup(customer)) return false
    if (!inWindow(customer.mfCreated, data.signupWindow)) return false
    if (data.signupChannels && !data.signupChannels.includes(customer.acquisitionChannel)) return false
    if (data.signupPlans && !data.signupPlans.includes(customer.mfPlan)) return false
    return true
  })
}

export function newSignupConversion(data: WhqData): number | null {
  const signups = newSignups(data)
  if (!signups.length) return null
  return signups.filter((customer) => isPaidPlan(customer.mfPlan)).length / signups.length
}

function conversionRows(customers: Customer[], key: (customer: Customer) => string): { label: string; signups: number; paid: number; conversion: number | null }[] {
  const groups = new Map<string, Customer[]>()
  customers.forEach((customer) => {
    const label = key(customer)
    const existing = groups.get(label) ?? []
    existing.push(customer)
    groups.set(label, existing)
  })
  return [...groups.entries()]
    .map(([label, rows]) => {
      const paid = rows.filter((customer) => isPaidPlan(customer.mfPlan)).length
      return { label, signups: rows.length, paid, conversion: share(paid, rows.length) }
    })
    .sort((left, right) => right.signups - left.signups || left.label.localeCompare(right.label))
}

export function conversionByChannel(data: WhqData): ChannelConversion[] {
  return conversionRows(newSignups(data), (customer) => customer.acquisitionChannel || NO_ANSWER).map((row) => ({
    channel: row.label,
    signups: row.signups,
    paid: row.paid,
    conversion: row.conversion,
  }))
}

export function conversionBySignupGoal(data: WhqData): GoalConversion[] {
  return conversionRows(newSignups(data), (customer) => customer.signupGoal || NO_ANSWER).map((row) => ({
    goal: row.label,
    signups: row.signups,
    paid: row.paid,
    conversion: row.conversion,
  }))
}

export function retreatCustomerRows(data: WhqData): Customer[] {
  return data.customers.filter((customer) => customer.isRetreatCustomer === true)
}

function retreatOrderCustomers(data: WhqData): { places: number; revenue: number }[] {
  const grouped = new Map<string, { places: number; revenue: number }>()
  validRetreatOrders(data).forEach((order) => {
    if (!order.customerId) return
    const current = grouped.get(order.customerId) ?? { places: 0, revenue: 0 }
    current.places += amount(order.quantity)
    current.revenue += amount(order.netRevenue)
    grouped.set(order.customerId, current)
  })
  return [...grouped.values()]
}

export function retreatCustomerCount(data: WhqData): number {
  if (data.orderWindow) return retreatOrderCustomers(data).length
  return retreatCustomerRows(data).length
}

export function validOrders(data: WhqData): Order[] {
  return data.orders.filter((order) => order.isValidSale === true)
}

export function validRetreatOrders(data: WhqData): Order[] {
  return validOrders(data).filter((order) => order.category === "Retreat")
}

export function membershipRevenue(data: WhqData): number {
  return data.customers.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0)
}

export function donationRevenue(data: WhqData): number {
  return data.customers.reduce((sum, customer) => sum + amount(customer.donationRevenue), 0)
}

function lifetimeOrders(data: WhqData): Order[] {
  return data.sourceOrders ?? data.orders
}

export function lifetimeValidOrders(data: WhqData): Order[] {
  return lifetimeOrders(data).filter((order) => order.isValidSale === true)
}

export function woocommerceValidRevenue(data: WhqData): number {
  return lifetimeValidOrders(data).reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

export function retreatRevenue(data: WhqData): number {
  return validRetreatOrders(data).reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

export function totalRevenue(data: WhqData): number {
  return membershipRevenue(data) + woocommerceValidRevenue(data) + donationRevenue(data)
}

export function otherShopRevenue(data: WhqData): number {
  return validOrders(data)
    .filter((order) => order.category !== "Retreat")
    .reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

export function otherRevenue(data: WhqData): number {
  return otherShopRevenue(data) + donationRevenue(data)
}

export function membershipShare(data: WhqData): number | null {
  return share(membershipRevenue(data), totalRevenue(data))
}

export function retreatShare(data: WhqData): number | null {
  return share(retreatRevenue(data), totalRevenue(data))
}

export function retreatPlaces(data: WhqData): number {
  return validRetreatOrders(data).reduce((sum, order) => sum + amount(order.quantity), 0)
}

export function averagePaidPerPlace(data: WhqData): number | null {
  return share(retreatRevenue(data), retreatPlaces(data))
}

export function repeatRetreatShare(data: WhqData): number | null {
  if (data.orderWindow) {
    const rows = retreatOrderCustomers(data)
    return share(rows.filter((row) => row.places > 1).length, rows.length)
  }
  const customers = retreatCustomerRows(data)
  const repeat = customers.filter((customer) => amount(customer.retreatBookings) > 1).length
  return share(repeat, customers.length)
}

export function repeatRetreatRevenueShare(data: WhqData): number | null {
  if (data.orderWindow) {
    const rows = retreatOrderCustomers(data)
    const repeatRevenue = rows.filter((row) => row.places > 1).reduce((sum, row) => sum + row.revenue, 0)
    const allRevenue = rows.reduce((sum, row) => sum + row.revenue, 0)
    return share(repeatRevenue, allRevenue)
  }
  const customers = retreatCustomerRows(data)
  const repeat = customers.filter((customer) => amount(customer.retreatBookings) > 1)
  const repeatRevenue = repeat.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)
  const allRevenue = customers.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)
  return share(repeatRevenue, allRevenue)
}

export function payingMembersWhoBookedRetreat(data: WhqData): number {
  return paidNowCustomers(data).filter((customer) => customer.isRetreatCustomer === true).length
}

export function retreatCustomersNeverPaying(data: WhqData): number {
  return retreatCustomerRows(data).filter((customer) => customer.everPaidMember === false).length
}

export function valueByCustomerType(data: WhqData): ValueTypeRow[] {
  const groups: { type: string; rows: Customer[] }[] = [
    { type: "Membership only", rows: data.customers.filter((customer) => customer.everPaidMember === true && customer.isRetreatCustomer !== true) },
    { type: "Retreats only", rows: data.customers.filter((customer) => customer.isRetreatCustomer === true && customer.everPaidMember !== true) },
    { type: "Both", rows: data.customers.filter((customer) => customer.everPaidMember === true && customer.isRetreatCustomer === true) },
  ]
  return groups.map((group) => ({
    type: group.type,
    customers: group.rows.length,
    average: mean(group.rows.map((customer) => amount(customer.totalRevenue))),
  }))
}

export function averageBookingsByMembershipHistory(data: WhqData): BookingAverageRow[] {
  const retreats = retreatCustomerRows(data)
  const groups = [
    { type: "Has been a paying member", rows: retreats.filter((customer) => customer.everPaidMember === true) },
    { type: "Never a paying member", rows: retreats.filter((customer) => customer.everPaidMember === false) },
  ]
  return groups.map((group) => ({
    type: group.type,
    customers: group.rows.length,
    average: mean(group.rows.map((customer) => amount(customer.retreatBookings))),
  }))
}

function segmentOf(revenue: number): string {
  if (revenue >= SEGMENT_A_MIN) return "A"
  if (revenue >= SEGMENT_B_MIN) return "B"
  if (revenue >= SEGMENT_C_MIN) return "C"
  return "D"
}

export function segmentDefinitions(): string {
  return `A ${formatMoney(SEGMENT_A_MIN)} and above, B ${formatMoney(SEGMENT_B_MIN)}–${formatMoney(SEGMENT_B_MAX)}, C ${formatMoney(SEGMENT_C_MIN)}–${formatMoney(SEGMENT_C_MAX)}, D ${formatMoney(0)}`
}

export function revenueSegments(data: WhqData): SegmentRow[] {
  const grouped = new Map<string, Customer[]>([
    ["A", []],
    ["B", []],
    ["C", []],
    ["D", []],
  ])
  data.customers.forEach((customer) => {
    const key = segmentOf(amount(customer.totalRevenue))
    grouped.get(key)?.push(customer)
  })
  const totalCustomers = customerCount(data)
  const total = data.customers.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return ["A", "B", "C", "D"].map((segment) => {
    const rows = grouped.get(segment) ?? []
    const revenue = rows.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
    return {
      segment,
      customers: rows.length,
      customerShare: share(rows.length, totalCustomers),
      revenue,
      revenueShare: share(revenue, total),
      average: mean(rows.map((customer) => amount(customer.totalRevenue))),
      paidNow: rows.filter(isPaidNow).length,
      retreatCustomers: rows.filter((customer) => customer.isRetreatCustomer === true).length,
    }
  })
}

export function giftedComplimentaryNote(count: number): string {
  return `${formatCount(count)} gifted/complimentary plans (no recorded payment) are left out.`
}

export function formerPayers(data: WhqData): Customer[] {
  return data.customers.filter((customer) => customer.everPaidMember === true && !isPaidNow(customer) && recordedMembershipSpend(customer) > 0)
}

export function formerPayersLeftOut(data: WhqData): number {
  return data.customers.filter((customer) => customer.everPaidMember === true && !isPaidNow(customer) && recordedMembershipSpend(customer) <= 0).length
}

export function formerPayerMembershipRevenue(data: WhqData): number {
  return formerPayers(data).reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0)
}

export function annualAutoRenewOff(data: WhqData): Customer[] {
  return data.customers.filter(isAnnualAutoRenewOff)
}

export function annualAutoRenewOffValue(data: WhqData): number {
  return annualAutoRenewOff(data).length * ANNUAL_LIST_PRICE
}

export function annualAutoRenewOffByExpiryMonth(data: WhqData): ExpiryMonth[] {
  const counts = new Map<string, number>()
  annualAutoRenewOff(data).forEach((customer) => {
    const month = customer.mfExpiry ? customer.mfExpiry.slice(0, 7) : ""
    counts.set(month, (counts.get(month) ?? 0) + 1)
  })
  return [...counts.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, count]) => ({ month, label: month ? monthLabel(month) : "(No expiry)", count }))
}

export function annualAutoRenewOffExpiringByFeb2027(data: WhqData): number {
  return annualAutoRenewOff(data).filter((customer) => customer.mfExpiry != null && customer.mfExpiry <= AUTO_RENEW_CUTOFF).length
}

export function newAnnualAutoRenewOff(data: WhqData): number {
  return newSignups(data).filter(isAnnualAutoRenewOff).length
}

export function shopRevenueByMonth(data: WhqData): ShopMonth[] {
  const months = new Map<string, { retreat: number; other: number }>()
  validOrders(data).forEach((order) => {
    const month = order.orderMonth
    const current = months.get(month) ?? { retreat: 0, other: 0 }
    if (order.category === "Retreat") current.retreat += amount(order.netRevenue)
    else current.other += amount(order.netRevenue)
    months.set(month, current)
  })
  return [...months.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, value]) => ({ month, label: monthLabel(month), retreat: value.retreat, other: value.other }))
}

export function shopRevenue2025(data: WhqData): number {
  return validOrders(data)
    .filter((order) => order.orderDate != null && order.orderDate.startsWith("2025-"))
    .reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

export function retreatRevenueByLocation(data: WhqData): LocationRow[] {
  const groups = new Map<string, { revenue: number; places: number; customers: Set<string> }>()
  validRetreatOrders(data).forEach((order) => {
    const location = order.retreatLocation || UNRECORDED_LOCATION
    const current = groups.get(location) ?? { revenue: 0, places: 0, customers: new Set<string>() }
    current.revenue += amount(order.netRevenue)
    current.places += amount(order.quantity)
    if (order.customerId) current.customers.add(order.customerId)
    groups.set(location, current)
  })
  return [...groups.entries()]
    .map(([location, value]) => ({ location, revenue: value.revenue, places: value.places, customers: value.customers.size }))
    .sort((left, right) => right.revenue - left.revenue || left.location.localeCompare(right.location))
}

export function retreatsPerCustomer(data: WhqData): RetreatsPerCustomer[] {
  const counts = new Map<string, number>([
    ["1", 0],
    ["2", 0],
    ["3", 0],
    ["4", 0],
    ["5", 0],
    ["6+", 0],
  ])
  retreatCustomerRows(data).forEach((customer) => {
    const bookings = amount(customer.retreatBookings)
    const label = bookings >= 6 ? "6+" : String(bookings)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  })
  return ["1", "2", "3", "4", "5", "6+"].map((label) => ({ label, count: counts.get(label) ?? 0 }))
}

export function bookingLeadTime(data: WhqData): LeadTime {
  const days: number[] = []
  validRetreatOrders(data).forEach((order) => {
    if (!order.retreatDate || !order.orderDate) return
    const gap = dayNumber(order.retreatDate) - dayNumber(order.orderDate)
    if (gap >= -1 && gap <= 299) days.push(gap)
  })
  const buckets = [
    { label: "≤7 days", test: (value: number) => value <= 7 },
    { label: "8–14 days", test: (value: number) => value >= 8 && value <= 14 },
    { label: "15–30 days", test: (value: number) => value >= 15 && value <= 30 },
    { label: "31–60 days", test: (value: number) => value >= 31 && value <= 60 },
    { label: ">60 days", test: (value: number) => value > 60 },
  ]
  return {
    median: median(days),
    included: days.length,
    buckets: buckets.map((bucket) => ({ label: bucket.label, count: days.filter(bucket.test).length })),
  }
}

export function retreatPricePaid(data: WhqData): PricePaidRow[] {
  const order = ["Full price", "Member 15% discount", "Other promo code", "Free place / gift card"]
  const groups = new Map<string, { places: number; discount: number }>(order.map((label) => [label, { places: 0, discount: 0 }]))
  validRetreatOrders(data).forEach((row) => {
    let label = "Full price"
    if (amount(row.netRevenue) === 0) label = "Free place / gift card"
    else if (row.memberDiscountUsed === true) label = "Member 15% discount"
    else if (row.coupon) label = "Other promo code"
    const current = groups.get(label) ?? { places: 0, discount: 0 }
    current.places += amount(row.quantity)
    current.discount += amount(row.discount)
    groups.set(label, current)
  })
  const places = retreatPlaces(data)
  return order.map((price) => {
    const value = groups.get(price) ?? { places: 0, discount: 0 }
    return { price, places: value.places, share: share(value.places, places), discount: value.discount }
  })
}

function retreatCustomersForPostcode(data: WhqData): Customer[] {
  if (!data.orderWindow && !data.retreatView) return retreatCustomerRows(data)
  const ids = new Set(validRetreatOrders(data).map((order) => order.customerId).filter(Boolean))
  return data.customers.filter((customer) => ids.has(customer.customerId))
}

function retreatPostcodeCounts(data: WhqData): { missing: number; total: number; areas: Map<string, number> } {
  const areas = new Map<string, number>()
  const customers = retreatCustomersForPostcode(data)
  let missing = 0
  customers.forEach((customer) => {
    const area = customer.postcodeArea
    if (!area || area === NO_POSTCODE) {
      missing += 1
      return
    }
    areas.set(area, (areas.get(area) ?? 0) + 1)
  })
  return { missing, total: customers.length, areas }
}

export function retreatCustomersWithoutPostcode(data: WhqData): { count: number; share: number | null } {
  const counts = retreatPostcodeCounts(data)
  return { count: counts.missing, share: share(counts.missing, counts.total) }
}

export function retreatPostcodeAreas(data: WhqData): NamedCount[] {
  const counts = retreatPostcodeCounts(data)
  const withPostcode = counts.total - counts.missing
  return [...counts.areas.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([label, count]) => ({ label, count, share: share(count, withPostcode) }))
}

export function topRetreatPostcodeAreas(data: WhqData, limit = 10): NamedCount[] {
  return retreatPostcodeAreas(data).slice(0, limit)
}

export function productOrderRows(data: WhqData): ProductOrderRow[] {
  const groups = new Map<string, { categories: Set<string>; orders: number; revenue: number }>()
  validOrders(data).forEach((order) => {
    const product = order.product || "(No product)"
    const current = groups.get(product) ?? { categories: new Set<string>(), orders: 0, revenue: 0 }
    current.categories.add(order.category || "(No category)")
    current.orders += 1
    current.revenue += amount(order.netRevenue)
    groups.set(product, current)
  })
  return [...groups.entries()]
    .map(([product, value]) => ({
      product,
      category: [...value.categories].sort((left, right) => left.localeCompare(right)).join(", "),
      orders: value.orders,
      revenue: value.revenue,
    }))
    .sort((left, right) => right.revenue - left.revenue || right.orders - left.orders || left.product.localeCompare(right.product))
}

export function otherProductCategories(data: WhqData): CategoryRow[] {
  const groups = new Map<string, { orders: number; revenue: number }>()
  validOrders(data).forEach((order) => {
    if (order.category === "Retreat") return
    const category = order.category || "(No category)"
    const current = groups.get(category) ?? { orders: 0, revenue: 0 }
    current.orders += 1
    current.revenue += amount(order.netRevenue)
    groups.set(category, current)
  })
  return [...groups.entries()]
    .map(([category, value]) => ({ category, orders: value.orders, revenue: value.revenue }))
    .sort((left, right) => right.revenue - left.revenue || left.category.localeCompare(right.category))
}

export function customerGroups(data: WhqData, segments: string[] = []): CustomerGroupRow[] {
  const retreats = retreatCustomerRows(data)
  const selected = new Set(segments)
  const groups: { group: string; rows: Customer[] }[] = [
    { group: "Annual, active, auto-renew off", rows: annualAutoRenewOff(data) },
    { group: "Former payers", rows: formerPayers(data) },
    { group: "Retreat customers, not paid now", rows: retreats.filter((customer) => !isPaidNow(customer)) },
    { group: "Paid now, no retreat booked", rows: paidNowCustomers(data).filter((customer) => customer.isRetreatCustomer !== true) },
    {
      group: "Repeat retreat bookers, last shop order before Jun 2026",
      rows: data.customers.filter((customer) => amount(customer.retreatBookings) > 1 && customer.lastWooOrder != null && customer.lastWooOrder < REPEAT_QUIET_BEFORE),
    },
    {
      group: "Free, never paid, no retreat",
      rows: data.customers.filter((customer) => customer.currentMembership === "Free" && customer.everPaidMember === false && customer.isRetreatCustomer !== true),
    },
  ]
  return groups.map((group) => {
    const counted = selected.size ? group.rows.filter((customer) => selected.has(segmentOf(amount(customer.totalRevenue)))) : group.rows
    const revenue = counted.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
    return {
      group: group.group,
      customers: counted.length,
      revenue,
      average: mean(counted.map((customer) => amount(customer.totalRevenue))),
      segments: ["A", "B", "C", "D"].map((segment) => ({
        segment,
        customers: group.rows.filter((customer) => segmentOf(amount(customer.totalRevenue)) === segment).length,
      })),
    }
  })
}

const STATUS_ORDER = ["Monthly - active", "Annual - active", "Free", "Monthly - lapsed", "Annual - lapsed", "Memberpress only (not migrated)", "Non-member (shop only)"]

export function membershipStatusBreakdown(data: WhqData): StatusRow[] {
  const counts = new Map<string, number>()
  data.customers.forEach((customer) => {
    const status = customer.currentMembership || "(Blank)"
    counts.set(status, (counts.get(status) ?? 0) + 1)
  })
  const labels = [...counts.keys()].sort((left, right) => {
    const leftIndex = STATUS_ORDER.indexOf(left)
    const rightIndex = STATUS_ORDER.indexOf(right)
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right)
    if (leftIndex === -1) return 1
    if (rightIndex === -1) return -1
    return leftIndex - rightIndex
  })
  const total = customerCount(data)
  return labels.map((status) => ({ status, customers: counts.get(status) ?? 0, share: share(counts.get(status) ?? 0, total) }))
}

export function newSignupsByMonth(data: WhqData): SignupMonth[] {
  const months = new Map<string, { free: number; paid: number }>()
  newSignups(data).forEach((customer) => {
    const month = customer.mfCreated ? customer.mfCreated.slice(0, 7) : ""
    const current = months.get(month) ?? { free: 0, paid: 0 }
    if (isPaidPlan(customer.mfPlan)) current.paid += 1
    else current.free += 1
    months.set(month, current)
  })
  return [...months.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, value]) => ({ month, label: month ? monthLabel(month) : "(No date)", free: value.free, paid: value.paid }))
}

export function revenueByStream(data: WhqData): RevenueStream[] {
  if (data.orderWindow) {
    const total = shopOrderRevenue(data)
    return [
      { stream: "Retreats", revenue: retreatRevenue(data), share: share(retreatRevenue(data), total) },
      { stream: "Other", revenue: otherShopRevenue(data), share: share(otherShopRevenue(data), total) },
    ]
  }
  const total = totalRevenue(data)
  return [
    { stream: "Membership", revenue: membershipRevenue(data), share: share(membershipRevenue(data), total) },
    { stream: "Retreats", revenue: retreatRevenue(data), share: share(retreatRevenue(data), total) },
    { stream: "Other", revenue: otherRevenue(data), share: share(otherRevenue(data), total) },
  ]
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-GB")
}

export function formatMoney(value: number): string {
  const negative = value < 0
  const absolute = Math.abs(value)
  const pence = Math.round(absolute * 100) % 100 !== 0
  const text = absolute.toLocaleString("en-GB", { minimumFractionDigits: pence ? 2 : 0, maximumFractionDigits: pence ? 2 : 0 })
  return `${negative ? "−" : ""}£${text}`
}

export function formatMoneyCompact(value: number): string {
  const absolute = Math.abs(value)
  const sign = value < 0 ? "−" : ""
  if (absolute >= 1_000_000) return `${sign}£${(absolute / 1_000_000).toFixed(2)}m`
  if (absolute >= 10_000) {
    const thousands = absolute / 1000
    return `${sign}£${thousands.toFixed(thousands >= 100 ? 0 : 1)}k`
  }
  return formatMoney(value)
}

export function formatPct(value: number | null, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return `${(value * 100).toFixed(digits)}%`
}

export function formatDecimal(value: number | null, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

const STORY_STATUS_ORDER = ["Free", "Monthly - active", "Annual - active", "Monthly - lapsed", "Annual - lapsed", "Memberpress only (not migrated)", "Non-member (shop only)"]
const FORMER_STATUS_ORDER = ["Free", "Monthly - lapsed", "Annual - lapsed", "Memberpress only (not migrated)"]
const BOOKING_BUCKETS = ["1", "2", "3", "4", "5", "6+"]

export type StoryStatusBar = { status: string; customers: number; share: number | null; label: string; highlight: boolean }
export type StorySignupMonth = { month: string; label: string; free: number; monthly: number; annual: number; total: number; paidShare: number | null }
export type StoryStreamBar = { stream: string; revenue: number; share: number | null; label: string; highlight: boolean }
export type StoryPlanBar = { plan: string; customers: number; listValue: number; label: string }
export type StoryRetreatBucket = { bucket: string; customers: number; customerShare: number | null; revenue: number; revenueShare: number | null; repeat: boolean }
export type StoryOverlapCell = { row: string; column: string; customers: number; note: string; highlight: boolean }
export type StoryFormerBar = { status: string; customers: number; share: number | null; label: string }
export type StoryExpiryBar = { month: string; label: string; count: number; withinCutoff: boolean; labelText: string }
export type StoryGroupBar = { group: string; customers: number; revenue: number; average: number | null; label: string; highlight: boolean }

function orderedCounts(counts: Map<string, number>, order: string[], total: number, highlight: (label: string) => boolean): StoryStatusBar[] {
  const labels = [...order]
  counts.forEach((_count, status) => {
    if (!labels.includes(status)) labels.push(status)
  })
  return labels
    .filter((status) => order.includes(status) || (counts.get(status) ?? 0) > 0)
    .map((status) => {
      const customers = counts.get(status) ?? 0
      const portion = share(customers, total)
      return { status, customers, share: portion, label: `${formatCount(customers)} · ${formatPct(portion)}`, highlight: highlight(status) }
    })
}

export function storyMembershipBars(data: WhqData): StoryStatusBar[] {
  const counts = new Map<string, number>()
  data.customers.forEach((customer) => {
    const status = customer.currentMembership || "(Blank)"
    counts.set(status, (counts.get(status) ?? 0) + 1)
  })
  return orderedCounts(counts, STORY_STATUS_ORDER, customerCount(data), (status) => status === "Free")
}

export function storyMembershipCaption(data: WhqData): string {
  return `All ${formatCount(customerCount(data))} customers by current membership status.`
}

export function storySignupsByPlan(data: WhqData): StorySignupMonth[] {
  const months = new Map<string, { free: number; monthly: number; annual: number }>()
  newSignups(data).forEach((customer) => {
    const month = customer.mfCreated ? customer.mfCreated.slice(0, 7) : ""
    const current = months.get(month) ?? { free: 0, monthly: 0, annual: 0 }
    if (customer.mfPlan === "Monthly") current.monthly += 1
    else if (customer.mfPlan === "Annual") current.annual += 1
    else current.free += 1
    months.set(month, current)
  })
  return [...months.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, value]) => {
      const total = value.free + value.monthly + value.annual
      return {
        month,
        label: month ? monthLabel(month) : "(No date)",
        free: value.free,
        monthly: value.monthly,
        annual: value.annual,
        total,
        paidShare: share(value.monthly + value.annual, total),
      }
    })
}

export function storySignupPlanTotals(data: WhqData): { free: number; monthly: number; annual: number; total: number } {
  return storySignupsByPlan(data).reduce(
    (sum, month) => ({ free: sum.free + month.free, monthly: sum.monthly + month.monthly, annual: sum.annual + month.annual, total: sum.total + month.total }),
    { free: 0, monthly: 0, annual: 0, total: 0 },
  )
}

export const MEMBERFUL_SIGNUP_START = "2026-05-08"
export const MEMBERSHIP_AS_OF = "2026-11-27"
export const NO_SIGNUPS_IN_PERIOD = "Sign-up data starts on 8 May 2026 (Memberful), so there are no sign-ups in this period."

export function signupsOutOfRange(data: WhqData): boolean {
  const end = data.signupWindow?.end
  return Boolean(end && end < MEMBERFUL_SIGNUP_START)
}

export function storySignupsCaption(data: WhqData): string {
  const totals = storySignupPlanTotals(data)
  const range = data.signupWindow ? `, created ${formatWindow(data.signupWindow)}` : " since May 2026"
  return `${formatCount(totals.total)} new sign-ups${range}, by month of creation. Free includes a bursary donation. ${formatCount(totals.free)} free, ${formatCount(totals.monthly)} monthly, ${formatCount(totals.annual)} annual.`
}

export function storyDetailedStreams(data: WhqData): StoryStreamBar[] {
  const programmes = validOrders(data)
    .filter((order) => order.category.startsWith("Programme"))
    .reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const otherOrders = validOrders(data)
    .filter((order) => order.category !== "Retreat" && !order.category.startsWith("Programme"))
    .reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const rows = data.orderWindow
    ? [
        { stream: "Retreats", revenue: retreatRevenue(data), highlight: true },
        { stream: "Programmes", revenue: programmes, highlight: false },
        { stream: "Other shop", revenue: otherOrders, highlight: false },
      ]
    : [
        { stream: "Membership", revenue: membershipRevenue(data), highlight: true },
        { stream: "Retreats", revenue: retreatRevenue(data), highlight: false },
        { stream: "Programmes", revenue: programmes, highlight: false },
        { stream: "Gifts, donations and other", revenue: otherOrders + donationRevenue(data), highlight: false },
      ]
  const total = data.orderWindow ? shopOrderRevenue(data) : totalRevenue(data)
  return rows.map((row) => {
    const portion = share(row.revenue, total)
    return { ...row, share: portion, label: `${formatMoney(row.revenue)} · ${formatPct(portion)}` }
  })
}

export function storyDetailedStreamCaption(data: WhqData): string {
  if (data.orderWindow) return `Shop revenue ${formatMoney(shopOrderRevenue(data))} in ${formatWindow(data.orderWindow)}. Membership is not included. The membership figure above is all time (Feb 2024 – Nov 2026).`
  return `Total revenue ${formatMoney(totalRevenue(data))} (all time, Feb 2024 – Nov 2026). Membership is customer membership revenue. Shop streams are valid orders. Gifts, donations and other include Memberful donations.`
}

export type MonthlyTenureBucket = { bucket: string; customers: number; share: number | null; label: string; highlight: boolean }
export type PlanLapseBar = { plan: string; lapsed: number; total: number; share: number | null; label: string }
export type MonthlyTenure = {
  customers: number
  spend: number
  medianMonths: number | null
  medianSpend: number | null
  withinThree: number | null
  overYear: number | null
  buckets: MonthlyTenureBucket[]
  lapses: PlanLapseBar[]
}

const TENURE_BUCKETS: { bucket: string; match: (months: number) => boolean; highlight: boolean }[] = [
  { bucket: "1", match: (months) => months === 1, highlight: true },
  { bucket: "2–3", match: (months) => months >= 2 && months <= 3, highlight: true },
  { bucket: "4–6", match: (months) => months >= 4 && months <= 6, highlight: false },
  { bucket: "7–12", match: (months) => months >= 7 && months <= 12, highlight: false },
  { bucket: "13+", match: (months) => months >= 13, highlight: false },
]

function monthlyOnlyPayers(data: WhqData): { months: number; spend: number }[] {
  return data.customers.flatMap((customer) => {
    if (customer.mpEverMonthly !== true || customer.mpEverAnnual === true) return []
    const spend = amount(customer.mpTotalSpent)
    if (spend <= 0) return []
    return [{ months: Math.round(spend / MONTHLY_LIST_PRICE), spend }]
  })
}

function planLapse(data: WhqData, plan: "Monthly" | "Annual"): PlanLapseBar {
  const people = data.customers.filter((customer) => customer.mfPlan === plan && recordedMembershipSpend(customer) > 0)
  const lapsed = people.filter((customer) => customer.mfActive === false).length
  return { plan, lapsed, total: people.length, share: share(lapsed, people.length), label: `${formatCount(lapsed)} / ${formatCount(people.length)}` }
}

export function planLapseLeftOut(data: WhqData): number {
  return data.customers.filter((customer) => (customer.mfPlan === "Monthly" || customer.mfPlan === "Annual") && recordedMembershipSpend(customer) <= 0).length
}

export function monthlyMemberTenure(data: WhqData): MonthlyTenure {
  const payers = monthlyOnlyPayers(data)
  const months = payers.map((payer) => payer.months)
  const spends = payers.map((payer) => payer.spend)
  const spend = spends.reduce((sum, value) => sum + value, 0)
  return {
    customers: payers.length,
    spend,
    medianMonths: median(months),
    medianSpend: median(spends),
    withinThree: share(payers.filter((payer) => payer.months <= 3).length, payers.length),
    overYear: share(payers.filter((payer) => payer.months >= 13).length, payers.length),
    buckets: TENURE_BUCKETS.map((bucket) => {
      const customers = payers.filter((payer) => bucket.match(payer.months)).length
      const portion = share(customers, payers.length)
      return { bucket: bucket.bucket, customers, share: portion, label: `${formatCount(customers)} (${formatPct(portion)})`, highlight: bucket.highlight }
    }),
    lapses: [planLapse(data, "Monthly"), planLapse(data, "Annual")],
  }
}

export function monthlyTenureParagraph(row: MonthlyTenure): string {
  const monthly = row.lapses.find((item) => item.plan === "Monthly")
  const annual = row.lapses.find((item) => item.plan === "Annual")
  const months = row.medianMonths == null ? "—" : formatDecimal(row.medianMonths, Number.isInteger(row.medianMonths) ? 0 : 1)
  const typicalSpend = row.medianSpend == null ? "—" : formatMoney(row.medianSpend)
  return `${formatCount(row.customers)} people have paid monthly, spending ${formatMoney(row.spend)} in total. The typical monthly member pays for ${months} months (${typicalSpend}). ${formatPct(row.withinThree)} leave within 3 months, while ${formatPct(row.overYear)} stay over a year. Since May 2026, ${formatPct(monthly?.share ?? null)} of monthly plans have lapsed, against ${formatPct(annual?.share ?? null)} of annual plans.`
}

export function monthlyTenureCaption(): string {
  return `Memberpress monthly-only payers, Feb 2024 – May 2026. Months = total spend ÷ ${formatMoney(MONTHLY_LIST_PRICE)}. History before Dec 2024 isn't in the export, so long-standing members are under-counted.`
}

export function planLapseCaption(data: WhqData): string {
  return `Memberful, 8 May – 27 Nov 2026. Lapsed means the plan is no longer active and has a recorded payment. ${giftedComplimentaryNote(planLapseLeftOut(data))}`
}

export function storyPlanValues(data: WhqData): StoryPlanBar[] {
  const monthlyCustomers = activeMonthlyCount(data)
  const annualCustomers = activeAnnualCount(data)
  const monthlyValue = monthlyCustomers * MONTHLY_LIST_PRICE * 12
  const annualValue = annualCustomers * ANNUAL_LIST_PRICE
  return [
    { plan: "Monthly", customers: monthlyCustomers, listValue: monthlyValue, label: `${formatCount(monthlyCustomers)} · ${formatMoney(monthlyValue)}` },
    { plan: "Annual", customers: annualCustomers, listValue: annualValue, label: `${formatCount(annualCustomers)} · ${formatMoney(annualValue)}` },
  ]
}

export function storyPlanValueCaption(data: WhqData): string {
  const monthlyEach = MONTHLY_LIST_PRICE * 12
  return `Active members at list prices: monthly is the count times ${formatMoney(monthlyEach)} a year, annual is the count times ${formatMoney(ANNUAL_LIST_PRICE)}. Combined ${formatMoney(membershipRunRate(data))}.`
}

export function storyRetreatMix(data: WhqData): StoryRetreatBucket[] {
  if (data.orderWindow) {
    const rows = retreatOrderCustomers(data)
    const grouped = new Map<string, { places: number; revenue: number }[]>(BOOKING_BUCKETS.map((bucket) => [bucket, []]))
    rows.forEach((row) => {
      const bucket = row.places >= 6 ? "6+" : String(row.places)
      const list = grouped.get(bucket) ?? grouped.get("6+") ?? []
      list.push(row)
    })
    const revenueTotal = rows.reduce((sum, row) => sum + row.revenue, 0)
    return BOOKING_BUCKETS.map((bucket) => {
      const bucketRows = grouped.get(bucket) ?? []
      const revenue = bucketRows.reduce((sum, row) => sum + row.revenue, 0)
      return {
        bucket,
        customers: bucketRows.length,
        customerShare: share(bucketRows.length, rows.length),
        revenue,
        revenueShare: share(revenue, revenueTotal),
        repeat: bucket !== "1",
      }
    })
  }
  const customers = retreatCustomerRows(data)
  const grouped = new Map<string, Customer[]>()
  BOOKING_BUCKETS.forEach((bucket) => grouped.set(bucket, []))
  customers.forEach((customer) => {
    const bookings = amount(customer.retreatBookings)
    const bucket = bookings >= 6 ? "6+" : String(bookings)
    const rows = grouped.get(bucket) ?? []
    rows.push(customer)
    grouped.set(bucket, rows)
  })
  const revenueTotal = customers.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)
  return BOOKING_BUCKETS.map((bucket) => {
    const rows = grouped.get(bucket) ?? []
    const revenue = rows.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)
    return {
      bucket,
      customers: rows.length,
      customerShare: share(rows.length, customers.length),
      revenue,
      revenueShare: share(revenue, revenueTotal),
      repeat: bucket !== "1",
    }
  })
}

export function storyRepeatAnnotation(data: WhqData): string {
  return `Booked more than once: ${formatPct(repeatRetreatShare(data))} of customers, ${formatPct(repeatRetreatRevenueShare(data))} of revenue.`
}

export function storyRetreatMixCaption(data: WhqData): string {
  if (data.orderWindow) return `${formatCount(retreatCustomerCount(data))} retreat customers with an order in ${formatWindow(data.orderWindow)}, by places on those orders.`
  return `${formatCount(retreatCustomerCount(data))} retreat customers by number of retreat bookings. Revenue is retreat revenue recorded on those customers.`
}

export function storyLocationBars(data: WhqData): (LocationRow & { label: string; unrecorded: boolean })[] {
  return retreatRevenueByLocation(data).map((row) => ({
    ...row,
    label: formatMoney(row.revenue),
    unrecorded: row.location === UNRECORDED_LOCATION,
  }))
}

export function storyLocationCaption(data: WhqData): string {
  return `Valid retreat orders by location, ${formatMoney(retreatRevenue(data))} in total. Orders with no location are not assigned.`
}

export function storyOverlap(data: WhqData): StoryOverlapCell[] {
  const everPaid = (customer: Customer) => customer.everPaidMember === true
  const retreat = (customer: Customer) => customer.isRetreatCustomer === true
  const both = data.customers.filter((customer) => everPaid(customer) && retreat(customer))
  const paidNow = both.filter(isPaidNow).length
  const paidBefore = both.length - paidNow
  const cells = [
    { row: "Ever paid", column: "Retreat customer", customers: both.length, note: `${formatCount(paidNow)} paid now, ${formatCount(paidBefore)} paid before`, highlight: true },
    { row: "Ever paid", column: "Not a retreat customer", customers: data.customers.filter((customer) => everPaid(customer) && !retreat(customer)).length, note: "", highlight: false },
    { row: "Never paid", column: "Retreat customer", customers: data.customers.filter((customer) => !everPaid(customer) && retreat(customer)).length, note: "", highlight: true },
    { row: "Never paid", column: "Not a retreat customer", customers: data.customers.filter((customer) => !everPaid(customer) && !retreat(customer)).length, note: "", highlight: false },
  ]
  return cells
}

export function storyOverlapCaption(data: WhqData): string {
  return `All ${formatCount(customerCount(data))} customers by whether they have ever paid for membership and whether they are a retreat customer.`
}

export function storyBookingCaption(data: WhqData): string {
  return `Mean retreat bookings among ${formatCount(retreatCustomerRows(data).length)} retreat customers, split by whether they have ever paid for membership.`
}

export function storySegmentCaption(data: WhqData): string {
  return `All ${formatCount(customerCount(data))} customers by total-revenue segment. ${segmentDefinitions()}.`
}

export function storyFormerPayerBars(data: WhqData): StoryFormerBar[] {
  const counts = new Map<string, number>()
  formerPayers(data).forEach((customer) => {
    const status = customer.currentMembership || "(Blank)"
    counts.set(status, (counts.get(status) ?? 0) + 1)
  })
  const total = formerPayers(data).length
  const labels = [...FORMER_STATUS_ORDER]
  counts.forEach((_count, status) => {
    if (!labels.includes(status)) labels.push(status)
  })
  return labels
    .filter((status) => (counts.get(status) ?? 0) > 0)
    .map((status) => {
      const customers = counts.get(status) ?? 0
      const portion = share(customers, total)
      return { status, customers, share: portion, label: `${formatCount(customers)} · ${formatPct(portion)}` }
    })
}

export function storyFormerPayerCaption(data: WhqData): string {
  return `${formatCount(formerPayers(data).length)} former payers by current membership. A former payer has a recorded membership payment and is not paid now. ${giftedComplimentaryNote(formerPayersLeftOut(data))}`
}

export function storyExpiryBars(data: WhqData): StoryExpiryBar[] {
  const cutoffMonth = AUTO_RENEW_CUTOFF.slice(0, 7)
  return annualAutoRenewOffByExpiryMonth(data).map((row) => ({
    month: row.month,
    label: row.label,
    count: row.count,
    withinCutoff: row.month !== "" && row.month <= cutoffMonth,
    labelText: formatCount(row.count),
  }))
}

export function storyExpiryCaption(data: WhqData): string {
  return `${formatCount(annualAutoRenewOff(data).length)} active annual members with auto-renew off, by expiry month. ${formatCount(annualAutoRenewOffExpiringByFeb2027(data))} have an expiry on or before Feb 2027.`
}

export function storyGroupBars(data: WhqData): StoryGroupBar[] {
  const groups = customerGroups(data)
  const largest = groups.reduce((best, group) => (group.customers > best ? group.customers : best), 0)
  return groups.map((group) => ({
    group: group.group,
    customers: group.customers,
    revenue: group.revenue,
    average: group.average,
    label: formatCount(group.customers),
    highlight: group.customers === largest && largest > 0,
  }))
}

export function storyGroupCaption(data: WhqData): string {
  return `Groups overlap; a customer can appear in more than one. Former payers: ${giftedComplimentaryNote(formerPayersLeftOut(data))}`
}

function channelRate(data: WhqData, channel: string): number | null {
  return conversionByChannel(data).find((row) => row.channel === channel)?.conversion ?? null
}

export function salesStory(data: WhqData): StorySection[] {
  const customers = customerCount(data)
  const free = freeMemberCount(data)
  const signups = newSignups(data).length
  const conversion = newSignupConversion(data)
  const notPaid = conversion == null ? null : 1 - conversion
  const paid = paidNowCustomers(data).length
  const paidPerPlace = averagePaidPerPlace(data)
  const bookings = averageBookingsByMembershipHistory(data)
  const paidBookings = bookings.find((row) => row.type === "Has been a paying member")
  const neverBookings = bookings.find((row) => row.type === "Never a paying member")
  const segmentA = revenueSegments(data).find((row) => row.segment === "A")
  const groups = customerGroups(data)
  return [
    {
      step: "01",
      title: "The front door is free",
      paragraphs: [
        `${formatCount(free)} of ${formatCount(customers)} customers are on the free plan (${formatPct(share(free, customers))}).`,
        signups === 0
          ? NO_SIGNUPS_IN_PERIOD
          : `${formatCount(signups)} new sign-ups are ${data.signupWindow ? `created ${formatWindow(data.signupWindow)}` : "recorded since May 2026"}. ${formatPct(conversion)} of them are on Monthly or Annual, and ${formatPct(notPaid)} are not.`,
      ],
    },
    {
      step: "02",
      title: "A small paying core funds the business",
      paragraphs: [
        `${formatCount(paid)} customers are paid now, today (export 27 Nov 2026), ${formatPct(share(paid, customers))} of ${formatCount(customers)}.`,
        `Membership revenue is ${formatMoney(membershipRevenue(data))}, ${formatPct(membershipShare(data))} of total revenue (${formatMoney(totalRevenue(data))}) (all time, Feb 2024 – Nov 2026). At list prices, the active memberships come to ${formatMoney(recordedPayingStock(data).value)} a year (27 Nov 2026).`,
      ],
    },
    {
      step: "03",
      title: "Retreats are the second engine, powered by regulars",
      paragraphs: [
        `Retreat revenue is ${formatMoney(retreatRevenue(data))} from ${formatCount(retreatPlaces(data))} places and ${formatCount(retreatCustomerCount(data))} customers, ${paidPerPlace == null ? "—" : formatMoney(paidPerPlace)} a place.`,
        `${formatPct(repeatRetreatShare(data))} of retreat customers have booked more than once. Their retreat revenue is ${formatPct(repeatRetreatRevenueShare(data))} of retreat revenue recorded on retreat customers.`,
      ],
    },
    {
      step: "04",
      title: "The two engines rarely meet",
      paragraphs: [
        `${formatCount(payingMembersWhoBookedRetreat(data))} customers are paid now (27 Nov 2026) and have booked a retreat. ${formatCount(retreatCustomersNeverPaying(data))} retreat customers have never been paying members.`,
        `Among retreat customers, average bookings are ${formatDecimal(paidBookings?.average ?? null)} for those who have been paying members and ${formatDecimal(neverBookings?.average ?? null)} for those who have not.`,
      ],
    },
    {
      step: "05",
      title: "Value is concentrated, and it is leaking",
      paragraphs: [
        `Segment A is ${formatCount(segmentA?.customers ?? 0)} customers, ${formatPct(segmentA?.customerShare ?? null)} of customers and ${formatPct(segmentA?.revenueShare ?? null)} of customer revenue.`,
        `${formatCount(formerPayers(data).length)} former payers are not paid now. Their membership spend is ${formatMoney(formerPayerMembershipRevenue(data))}. ${giftedComplimentaryNote(formerPayersLeftOut(data))}`,
        `${formatCount(annualAutoRenewOff(data).length)} active annual members have auto-renew off, ${formatMoney(annualAutoRenewOffValue(data))} at list prices. ${formatCount(annualAutoRenewOffExpiringByFeb2027(data))} of them have an expiry on or before 28 Feb 2027.`,
      ],
    },
    {
      step: "06",
      title: "The largest groups to work with are already customers",
      paragraphs: groups.map((group) => {
        const spent = group.group === "Former payers" ? `${formatMoney(group.revenue)} total spend (membership + shop)` : `${formatMoney(group.revenue)} in total`
        const leftOut = group.group === "Former payers" ? ` ${giftedComplimentaryNote(formerPayersLeftOut(data))}` : ""
        return `${group.group}: ${formatCount(group.customers)} customers, ${spent}, ${formatMoney(group.average ?? 0)} on average.${leftOut}`
      }),
    },
  ]
}

export function criticalFindings(data: WhqData): FindingCard[] {
  const paidSocial = channelRate(data, "Paid social")
  const search = channelRate(data, "Search")
  return [
    {
      label: "Revenue",
      paragraphs: [
        data.orderWindow
          ? `Shop revenue is ${formatMoney(shopOrderRevenue(data))}. Retreats are ${formatMoney(retreatRevenue(data))} (${formatPct(share(retreatRevenue(data), shopOrderRevenue(data)))}). Other shop revenue is ${formatMoney(otherShopRevenue(data))}.`
          : `Total revenue is ${formatMoney(totalRevenue(data))}. Membership is ${formatMoney(membershipRevenue(data))} (${formatPct(membershipShare(data))}). Retreats are ${formatMoney(retreatRevenue(data))} (${formatPct(retreatShare(data))}). Other revenue is ${formatMoney(otherRevenue(data))}.`,
      ],
    },
    {
      label: "Membership (risk)",
      paragraphs: [
        `${formatCount(activeMonthlyCount(data))} monthly and ${formatCount(activeAnnualCount(data))} annual memberships are active. ${formatCount(annualAutoRenewOff(data).length)} active annual memberships have auto-renew off, ${formatCount(annualAutoRenewOffExpiringByFeb2027(data))} with an expiry on or before 28 Feb 2027.`,
        `${formatCount(formerPayers(data).length)} people have a recorded membership payment and are not paid now. ${giftedComplimentaryNote(formerPayersLeftOut(data))}`,
      ],
    },
    {
      label: "Retreats (strength)",
      paragraphs: [
        `${formatCount(retreatCustomerCount(data))} customers have booked ${formatCount(retreatPlaces(data))} places. ${formatPct(repeatRetreatShare(data))} of retreat customers booked more than once, accounting for ${formatPct(repeatRetreatRevenueShare(data))} of their retreat revenue.`,
      ],
    },
    {
      label: "Acquisition",
      paragraphs: [
        `${formatCount(newSignups(data).length)} new sign-ups ${data.signupWindow ? `created ${formatWindow(data.signupWindow)}` : "since May 2026"}, ${formatPct(newSignupConversion(data))} of them on Monthly or Annual.`,
        `Paid social conversion is ${formatPct(paidSocial)}. Search conversion is ${formatPct(search)}.`,
      ],
    },
  ]
}

const DECEMBER_ORDERS = "2025-12"
const ORDER_BANDS: { band: string; test: (value: number) => boolean; highlight: boolean }[] = [
  { band: "£0", test: (value) => value === 0, highlight: false },
  { band: "£0.01–£50", test: (value) => value > 0 && value <= 50, highlight: true },
  { band: "£50.01–£100", test: (value) => value > 50 && value <= 100, highlight: false },
  { band: "£100.01–£300", test: (value) => value > 100 && value <= 300, highlight: false },
  { band: "£300+", test: (value) => value > 300, highlight: false },
]
const RETREAT_YEAR_1 = { start: "2024-11-01", end: "2025-10-31" }
const RETREAT_YEAR_2 = { start: "2025-11-01", end: "2026-10-31" }
const RETREAT_SEASON = [
  { label: "Nov", month: "11", year1: 2024, year2: 2025 },
  { label: "Dec", month: "12", year1: 2024, year2: 2025 },
  { label: "Jan", month: "01", year1: 2025, year2: 2026 },
  { label: "Feb", month: "02", year1: 2025, year2: 2026 },
  { label: "Mar", month: "03", year1: 2025, year2: 2026 },
  { label: "Apr", month: "04", year1: 2025, year2: 2026 },
  { label: "May", month: "05", year1: 2025, year2: 2026 },
  { label: "Jun", month: "06", year1: 2025, year2: 2026 },
  { label: "Jul", month: "07", year1: 2025, year2: 2026 },
  { label: "Aug", month: "08", year1: 2025, year2: 2026 },
  { label: "Sep", month: "09", year1: 2025, year2: 2026 },
  { label: "Oct", month: "10", year1: 2025, year2: 2026 },
]

export type SpendGroup = { customers: number; total: number; average: number | null }
export type MemberSpend = { annual: SpendGroup; monthly: SpendGroup; ratio: number | null }
export type OrderBand = { band: string; orders: number; orderShare: number | null; revenue: number; revenueShare: number | null; highlight: boolean }
export type RetreatMonthPoint = { month: string; label: string; year1: number; year2: number; year1Calendar: number; year2Calendar: number }
export type RetreatYearComparison = {
  revenue1: number
  revenue2: number
  places1: number
  places2: number
  customers1: number
  customers2: number
  revenueChange: number | null
  placesChange: number | null
  customersChange: number | null
  months: RetreatMonthPoint[]
}
export type MonthAov = { month: string; label: string; orders: number; revenue: number; aov: number | null; highlight: boolean }
export type DecemberBaskets = { decemberAov: number | null; otherAov: number | null; decemberOrders: number; decemberRevenue: number; multiItemOrders: number; months: MonthAov[] }
export type SpendBar = { plan: string; customers: number; average: number; label: string; highlight: boolean }
export type HeadlineCard = { id: string; title: string; paragraphs: string[]; caption: string; note: string; badge?: string }

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate()
  const clamped = Math.min(day, lastDay)
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), clamped)).toISOString().slice(0, 10)
}

export function formatUkDate(iso: string | null): string {
  if (!iso) return "—"
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
}

export function formatWindow(window: DateWindow | null): string {
  if (!window || (!window.start && !window.end)) return "All time"
  if (window.start && window.end) return `${formatUkDate(window.start)} – ${formatUkDate(window.end)}`
  if (window.start) return `From ${formatUkDate(window.start)}`
  return `To ${formatUkDate(window.end)}`
}

export function formatSignedPct(change: number | null): string {
  if (change == null || Number.isNaN(change)) return "—"
  const percent = Math.abs(change * 100)
  const sign = change > 0 ? "+" : change < 0 ? "−" : ""
  return `${sign}${percent.toFixed(1)}%`
}

function changeLine(current: number, previous: number | null): { text: string; direction: "up" | "down" | "flat" } | null {
  if (previous == null || previous === 0) return null
  const change = (current - previous) / previous
  const direction = Math.abs(change) < 0.0005 ? "flat" : change > 0 ? "up" : "down"
  return { text: `${formatSignedPct(change)} vs previous period`, direction }
}

function periodLines(current: number, previous: number | null, kind: "money" | "count", good: "up" | "down" = "up", previousSuffix = ""): Kpi["lines"] {
  if (previous == null) return []
  const previousText = kind === "money" ? formatMoney(previous) : formatCount(previous)
  const lines: Kpi["lines"] = [{ text: `${previousText} previously${previousSuffix}`, direction: "flat" }]
  if (!previous) return lines
  const delta = current - previous
  const ratio = delta / previous
  const direction: "up" | "down" | "flat" = Math.abs(ratio) < 0.0005 ? "flat" : delta > 0 ? "up" : "down"
  const signed = kind === "money" ? `${delta > 0 ? "+" : ""}${formatMoney(delta)}` : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${formatCount(Math.abs(delta))}`
  lines.push({ text: `${signed} (${formatSignedPct(ratio)})`, direction, good })
  return lines
}

export const STATUS_NOTE = "As of Nov 2026 (not filtered)"

export function statusBadge(data: WhqData): string | undefined {
  return data.orderWindow ? STATUS_NOTE : undefined
}

export function allTimeBadge(data: WhqData): string | undefined {
  return data.orderWindow ? "All time" : undefined
}

export function scopeByDate(data: WhqData, window: DateWindow | null): WhqData {
  const source = data.sourceOrders?.length ? data.sourceOrders : data.orders
  if (!window || (!window.start && !window.end)) {
    return { ...data, orders: source, sourceOrders: source, orderWindow: null, signupWindow: null }
  }
  return {
    ...data,
    sourceOrders: source,
    orders: source.filter((order) => inWindow(order.orderDate, window)),
    orderWindow: window,
    signupWindow: window,
  }
}

export function previousWindow(window: DateWindow | null): DateWindow | null {
  if (!window?.start || !window.end) return null
  const days = dayNumber(window.end) - dayNumber(window.start) + 1
  if (days <= 0) return null
  const end = addDays(window.start, -1)
  return { start: addDays(end, -(days - 1)), end }
}

export function applyRetreatFilters(data: WhqData, locations: string[], customerType: "all" | "ever" | "never"): WhqData {
  if (!locations.length && customerType === "all") return data
  const customersById = new Map(data.customers.map((customer) => [customer.customerId, customer]))
  const orders = data.orders.filter((order) => {
    if (locations.length && order.category === "Retreat") {
      const location = order.retreatLocation || UNRECORDED_LOCATION
      if (!locations.includes(location)) return false
    }
    if (customerType !== "all") {
      const everPaid = customersById.get(order.customerId)?.everPaidMember === true
      if (customerType === "ever" && !everPaid) return false
      if (customerType === "never" && everPaid) return false
    }
    return true
  })
  let customers = data.customers
  if (customerType === "ever") customers = customers.filter((customer) => customer.everPaidMember === true)
  if (customerType === "never") customers = customers.filter((customer) => customer.everPaidMember !== true)
  if (locations.length) {
    const ids = new Set(orders.filter((order) => order.isValidSale === true && order.category === "Retreat").map((order) => order.customerId))
    customers = customers.filter((customer) => ids.has(customer.customerId))
  }
  return { ...data, orders, customers, retreatView: true }
}

export function withSignupFilters(data: WhqData, channels: string[], plans: string[]): WhqData {
  return { ...data, signupChannels: channels.length ? channels : null, signupPlans: plans.length ? plans : null }
}

export function retreatLocationOptions(data: WhqData): string[] {
  const locations = new Set<string>()
  data.orders.forEach((order) => {
    if (order.category === "Retreat") locations.add(order.retreatLocation || UNRECORDED_LOCATION)
  })
  return [...locations].sort((left, right) => left.localeCompare(right))
}

export function acquisitionChannelOptions(data: WhqData): string[] {
  const channels = new Set<string>()
  data.customers.forEach((customer) => {
    if (customer.acquisitionChannel && customer.acquisitionChannel !== "Migrated (pre-May-26)") channels.add(customer.acquisitionChannel)
  })
  return [...channels].sort((left, right) => left.localeCompare(right))
}

export function signupPlanOptions(): string[] {
  return ["Free", "Monthly", "Annual"]
}

export function datasetLastOrderDate(data: WhqData): string | null {
  let best = ""
  lifetimeOrders(data).forEach((order) => {
    const stamp = order.orderDatetime || order.orderDate || ""
    if (stamp > best) best = stamp
  })
  return best ? best.slice(0, 10) : null
}

function spendGroup(rows: Customer[]): SpendGroup {
  const total = rows.reduce((sum, customer) => sum + amount(customer.mpTotalSpent), 0)
  return { customers: rows.length, total, average: rows.length ? total / rows.length : null }
}

export function memberSpendComparison(data: WhqData): MemberSpend {
  const annual = spendGroup(data.customers.filter((customer) => customer.mpEverAnnual === true))
  const monthly = spendGroup(data.customers.filter((customer) => customer.mpEverMonthly === true && customer.mpEverAnnual !== true && amount(customer.mpTotalSpent) > 0))
  return { annual, monthly, ratio: annual.average != null && monthly.average ? annual.average / monthly.average : null }
}

export function memberSpendBars(data: WhqData): SpendBar[] {
  const spend = memberSpendComparison(data)
  return [
    { plan: "Annual members", customers: spend.annual.customers, average: spend.annual.average ?? 0, label: `${formatMoney(spend.annual.average ?? 0)} · ${formatCount(spend.annual.customers)}`, highlight: true },
    { plan: "Monthly-only members", customers: spend.monthly.customers, average: spend.monthly.average ?? 0, label: `${formatMoney(spend.monthly.average ?? 0)} · ${formatCount(spend.monthly.customers)}`, highlight: false },
  ]
}

export function shopOrderCount(data: WhqData): number {
  return validOrders(data).length
}

export function shopOrderRevenue(data: WhqData): number {
  return validOrders(data).reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

export function averageOrderValue(data: WhqData): number | null {
  const orders = shopOrderCount(data)
  if (!orders) return null
  return shopOrderRevenue(data) / orders
}

export function shopOrderBands(data: WhqData): OrderBand[] {
  const orders = validOrders(data)
  const revenueTotal = shopOrderRevenue(data)
  return ORDER_BANDS.map((band) => {
    const rows = orders.filter((order) => band.test(amount(order.netRevenue)))
    const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
    return { band: band.band, orders: rows.length, orderShare: share(rows.length, orders.length), revenue, revenueShare: share(revenue, revenueTotal), highlight: band.highlight }
  })
}

function lifetimeRetreatOrders(data: WhqData): Order[] {
  return lifetimeValidOrders(data).filter((order) => order.category === "Retreat")
}

function ordersInRange(orders: Order[], start: string, end: string): Order[] {
  return orders.filter((order) => order.orderDate != null && order.orderDate >= start && order.orderDate <= end)
}

function retreatSpan(orders: Order[]): { revenue: number; places: number; customers: number } {
  return {
    revenue: orders.reduce((sum, order) => sum + amount(order.netRevenue), 0),
    places: orders.reduce((sum, order) => sum + amount(order.quantity), 0),
    customers: new Set(orders.map((order) => order.customerId).filter(Boolean)).size,
  }
}

export function retreatYearComparison(data: WhqData): RetreatYearComparison {
  const orders = lifetimeRetreatOrders(data)
  const year1 = ordersInRange(orders, RETREAT_YEAR_1.start, RETREAT_YEAR_1.end)
  const year2 = ordersInRange(orders, RETREAT_YEAR_2.start, RETREAT_YEAR_2.end)
  const first = retreatSpan(year1)
  const second = retreatSpan(year2)
  const placesIn = (rows: Order[], year: number, month: string) => rows
    .filter((order) => order.orderDate != null && order.orderDate.startsWith(`${year}-${month}`))
    .reduce((sum, order) => sum + amount(order.quantity), 0)
  return {
    revenue1: first.revenue,
    revenue2: second.revenue,
    places1: first.places,
    places2: second.places,
    customers1: first.customers,
    customers2: second.customers,
    revenueChange: share(second.revenue - first.revenue, first.revenue),
    placesChange: share(second.places - first.places, first.places),
    customersChange: share(second.customers - first.customers, first.customers),
    months: RETREAT_SEASON.map((month) => ({
      label: month.label,
      month: month.month,
      year1: placesIn(year1, month.year1, month.month),
      year2: placesIn(year2, month.year2, month.month),
      year1Calendar: month.year1,
      year2Calendar: month.year2,
    })),
  }
}

export function decemberBaskets(data: WhqData): DecemberBaskets {
  const retreats = lifetimeRetreatOrders(data)
  const inDecember = (order: Order) => order.orderDate != null && order.orderDate.startsWith(DECEMBER_ORDERS)
  const december = retreats.filter(inDecember)
  const other = retreats.filter((order) => !inDecember(order))
  const months = new Map<string, Order[]>()
  retreats.forEach((order) => {
    const month = order.orderDate ? order.orderDate.slice(0, 7) : ""
    const rows = months.get(month) ?? []
    rows.push(order)
    months.set(month, rows)
  })
  return {
    decemberAov: mean(december.map((order) => amount(order.netRevenue))),
    otherAov: mean(other.map((order) => amount(order.netRevenue))),
    decemberOrders: december.length,
    decemberRevenue: december.reduce((sum, order) => sum + amount(order.netRevenue), 0),
    multiItemOrders: lifetimeValidOrders(data).filter((order) => inDecember(order) && order.flagMissingLineItems === true).length,
    months: [...months.entries()]
      .sort((left, right) => left[0].localeCompare(right[0]))
      .map(([month, rows]) => ({
        month,
        label: month ? monthLabel(month) : "(No date)",
        orders: rows.length,
        revenue: rows.reduce((sum, order) => sum + amount(order.netRevenue), 0),
        aov: mean(rows.map((order) => amount(order.netRevenue))),
        highlight: month === DECEMBER_ORDERS,
      })),
  }
}

const BURSARY_PRODUCT = "96387"
const ANNUAL_PRODUCT = "96386"
const ANNUAL_PRICE = 190

export const BURSARY_ANNUAL_CAPTION =
  "Bursary is Memberpress product 96387, Gold Star WHQer Bursary, a free year. A carried-over place is a Memberful Annual plan with no recorded Memberpress or Memberful payment. A conversion is a recorded payment of £190 or more on the annual plan."

export type BursaryStep = { label: string; customers: number; share: number | null; highlight: boolean }
export type BursaryOutcome = { label: string; customers: number; share: number | null; order: number; revenue: number }
export type BursaryConversion = {
  bursary: number
  annual: number
  active: number
  carriedOver: number
  carriedActive: number
  lapsed: number
  monthly: number
  rate: number | null
  revenue: number
  sameDay: number
  steps: BursaryStep[]
  outcomes: BursaryOutcome[]
}

function isGoldAnnual(record: MembershipRecord): boolean {
  if (record.platform === "Memberpress" && record.productId === ANNUAL_PRODUCT) return true
  return record.platform === "Memberful" && record.plan === "Annual" && record.price === ANNUAL_PRICE
}

function bursaryCohort(data: WhqData): { customerId: string; rows: MembershipRecord[]; start: string | null }[] {
  const groups = new Map<string, MembershipRecord[]>()
  data.memberships.forEach((record) => {
    if (!record.customerId) return
    const rows = groups.get(record.customerId) ?? []
    rows.push(record)
    groups.set(record.customerId, rows)
  })
  return [...groups.entries()].flatMap(([customerId, rows]) => {
    const bursary = rows.filter((record) => record.platform === "Memberpress" && record.productId === BURSARY_PRODUCT)
    if (!bursary.length) return []
    const start = bursary.map((record) => record.joined).filter((joined): joined is string => joined != null).sort()[0] ?? null
    return [{ customerId, rows, start }]
  })
}

function laterGoldAnnual(rows: MembershipRecord[], start: string | null): MembershipRecord[] {
  if (!start) return []
  return rows.filter((record) => isGoldAnnual(record) && record.joined != null && record.joined > start)
}

export function bursaryAnnualConversion(data: WhqData): BursaryConversion {
  const customers = new Map(data.customers.map((customer) => [customer.customerId, customer]))
  const cohort = bursaryCohort(data)
  const outcomeLabels = [
    "Annual in Memberful, £0 recorded, still active",
    "Annual in Memberful, £0 recorded, since lapsed",
    "Monthly plan",
    "Free on Memberful",
    "Still on the free bursary",
    "Bursary ended",
    "Paid £190 or more on the annual plan, still active",
    "Paid £190 or more on the annual plan, since lapsed",
    "Annual in Memberful, under £190, still active",
    "Annual in Memberful, under £190, since lapsed",
  ]
  const grouped = new Map<string, string[]>()
  let sameDay = 0
  cohort.forEach(({ customerId, rows, start }) => {
    const person = customers.get(customerId)
    const recorded = person ? recordedMembershipSpend(person) : 0
    const annuals = laterGoldAnnual(rows, start)
    const movedMonthly = rows.some((record) => record.platform === "Memberful" && record.plan === "Monthly" && start != null && record.joined != null && record.joined > start)
    const onMemberful = rows.some((record) => record.platform === "Memberful")
    const bursaryActive = rows.some((record) => record.platform === "Memberpress" && record.productId === BURSARY_PRODUCT && record.state === "Active")
    const sameDayAnnual = rows.some((record) => record.platform === "Memberpress" && record.productId === ANNUAL_PRODUCT && start != null && record.joined === start)
    if (sameDayAnnual && !annuals.length) sameDay += 1
    const stillActive = annuals.some((record) => record.state === "Active")
    const annualLabel = recorded <= 0 ? (stillActive ? outcomeLabels[0] : outcomeLabels[1]) : recorded >= ANNUAL_PRICE ? (stillActive ? outcomeLabels[6] : outcomeLabels[7]) : stillActive ? outcomeLabels[8] : outcomeLabels[9]
    const label = annuals.length
      ? annualLabel
      : movedMonthly
        ? outcomeLabels[2]
        : onMemberful
          ? outcomeLabels[3]
          : bursaryActive
            ? outcomeLabels[4]
            : outcomeLabels[5]
    const people = grouped.get(label) ?? []
    people.push(customerId)
    grouped.set(label, people)
  })
  const revenueOf = (ids: string[]) => ids.reduce((sum, id) => sum + amount(customers.get(id)?.membershipRevenue ?? null), 0)
  const outcomes = outcomeLabels
    .map((label, order) => {
      const ids = grouped.get(label) ?? []
      return { label, customers: ids.length, share: share(ids.length, cohort.length), order, revenue: revenueOf(ids) }
    })
    .filter((row) => row.customers > 0)
  const carriedIds = [...(grouped.get(outcomeLabels[0]) ?? []), ...(grouped.get(outcomeLabels[1]) ?? [])]
  const paidIds = [...(grouped.get(outcomeLabels[6]) ?? []), ...(grouped.get(outcomeLabels[7]) ?? [])]
  const carriedOver = carriedIds.length
  const carriedActive = grouped.get(outcomeLabels[0])?.length ?? 0
  const annual = paidIds.length
  const active = grouped.get(outcomeLabels[6])?.length ?? 0
  const revenue = revenueOf(paidIds)
  const steps: BursaryStep[] = [
    { label: "Free bursary", customers: cohort.length, share: share(cohort.length, cohort.length), highlight: false },
    { label: "Annual at £0", customers: carriedOver, share: share(carriedOver, cohort.length), highlight: true },
  ]
  if (annual > 0) steps.push({ label: "Paid £190 or more", customers: annual, share: share(annual, cohort.length), highlight: false })
  return {
    bursary: cohort.length,
    annual,
    active,
    carriedOver,
    carriedActive,
    lapsed: annual - active,
    monthly: grouped.get(outcomeLabels[2])?.length ?? 0,
    rate: share(annual, cohort.length),
    revenue,
    sameDay,
    steps,
    outcomes,
  }
}

export function bursarySameDayNote(count: number): string {
  if (!count) return ""
  const people = count === 1 ? "customer has" : "customers have"
  const verb = count === 1 ? "is" : "are"
  return `${formatCount(count)} ${people} both Memberpress products on the same day and ${verb} not counted as a switch.`
}

function annualOutlierNote(data: WhqData): string {
  const annual = data.customers.filter((customer) => customer.mpEverAnnual === true)
  if (annual.length < 2) return ""
  const ranked = [...annual].sort((left, right) => amount(right.mpTotalSpent) - amount(left.mpTotalSpent) || left.customerId.localeCompare(right.customerId))
  const top = ranked[0]
  const spend = amount(top.mpTotalSpent)
  const next = amount(ranked[1].mpTotalSpent)
  if (spend < 1000 || spend < next + 1000) return ""
  const rest = annual.filter((customer) => customer.customerId !== top.customerId)
  const average = rest.reduce((sum, customer) => sum + amount(customer.mpTotalSpent), 0) / rest.length
  return `Includes one ${formatMoney(spend)} Memberpress payment (customer ${top.customerId}), probably a donation; without it the annual average is ${formatMoney(average)}.`
}

export function headlineCards(data: WhqData): HeadlineCard[] {
  const growth = growthComparison(data)
  const year1Revenue = growth.shop1 + growth.received1.mid
  const year2Revenue = growth.shop2 + growth.received2.mid
  const spend = memberSpendComparison(data)
  const bookings = averageBookingsByMembershipHistory(data)
  const paidBookings = bookings.find((row) => row.type === "Has been a paying member")
  const neverBookings = bookings.find((row) => row.type === "Never a paying member")
  const bands = shopOrderBands(data)
  const underFifty = bands.find((band) => band.band === "£0.01–£50")
  const large = bands.find((band) => band.band === "£300+")
  const retreats = retreatYearComparison(data)
  const december = decemberBaskets(data)
  const bursary = bursaryAnnualConversion(data)
  const orderCaption = data.orderWindow ? `Valid shop orders, ${formatWindow(data.orderWindow)}.` : "All valid shop orders."
  const largeOrders = large?.orders ?? 0
  return [
    {
      id: "membership-value",
      title: "Membership is the high-value product, and annual members are worth most",
      paragraphs: [
        `Membership is ${formatPct(share(growth.received2.mid, year2Revenue))} of revenue in Year 2 (down from ${formatPct(share(growth.received1.mid, year1Revenue))} in Year 1).`,
        `Annual members have spent ${formatMoney(spend.annual.average ?? 0)} each on average, against ${formatMoney(spend.monthly.average ?? 0)} for monthly-only members (${formatDecimal(spend.ratio)}×).`,
        `Paying members book ${formatDecimal(paidBookings?.average ?? null)} retreats on average, against ${formatDecimal(neverBookings?.average ?? null)} for non-members.`,
      ],
      caption: "Memberpress spend per member, Feb 2024 – May 2026.",
      note: annualOutlierNote(data),
      badge: allTimeBadge(data),
    },
    {
      id: "low-ticket",
      title: "Retreats are a low-ticket, high-volume product",
      paragraphs: [
        `Average shop order is ${formatMoney(averageOrderValue(data) ?? 0)}.`,
        `${formatPct(underFifty?.orderShare ?? null)} of orders are under £50 and bring in ${formatPct(underFifty?.revenueShare ?? null)} of shop revenue.`,
        largeOrders === 0 ? "No orders were £300 or more in this period." : `Only ${formatCount(largeOrders)} orders were £300 or more.`,
      ],
      caption: orderCaption,
      note: "",
    },
    {
      id: "retreat-demand",
      title: "Retreat demand: two full years compared",
      paragraphs: [
        `Retreat revenue ${formatMoney(retreats.revenue1)} → ${formatMoney(retreats.revenue2)} (${formatSignedPct(retreats.revenueChange)}). Places ${formatCount(retreats.places1)} → ${formatCount(retreats.places2)} (${formatSignedPct(retreats.placesChange)}). Customers ${formatCount(retreats.customers1)} → ${formatCount(retreats.customers2)} (${formatSignedPct(retreats.customersChange)}).`,
      ],
      caption: "Valid retreat orders, 1 Nov 2024 – 31 Oct 2025 against 1 Nov 2025 – 31 Oct 2026. Places are the quantity on each order.",
      note: "Two complete 12-month periods. Shop data runs 23 Sep 2024 – 24 Nov 2026.",
      badge: allTimeBadge(data),
    },
    {
      id: "december",
      title: "December baskets are bigger",
      paragraphs: [
        `In December 2025, revenue per retreat order was ${december.decemberOrders ? formatMoney(december.decemberAov ?? 0) : "—"}, against ${december.months.some((month) => !month.highlight && month.orders) ? formatMoney(december.otherAov ?? 0) : "—"} in other months.`,
        `${formatCount(december.multiItemOrders)} December orders held more than one item.`,
      ],
      caption: "Orders where the total exceeds the first item had more than one item; the export lists only the first.",
      note: "",
      badge: allTimeBadge(data),
    },
    {
      id: "bursary-annual",
      title: "Gold Star bursary places",
      paragraphs: [
        `${formatCount(bursary.bursary)} customers held the Gold Star WHQer Bursary (a free year). ${formatCount(bursary.carriedOver)} now show as Annual in Memberful with £0 recorded; their free year was carried over as an annual plan.`,
        ...(bursary.annual > 0
          ? [`${formatCount(bursary.annual)} bursary holders have a recorded payment of ${formatMoney(ANNUAL_PRICE)} or more on the annual plan.`]
          : []),
      ],
      caption: BURSARY_ANNUAL_CAPTION,
      note: bursarySameDayNote(bursary.sameDay),
      badge: allTimeBadge(data),
    },
  ]
}

export function overviewKpis(data: WhqData, previous?: WhqData | null): Kpi[] {
  const customers = customerCount(data)
  const paid = paidNowCustomers(data).length
  const aov = averageOrderValue(data)
  const previousAov = previous ? averageOrderValue(previous) : null
  const aovChange = aov != null && previousAov != null ? changeLine(aov, previousAov) : null
  const filtered = data.orderWindow != null
  const shop = shopOrderRevenue(data)
  const recorded = recordedPayingStock(data)
  const shopChange = previous ? changeLine(shop, shopOrderRevenue(previous)) : null
  const retreatChange = previous ? changeLine(retreatCustomerCount(data), retreatCustomerCount(previous)) : null
  return [
    {
      label: filtered ? "Shop revenue" : "Total revenue",
      value: formatMoneyCompact(filtered ? shop : totalRevenue(data)),
      lines: [{ text: formatMoney(filtered ? shop : totalRevenue(data)), direction: "flat" }, ...(shopChange ? [shopChange] : [])],
      caption: filtered ? `${formatCount(shopOrderCount(data))} valid shop orders` : "Membership, valid shop orders, Memberful donations",
    },
    {
      label: "Membership run-rate",
      value: formatMoney(recorded.value),
      lines: [
        { text: `${formatCount(recorded.monthly)} monthly, ${formatCount(recorded.annual)} annual`, direction: "flat" },
        { text: `${formatCount(recorded.plans)} including ${formatCount(recorded.unpaid)} plans with no recorded payment`, direction: "flat" },
      ],
      caption: "At list prices",
      badge: statusBadge(data),
    },
    {
      label: "Paid now",
      value: formatCount(paid),
      lines: [{ text: `${formatPct(share(paid, customers))} of ${formatCount(customers)} customers`, direction: "flat" }],
      caption: "Monthly or annual, active",
      badge: statusBadge(data),
    },
    {
      label: "Retreat customers",
      value: formatCount(retreatCustomerCount(data)),
      lines: [{ text: `${formatCount(retreatPlaces(data))} places`, direction: "flat" }, ...(retreatChange ? [retreatChange] : [])],
      caption: formatMoney(retreatRevenue(data)),
    },
    {
      label: "Average order value",
      value: aov == null ? "—" : formatMoney(aov),
      lines: aovChange ? [aovChange] : [],
      caption: `${formatCount(shopOrderCount(data))} completed shop orders`,
    },
  ]
}

function periodEnd(window: DateWindow | null | undefined): string | null {
  if (!window || (!window.start && !window.end)) return null
  if (window.start && window.end) return window.start > window.end ? window.start : window.end
  return window.end ?? window.start ?? null
}

function orderedBounds(window: DateWindow | null | undefined): { start: string; end: string } | null {
  if (!window || (!window.start && !window.end)) return null
  const start = window.start ?? "2000-01-01"
  const end = window.end ?? "2099-12-31"
  return start <= end ? { start, end } : { start: end, end: start }
}

function receivedLooksEstimated(bounds: { start: string; end: string } | null): boolean {
  return Boolean(bounds && bounds.start < "2026-05-01")
}

function stockCaption(stock: PayingStock, fallback: string): string {
  const parts: string[] = []
  if (stock.estimated) parts.push("est.")
  if (stock.snapped) parts.push(`Nearest date to ${formatUkDate(stock.requested)}`)
  return parts.length ? parts.join(" · ") : fallback
}

export function membershipKpis(data: WhqData, previous?: WhqData | null): Kpi[] {
  const end = periodEnd(data.orderWindow)
  const previousEnd = previous ? periodEnd(previous.orderWindow) : null
  const stock = end ? payingStockOn(data, end) : null
  const previousStock = previousEnd ? payingStockOn(data, previousEnd) : null
  const bounds = orderedBounds(data.orderWindow)
  const previousBounds = previous ? orderedBounds(previous.orderWindow) : null
  const received = bounds ? membershipReceivedBetween(data, bounds.start, bounds.end) : null
  const previousReceived = previousBounds ? membershipReceivedBetween(data, previousBounds.start, previousBounds.end) : null
  const lapsed = bounds ? lapsedInPeriod(data, bounds.start, bounds.end) : null
  const previousLapsed = previousBounds ? lapsedInPeriod(data, previousBounds.start, previousBounds.end) : null
  const recorded = recordedPayingStock(data)
  const asOf = stock?.date ?? MEMBERSHIP_AS_OF
  const asOfLabel = formatUkDate(asOf)
  const onDate = stock ? `On ${asOfLabel}` : `On ${formatUkDate(MEMBERSHIP_AS_OF)}`
  const previousEstimate = previousStock?.estimated ? " · est." : ""
  const monthlyCount = stock ? stock.monthly.length : recorded.monthly
  const annualCount = stock ? stock.annual.length : recorded.annual
  const runValue = stock ? listPriceValue(monthlyCount, annualCount) : recorded.value
  const previousRun = previousStock ? listPriceValue(previousStock.monthly.length, previousStock.annual.length) : null
  const paying = monthlyCount + annualCount
  const previousPaying = previousStock ? previousStock.monthly.length + previousStock.annual.length : null
  const showAutoRenew = asOf === MEMBERSHIP_AS_OF
  const signupsBlocked = signupsOutOfRange(data)
  const previousSignupEnd = previous ? periodEnd(previous.signupWindow) : null
  const signupsComparable = Boolean(previous && previousSignupEnd && previousSignupEnd >= MEMBERFUL_SIGNUP_START)
  const signupLines: Kpi["lines"] = signupsBlocked ? [] : [{ text: `${formatPct(newSignupConversion(data))} on Monthly or Annual`, direction: "flat" }]
  if (!signupsBlocked && previous) {
    if (!signupsComparable) signupLines.push({ text: `No comparison: sign-up data starts ${formatUkDate(MEMBERFUL_SIGNUP_START)}`, direction: "flat" })
    else signupLines.push(...periodLines(newSignups(data).length, newSignups(previous).length, "count"))
  }
  const moneyLines: Kpi["lines"] = received
    ? [{ text: `${formatMoney(received.low)}–${formatMoney(received.high)}${receivedLooksEstimated(bounds) ? " · est." : ""}`, direction: "flat" }, ...periodLines(received.mid, previousReceived ? previousReceived.mid : null, "money", "up", receivedLooksEstimated(previousBounds) ? " · est." : "")]
    : [{ text: formatMoney(membershipRevenue(data)), direction: "flat" }]
  return [
    {
      key: "run-rate",
      label: `Membership run-rate on ${asOfLabel}`,
      value: formatMoney(runValue),
      lines: [{ text: `${formatCount(stock ? monthlyCount : recorded.monthly)} monthly, ${formatCount(stock ? annualCount : recorded.annual)} annual`, direction: "flat" }, ...periodLines(runValue, previousRun, "money", "up", previousEstimate)],
      caption: stock ? stockCaption(stock, "At list prices") : "At list prices",
      badge: onDate,
    },
    {
      key: "paying",
      label: `Paying members on ${asOfLabel}`,
      value: formatCount(paying),
      lines: stock ? periodLines(paying, previousPaying, "count", "up", previousEstimate) : [{ text: `${formatCount(recorded.plans)} including ${formatCount(recorded.unpaid)} plans with no recorded payment`, direction: "flat" }],
      caption: stock ? stockCaption(stock, "With a recorded payment") : "With a recorded payment",
      badge: onDate,
    },
    {
      key: "received",
      label: "Membership money received",
      value: received ? formatMoney(received.mid) : formatMoneyCompact(membershipRevenue(data)),
      lines: moneyLines,
      caption: received ? "Payments placed in these months" : `${formatPct(membershipShare(data))} of total revenue`,
      badge: received ? undefined : allTimeBadge(data),
    },
    {
      key: "monthly",
      label: `Monthly on ${asOfLabel}`,
      value: formatCount(monthlyCount),
      lines: periodLines(monthlyCount, previousStock ? previousStock.monthly.length : null, "count", "up", previousEstimate),
      caption: stock ? stockCaption(stock, "With a recorded payment") : "With a recorded payment",
      badge: onDate,
    },
    {
      key: "annual",
      label: `Annual on ${asOfLabel}`,
      value: formatCount(annualCount),
      lines: [...(showAutoRenew ? [{ text: `${formatCount(annualAutoRenewOff(data).length)} with auto-renew off`, direction: "flat" as const }] : []), ...periodLines(annualCount, previousStock ? previousStock.annual.length : null, "count", "up", previousEstimate)],
      caption: stock ? stockCaption(stock, "With a recorded payment") : "With a recorded payment",
      tone: showAutoRenew ? "red" : undefined,
      badge: onDate,
    },
    {
      key: "free",
      label: "Free members",
      value: formatCount(freeMemberCount(data)),
      lines: [{ text: `${formatPct(share(freeMemberCount(data), customerCount(data)))} of customers`, direction: "flat" }],
      caption: "Current membership",
      badge: STATUS_NOTE,
    },
    {
      key: "signups",
      label: "New sign-ups",
      value: formatCount(newSignups(data).length),
      lines: signupLines,
      caption: data.signupWindow ? formatWindow(data.signupWindow) : "Since May 2026",
    },
    lapsed
      ? {
          key: "lapsed",
          label: "Lapsed in this period",
          value: formatCount(lapsed.length),
          lines: periodLines(lapsed.length, previousLapsed ? previousLapsed.length : null, "count", "down"),
          caption: "Paid membership ended, not paying now",
          tone: "red",
        }
      : {
          key: "lapsed",
          label: "Former payers",
          value: formatCount(formerPayers(data).length),
          lines: [{ text: `${formatMoney(formerPayerMembershipRevenue(data))} membership revenue`, direction: "flat" }],
          caption: `Paid before, not paid now. ${giftedComplimentaryNote(formerPayersLeftOut(data))}`,
          tone: "red",
          badge: allTimeBadge(data),
        },
  ]
}

export function retreatKpis(data: WhqData, previous?: WhqData | null): Kpi[] {
  const revenueChange = previous ? changeLine(retreatRevenue(data), retreatRevenue(previous)) : null
  const placesChange = previous ? changeLine(retreatPlaces(data), retreatPlaces(previous)) : null
  const customerChange = previous ? changeLine(retreatCustomerCount(data), retreatCustomerCount(previous)) : null
  return [
    {
      label: "Retreat revenue",
      value: formatMoneyCompact(retreatRevenue(data)),
      lines: [{ text: formatMoney(retreatRevenue(data)), direction: "flat" }, ...(revenueChange ? [revenueChange] : [])],
      caption: data.orderWindow
        ? formatPct(share(retreatRevenue(data), shopOrderRevenue(data))) + " of shop revenue in this range"
        : formatPct(retreatShare(data)) + " of total revenue",
    },
    {
      label: "Retreat customers",
      value: formatCount(retreatCustomerCount(data)),
      lines: [{ text: `${formatPct(repeatRetreatShare(data))} booked more than once`, direction: "flat" }, ...(customerChange ? [customerChange] : [])],
      caption: "Valid retreat sales",
    },
    {
      label: "Places",
      value: formatCount(retreatPlaces(data)),
      lines: [{ text: `${formatMoney(averagePaidPerPlace(data) ?? 0)} average paid`, direction: "flat" }, ...(placesChange ? [placesChange] : [])],
      caption: "Quantity on valid retreat orders",
    },
    {
      label: "Repeat revenue",
      value: formatPct(repeatRetreatRevenueShare(data)),
      lines: [{ text: "Of retreat-customer retreat revenue", direction: "flat" }],
      caption: "Customers with more than one booking",
    },
  ]
}

export function pageLede(data: WhqData, tab: "overview" | "membership" | "retreats" | "customers"): string {
  if (tab === "overview") return growthVerdict(growthComparison(data))
  if (tab === "membership") return `${formatCount(paidNowCustomers(data).length)} customers are paid now (27 Nov 2026). ${formatCount(freeMemberCount(data))} are on the free plan.`
  if (tab === "retreats") {
    const shop = data.orderWindow ? `Shop revenue in this range is ${formatMoney(shopOrderRevenue(data))}.` : `Shop revenue in 2025 was ${formatMoney(shopRevenue2025(data))}.`
    return `${formatMoney(retreatRevenue(data))} from ${formatCount(retreatPlaces(data))} places. ${shop}`
  }
  const segmentA = revenueSegments(data).find((row) => row.segment === "A")
  return `Segment A is ${formatCount(segmentA?.customers ?? 0)} customers and ${formatPct(segmentA?.revenueShare ?? null)} of customer revenue.`
}

export function autoRenewCaption(data: WhqData): string {
  return `${formatCount(annualAutoRenewOff(data).length)} active annual members have auto-renew off (${formatMoney(annualAutoRenewOffValue(data))} at list prices). ${formatCount(annualAutoRenewOffExpiringByFeb2027(data))} expire on or before 28 Feb 2027. ${formatCount(newAnnualAutoRenewOff(data))} of the auto-renew-off annuals are new sign-ups.`
}

export function leadTimeCaption(data: WhqData): string {
  const lead = bookingLeadTime(data)
  return `Median ${formatDecimal(lead.median, 0)} days across ${formatCount(lead.included)} dated bookings.`
}

export function shopYearCaption(data: WhqData): string {
  if (data.orderWindow) return `${formatMoney(shopOrderRevenue(data))} of valid shop revenue falls in ${formatWindow(data.orderWindow)}.`
  return `${formatMoney(shopRevenue2025(data))} of valid shop revenue falls in 2025.`
}

export const RETARGET = {
  renewalDays: 90,
  newDays: 90,
  quietDays: 180,
  loyalMonths: 6,
  repeatBookings: 2,
  engagedBookings: 1,
  engagedLogins: 10,
  highValueMin: 300,
  loginQuietBefore: "2026-01-01",
  bursaryPlan: "Bursary donation",
} as const

export type RetargetGroupId = "keep" | "win-back" | "grow" | "convert"
export type RetargetSegmentId = "a1" | "a2" | "a3" | "a4" | "b1" | "b2" | "b3" | "c1" | "d1" | "d2" | "d3"
export type RetargetTagId = "no-retreat" | "retreats-lapsed" | "high-value" | "no-payment"

export const RETARGET_GROUPS: { id: RetargetGroupId; label: string; detail: string }[] = [
  { id: "keep", label: "KEEP", detail: "Paying now, at risk" },
  { id: "win-back", label: "WIN BACK", detail: "Paid before, not now" },
  { id: "grow", label: "GROW", detail: "Paying now, upgrade" },
  { id: "convert", label: "CONVERT", detail: "Never paid for membership" },
]

type RetargetSegmentSpec = {
  id: RetargetSegmentId
  code: string
  groupId: RetargetGroupId
  label: string
  action: string
  test: (customer: Customer, ctx: { end: string; renewalLimit: string; recentFrom: string }) => boolean
}

type RetargetTagSpec = {
  id: RetargetTagId
  label: string
  test: (customer: Customer, end: string) => boolean
}

const RETARGET_SEGMENTS: RetargetSegmentSpec[] = [
  {
    id: "a1",
    code: "A1",
    groupId: "keep",
    label: `Annual renewal due in ${formatCount(RETARGET.renewalDays)} days`,
    action: "Renewal reminder",
    test: (customer, ctx) => customer.mfPlan === "Annual" && customer.mfActive === true && customer.mfAutoRenew === false && customer.mfExpiry != null && customer.mfExpiry <= ctx.renewalLimit,
  },
  {
    id: "a2",
    code: "A2",
    groupId: "keep",
    label: "Annual, auto-renew off (later)",
    action: "Renewal reminder, later",
    test: (customer, ctx) => customer.mfPlan === "Annual" && customer.mfActive === true && customer.mfAutoRenew === false && customer.mfExpiry != null && customer.mfExpiry > ctx.renewalLimit,
  },
  {
    id: "a3",
    code: "A3",
    groupId: "keep",
    label: `New monthly member, first ${formatCount(RETARGET.newDays)} days`,
    action: "onboarding",
    test: (customer, ctx) => customer.currentMembership === "Monthly - active" && customer.mfMigrated === false && customer.mfCreated != null && customer.mfCreated >= ctx.recentFrom,
  },
  {
    id: "a4",
    code: "A4",
    groupId: "keep",
    label: "Paying member, gone quiet",
    action: "Re-engage",
    test: (customer, ctx) => isPaidNow(customer) && (customer.mpLastLogin == null || customer.mpLastLogin < RETARGET.loginQuietBefore) && shopIsQuiet(ctx.end, customer.lastWooOrder, true),
  },
  {
    id: "b1",
    code: "B1",
    groupId: "win-back",
    label: "Lapsed since May 2026",
    action: "Win back, recent",
    test: (customer) => (customer.currentMembership === "Monthly - lapsed" || customer.currentMembership === "Annual - lapsed") && recordedMembershipSpend(customer) > 0,
  },
  {
    id: "b2",
    code: "B2",
    groupId: "win-back",
    label: "Paid before, now on free plan",
    action: "Win back",
    test: (customer) => customer.currentMembership === "Free" && customer.everPaidMember === true,
  },
  {
    id: "b3",
    code: "B3",
    groupId: "win-back",
    label: "Paid in Memberpress, never moved",
    action: "Win back, check contact",
    test: (customer) => customer.currentMembership === "Memberpress only (not migrated)" && amount(customer.mpTotalSpent) > 0,
  },
  {
    id: "c1",
    code: "C1",
    groupId: "grow",
    label: "Loyal monthly, offer annual",
    action: "upgrade",
    test: (customer) => customer.currentMembership === "Monthly - active" && monthsPaidOf(customer) >= RETARGET.loyalMonths,
  },
  {
    id: "d1",
    code: "D1",
    groupId: "convert",
    label: "Retreat regular, not a member",
    action: "Membership offer",
    test: (customer) => !isPaidNow(customer) && customer.everPaidMember === false && amount(customer.retreatBookings) >= RETARGET.repeatBookings,
  },
  {
    id: "d2",
    code: "D2",
    groupId: "convert",
    label: "Engaged free member",
    action: "Upgrade offer",
    test: (customer) => customer.currentMembership === "Free" && customer.everPaidMember === false && (amount(customer.retreatBookings) >= RETARGET.engagedBookings || amount(customer.mpLoginCount) >= RETARGET.engagedLogins),
  },
  {
    id: "d3",
    code: "D3",
    groupId: "convert",
    label: `New free sign-up, last ${formatCount(RETARGET.newDays)} days`,
    action: "Nurture",
    test: (customer, ctx) => customer.currentMembership === "Free" && customer.everPaidMember === false && customer.mfMigrated === false && customer.mfCreated != null && customer.mfCreated >= ctx.recentFrom,
  },
]

const RETARGET_TAGS: RetargetTagSpec[] = [
  { id: "no-retreat", label: "Never booked a retreat", test: (customer) => isPaidNow(customer) && customer.isRetreatCustomer === false },
  { id: "retreats-lapsed", label: "Retreats lapsed", test: (customer, end) => amount(customer.retreatBookings) >= RETARGET.repeatBookings && shopIsQuiet(end, customer.lastWooOrder, false) },
  { id: "high-value", label: `High value ${formatMoney(RETARGET.highValueMin)}+`, test: (customer) => amount(customer.totalRevenue) >= RETARGET.highValueMin },
  { id: "no-payment", label: "No payment recorded", test: (customer) => (customer.mfPlan === "Monthly" || customer.mfPlan === "Annual") && amount(customer.mpTotalSpent) + amount(customer.mfTotalSpend) === 0 },
]

export type RetargetCustomer = {
  customerId: string
  groupId: RetargetGroupId
  group: string
  groupOrder: number
  segmentId: RetargetSegmentId
  segmentCode: string
  segment: string
  segmentOrder: number
  action: string
  tags: string[]
  tagIds: RetargetTagId[]
  currentMembership: string
  monthsPaid: number | null
  paymentsLabel: string
  totalSpent: number
  retreats: number
  lastShopOrder: string | null
  daysSinceShopOrder: number | null
  expiry: string | null
  autoRenew: boolean | null
  showRenewal: boolean
  postcodeArea: string
  signupGoal: string
}

export type RetargetSegmentSummary = { id: RetargetSegmentId; code: string; label: string; customers: number; spend: number }
export type RetargetGroupSummary = { id: RetargetGroupId; label: string; detail: string; customers: number; spend: number; segments: RetargetSegmentSummary[] }
export type RetargetTagOption = { id: RetargetTagId; label: string }
export type RetargetList = { endDate: string; rows: RetargetCustomer[]; groups: RetargetGroupSummary[]; tags: RetargetTagOption[]; onboardingAction: string; upgradeAction: string }

function daysSince(end: string, iso: string | null): number | null {
  if (!iso) return null
  return dayNumber(end) - dayNumber(iso)
}

function shopIsQuiet(end: string, lastOrder: string | null, emptyCounts: boolean): boolean {
  const days = daysSince(end, lastOrder)
  if (days == null) return emptyCounts
  return days > RETARGET.quietDays
}

function monthsPaidOf(customer: Customer): number {
  return Math.round((amount(customer.mpTotalSpent) + amount(customer.mfTotalSpend)) / MONTHLY_LIST_PRICE)
}

function paymentKind(customer: Customer): "monthly" | "annual" | null {
  if (customer.currentMembership.startsWith("Monthly")) return "monthly"
  if (customer.currentMembership.startsWith("Annual")) return "annual"
  const monthly = customer.mpEverMonthly === true || customer.mfPlan === "Monthly"
  const annual = customer.mpEverAnnual === true || customer.mfPlan === "Annual"
  if (monthly && !annual) return "monthly"
  if (annual && !monthly) return "annual"
  return null
}

function membershipSpendOf(customer: Customer): number {
  return amount(customer.mpTotalSpent) + amount(customer.mfTotalSpend)
}

function membershipPayments(customer: Customer): { count: number | null; label: string } {
  const spend = membershipSpendOf(customer)
  if (customer.mpEverMonthly === true && customer.mpEverAnnual === true) return { count: null, label: `Mixed (${formatMoney(spend)})` }
  const kind = paymentKind(customer)
  if (!kind) return { count: null, label: "—" }
  if (spend === 0) return { count: null, label: "No payment recorded" }
  if (kind === "monthly") {
    const count = Math.round(spend / MONTHLY_LIST_PRICE)
    return { count, label: formatCount(count) }
  }
  const count = Math.round(spend / ANNUAL_LIST_PRICE)
  return { count, label: `${formatCount(count)} yr` }
}

function signedUpRecently(customer: Customer, recentFrom: string): boolean {
  return customer.mfMigrated === false && customer.mfCreated != null && customer.mfCreated >= recentFrom
}

function excludedFromRetarget(customer: Customer, recentFrom: string): boolean {
  if (customer.mfPlan === RETARGET.bursaryPlan && customer.everPaidMember !== true) return true
  const coldFree = customer.currentMembership === "Free" && customer.everPaidMember !== true && amount(customer.retreatBookings) < RETARGET.engagedBookings && amount(customer.mpLoginCount) < RETARGET.engagedLogins && !signedUpRecently(customer, recentFrom)
  return coldFree
}

function onboardingAction(data: WhqData): string {
  return `Onboarding (${formatPct(monthlyMemberTenure(data).withinThree, 0)} of monthly members leave within 3 months)`
}

function upgradeAction(): string {
  return `Upgrade to annual (${formatMoney(ANNUAL_LIST_PRICE)} vs ${formatMoney(MONTHLY_LIST_PRICE * 12)} a year)`
}

function actionFor(segment: RetargetSegmentSpec, data: WhqData): string {
  if (segment.action === "onboarding") return onboardingAction(data)
  if (segment.action === "upgrade") return upgradeAction()
  return segment.action
}

export function datasetEndDate(data: WhqData): string {
  const orders = data.sourceOrders?.length ? data.sourceOrders : data.orders
  let end = ""
  const consider = (iso: string | null) => {
    if (iso && iso > end) end = iso
  }
  data.customers.forEach((customer) => {
    consider(customer.mfCreated)
    consider(customer.mpLastTxn)
  })
  orders.forEach((order) => consider(order.orderDate))
  return end
}

export function retargetList(data: WhqData): RetargetList {
  const endDate = datasetEndDate(data)
  const ctx = { end: endDate, renewalLimit: endDate ? addDays(endDate, RETARGET.renewalDays) : "", recentFrom: endDate ? addDays(endDate, -RETARGET.newDays) : "" }
  const nurture = onboardingAction(data)
  const upgrade = upgradeAction()
  const rows = data.customers.flatMap((customer) => {
    if (excludedFromRetarget(customer, ctx.recentFrom)) return []
    const segmentIndex = RETARGET_SEGMENTS.findIndex((segment) => segment.test(customer, ctx))
    const segment = segmentIndex >= 0 ? RETARGET_SEGMENTS[segmentIndex] : undefined
    if (!segment) return []
    const groupIndex = RETARGET_GROUPS.findIndex((group) => group.id === segment.groupId)
    const group = RETARGET_GROUPS[groupIndex]
    const tags = RETARGET_TAGS.filter((tag) => tag.test(customer, endDate))
    const payments = membershipPayments(customer)
    return [{
      customerId: customer.customerId,
      groupId: segment.groupId,
      group: group?.label ?? segment.groupId,
      groupOrder: groupIndex + 1,
      segmentId: segment.id,
      segmentCode: segment.code,
      segment: segment.label,
      segmentOrder: segmentIndex + 1,
      action: segment.action === "onboarding" ? nurture : segment.action === "upgrade" ? upgrade : segment.action,
      tags: tags.map((tag) => tag.label),
      tagIds: tags.map((tag) => tag.id),
      currentMembership: customer.currentMembership,
      monthsPaid: payments.count,
      paymentsLabel: payments.label,
      totalSpent: amount(customer.totalRevenue),
      retreats: amount(customer.retreatBookings),
      lastShopOrder: customer.lastWooOrder,
      daysSinceShopOrder: daysSince(endDate, customer.lastWooOrder),
      expiry: customer.mfExpiry,
      autoRenew: customer.mfAutoRenew,
      showRenewal: customer.mfPlan === "Annual" || customer.currentMembership.startsWith("Annual"),
      postcodeArea: customer.postcodeArea,
      signupGoal: customer.signupGoal,
    }]
  })
  const groups = RETARGET_GROUPS.map((group) => {
    const segments = RETARGET_SEGMENTS.filter((segment) => segment.groupId === group.id).map((segment) => {
      const people = rows.filter((row) => row.segmentId === segment.id)
      return { id: segment.id, code: segment.code, label: segment.label, customers: people.length, spend: people.reduce((sum, row) => sum + row.totalSpent, 0) }
    })
    const people = rows.filter((row) => row.groupId === group.id)
    return { id: group.id, label: group.label, detail: group.detail, customers: people.length, spend: people.reduce((sum, row) => sum + row.totalSpent, 0), segments }
  })
  return { endDate, rows, groups, tags: RETARGET_TAGS.map((tag) => ({ id: tag.id, label: tag.label })), onboardingAction: nurture, upgradeAction: upgrade }
}

export type RetargetDefinition = { group: string; code: string; label: string; action: string; rule: string }
export type RetargetGuide = { exclusions: string[]; segments: RetargetDefinition[]; tags: { label: string; rule: string }[] }

export function retargetDefinitions(data: WhqData): RetargetGuide {
  const endDate = datasetEndDate(data)
  const renewal = endDate ? formatUkDate(addDays(endDate, RETARGET.renewalDays)) : "the data end plus the renewal window"
  const recent = endDate ? formatUkDate(addDays(endDate, -RETARGET.newDays)) : "the data end minus the new-customer window"
  const loginBefore = formatUkDate(RETARGET.loginQuietBefore)
  const rules = new Map<RetargetSegmentId, string>([
    ["a1", `Memberful plan is Annual, the plan is active, auto-renew is off, and expiry is on or before ${renewal} (${formatCount(RETARGET.renewalDays)} days after the data end). An empty expiry does not match.`],
    ["a2", `Memberful plan is Annual, the plan is active, auto-renew is off, and expiry is after ${renewal}. An empty expiry does not match.`],
    ["a3", `Current membership is Monthly - active, the customer was not migrated, and they were created on or after ${recent} (${formatCount(RETARGET.newDays)} days before the data end). An empty created date does not match.`],
    ["a4", `Paid now, no Memberpress login on or after ${loginBefore} (or no login on record), and no shop order or the last one is more than ${formatCount(RETARGET.quietDays)} days before the data end.`],
    ["b1", `Current membership is Monthly - lapsed or Annual - lapsed, and membership spend is above £0. Membership spend is Memberpress total spent plus Memberful total spend. ${giftedComplimentaryNote(data.customers.filter((customer) => (customer.currentMembership === "Monthly - lapsed" || customer.currentMembership === "Annual - lapsed") && recordedMembershipSpend(customer) <= 0).length)}`],
    ["b2", "Current membership is Free and they have paid for membership before."],
    ["b3", "Current membership is Memberpress only (not migrated) and Memberpress total spent is above £0."],
    ["c1", `Current membership is Monthly - active and months paid are at least ${formatCount(RETARGET.loyalMonths)}. Months paid are Memberpress total spent plus Memberful total spend, divided by ${formatMoney(MONTHLY_LIST_PRICE)}, rounded.`],
    ["d1", `Not paid now, never paid for membership, and at least ${formatCount(RETARGET.repeatBookings)} retreat bookings.`],
    ["d2", `Current membership is Free, never paid for membership, and at least ${formatCount(RETARGET.engagedBookings)} retreat booking or at least ${formatCount(RETARGET.engagedLogins)} Memberpress logins.`],
    ["d3", `Current membership is Free, never paid for membership, not migrated, and created on or after ${recent}. An empty created date does not match.`],
  ])
  return {
    exclusions: [
      `Memberful plan is ${RETARGET.bursaryPlan} and they have never paid for membership. Someone who paid before and whose current plan is ${RETARGET.bursaryPlan} stays in win back.`,
      `Current membership is Free, they have never paid for membership, retreat bookings are under ${formatCount(RETARGET.engagedBookings)}, Memberpress logins are under ${formatCount(RETARGET.engagedLogins)}, and they did not sign up in the last ${formatCount(RETARGET.newDays)} days.`,
    ],
    segments: RETARGET_SEGMENTS.map((segment) => ({
      group: RETARGET_GROUPS.find((group) => group.id === segment.groupId)?.label ?? segment.groupId,
      code: segment.code,
      label: segment.label,
      action: actionFor(segment, data),
      rule: rules.get(segment.id) ?? "",
    })),
    tags: [
      { label: RETARGET_TAGS[0].label, rule: "Paid now, and not a retreat customer. Suggest a retreat." },
      { label: RETARGET_TAGS[1].label, rule: `At least ${formatCount(RETARGET.repeatBookings)} retreat bookings, and the last shop order is more than ${formatCount(RETARGET.quietDays)} days before the data end. An empty shop date does not match. Suggest a rebooking.` },
      { label: RETARGET_TAGS[2].label, rule: `Total spent is at least ${formatMoney(RETARGET.highValueMin)}.` },
      { label: RETARGET_TAGS[3].label, rule: "Memberful plan is Monthly or Annual and membership spend is £0. Membership spend is Memberpress total spent plus Memberful total spend. Shop spend does not count. Likely a gifted or complimentary plan." },
    ],
  }
}

export const ANNUAL_ONE_PAYMENT_BELOW = 150
const MONTHLY_COVER_DAYS = 31
const ANNUAL_COVER_DAYS = 365

export const GROWTH_YEAR_1 = { start: "2024-11-01", end: "2025-10-31", label: "Nov 2024 – Oct 2025" }
export const GROWTH_YEAR_2 = { start: "2025-11-01", end: "2026-10-31", label: "Nov 2025 – Oct 2026" }

export type PayingPoint = {
  month: string
  label: string
  gap: boolean
  estimate: number | null
  exact: number | null
  estimateMonthly: number | null
  estimateAnnual: number | null
  exactMonthly: number | null
  exactAnnual: number | null
}
export type FlowMonth = { month: string; label: string; newPaying: number; lapsed: number; net: number; partMonth: boolean }
export type GrowthComparison = {
  shop1: number
  shop2: number
  monthly1: number
  annual1: number
  monthly2: number
  annual2: number
  members1: number
  members2: number
  value1: number
  value2: number
  received1: ReceivedBand
  received2: ReceivedBand
  receivedExactShare: number | null
  receivedSplit: MembershipMethodSplit
  newPaying: number
  lapsed: number
  newPayingYear2: number
  lapsedYear2: number
  newLeftOut: number
  lapsedLeftOut: number
  excludedUnpaid: number
  payingMonths: PayingPoint[]
  flowMonths: FlowMonth[]
}

function monthsFrom(start: string, end: string): string[] {
  const months: string[] = []
  let year = Number(start.slice(0, 4))
  let month = Number(start.slice(5, 7))
  const last = end.slice(0, 7)
  let cursor = `${year}-${String(month).padStart(2, "0")}`
  while (cursor <= last) {
    months.push(cursor)
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
    cursor = `${year}-${String(month).padStart(2, "0")}`
  }
  return months
}

function endOfMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const next = monthNumber === 12 ? `${year + 1}-01-01` : `${year}-${String(monthNumber + 1).padStart(2, "0")}-01`
  return addDays(next, -1)
}

function shortMonthLabel(month: string): string {
  const label = monthLabel(month)
  const [name, year] = label.split(" ")
  return year ? `${name} ${year.slice(2)}` : label
}

function listPriceValue(monthly: number, annual: number): number {
  return monthly * MONTHLY_LIST_PRICE * 12 + annual * ANNUAL_LIST_PRICE
}

function memberpressPlan(customer: Customer, asOf: string): "Monthly" | "Annual" | null {
  if (amount(customer.mpTotalSpent) <= 0 || !customer.mpFirstTxn || !customer.mpLastTxn) return null
  const annual = customer.mpEverAnnual === true && customer.mpEverMonthly !== true
  const covered = customer.mpFirstTxn <= asOf && addDays(customer.mpLastTxn, annual ? ANNUAL_COVER_DAYS : MONTHLY_COVER_DAYS) >= asOf
  if (!covered) return null
  return annual ? "Annual" : "Monthly"
}

function recordedMembershipSpend(customer: Customer): number {
  return amount(customer.mpTotalSpent) + amount(customer.mfTotalSpend)
}

function memberfulPlan(customer: Customer, asOf: string): "Monthly" | "Annual" | null {
  if (customer.mfPlan !== "Monthly" && customer.mfPlan !== "Annual") return null
  if (!customer.mfCreated || customer.mfCreated > asOf) return null
  if (!customer.mfExpiry || customer.mfExpiry < asOf) return null
  if (recordedMembershipSpend(customer) <= 0) return null
  return customer.mfPlan
}

function unpaidMemberfulPlans(data: WhqData, asOf: string): number {
  return data.customers.filter((customer) => {
    if (customer.mfPlan !== "Monthly" && customer.mfPlan !== "Annual") return false
    if (!customer.mfCreated || customer.mfCreated > asOf) return false
    if (!customer.mfExpiry || customer.mfExpiry < asOf) return false
    return recordedMembershipSpend(customer) <= 0
  }).length
}

function shopRevenueBetween(data: WhqData, start: string, end: string): number {
  return lifetimeValidOrders(data)
    .filter((order) => order.orderDate != null && order.orderDate >= start && order.orderDate <= end)
    .reduce((sum, order) => sum + amount(order.netRevenue), 0)
}

function stockAt(data: WhqData, asOf: string, source: "memberpress" | "memberful"): { monthly: number; annual: number } {
  let monthly = 0
  let annual = 0
  data.customers.forEach((customer) => {
    const plan = source === "memberful" ? memberfulPlan(customer, asOf) : memberpressPlan(customer, asOf)
    if (plan === "Monthly") monthly += 1
    if (plan === "Annual") annual += 1
  })
  return { monthly, annual }
}

const STOCK_GAP_START = "2026-04-01"
const STOCK_GAP_END = "2026-04-30"
const LAST_MEMBERPRESS_DAY = "2026-03-31"

export type PayingStock = {
  requested: string
  date: string
  snapped: boolean
  estimated: boolean
  source: "memberpress" | "memberful"
  monthly: Customer[]
  annual: Customer[]
}

function daySpan(earlier: string, later: string): number {
  return Math.round((Date.UTC(Number(later.slice(0, 4)), Number(later.slice(5, 7)) - 1, Number(later.slice(8, 10))) - Date.UTC(Number(earlier.slice(0, 4)), Number(earlier.slice(5, 7)) - 1, Number(earlier.slice(8, 10)))) / 86400000)
}

export function payingStockOn(data: WhqData, requested: string): PayingStock {
  let date = requested
  let snapped = false
  let estimated = requested < MEMBERFUL_SIGNUP_START
  let source: "memberpress" | "memberful" = estimated ? "memberpress" : "memberful"
  if (requested > MEMBERSHIP_AS_OF) {
    date = MEMBERSHIP_AS_OF
    snapped = true
    estimated = false
    source = "memberful"
  } else if (requested >= STOCK_GAP_START && requested <= STOCK_GAP_END) {
    const toMarch = daySpan(LAST_MEMBERPRESS_DAY, requested)
    const toMay = daySpan(requested, MEMBERFUL_SIGNUP_START)
    if (toMarch <= toMay) {
      date = LAST_MEMBERPRESS_DAY
      estimated = true
      source = "memberpress"
    } else {
      date = MEMBERFUL_SIGNUP_START
      estimated = false
      source = "memberful"
    }
    snapped = true
  }
  const monthly: Customer[] = []
  const annual: Customer[] = []
  data.customers.forEach((customer) => {
    const plan = source === "memberful" ? memberfulPlan(customer, date) : memberpressPlan(customer, date)
    if (plan === "Monthly") monthly.push(customer)
    if (plan === "Annual") annual.push(customer)
  })
  return { requested, date, snapped, estimated, source, monthly, annual }
}

export function lapsedInPeriod(data: WhqData, start: string, end: string): Customer[] {
  return data.customers.filter((customer) => {
    if (isPaidNow(customer)) return false
    const date = lapseDate(customer)
    return date != null && date >= start && date <= end
  })
}

function lapseDate(customer: Customer): string | null {
  const memberfulEnded = (customer.mfPlan === "Monthly" || customer.mfPlan === "Annual") && customer.mfActive === false && recordedMembershipSpend(customer) > 0
  if (memberfulEnded) return customer.mfExpiry
  if (amount(customer.mpTotalSpent) > 0 && customer.mpLastTxn) {
    const annual = customer.mpEverAnnual === true && customer.mpEverMonthly !== true
    return addDays(customer.mpLastTxn, annual ? ANNUAL_COVER_DAYS : MONTHLY_COVER_DAYS)
  }
  return null
}

function payingPoint(month: string, stock: { monthly: number; annual: number } | null, source: "estimate" | "exact" | "gap"): PayingPoint {
  const total = stock ? stock.monthly + stock.annual : null
  return {
    month,
    label: shortMonthLabel(month),
    gap: source === "gap",
    estimate: source === "estimate" ? total : null,
    exact: source === "exact" ? total : null,
    estimateMonthly: source === "estimate" && stock ? stock.monthly : null,
    estimateAnnual: source === "estimate" && stock ? stock.annual : null,
    exactMonthly: source === "exact" && stock ? stock.monthly : null,
    exactAnnual: source === "exact" && stock ? stock.annual : null,
  }
}

export type ReceivedBand = { low: number; high: number; mid: number }
export type MembershipMethodSplit = {
  exactCustomers: number
  exactMoney: number
  rangeCustomers: number
  rangeMoney: number
  spreadCustomers: number
  spreadMoney: number
}
export type CustomerMembershipReceived = {
  year1: ReceivedBand
  year2: ReceivedBand
  method: "exact" | "range" | "spread" | "none"
  payments: number
  each: number
  total: number
  firstMonth: string | null
  lastMonth: string | null
  span: number
}
export type MembershipReceived = {
  year1: ReceivedBand
  year2: ReceivedBand
  exactShare: number | null
  split: MembershipMethodSplit
}
export type RecordedPayingStock = { monthly: number; annual: number; total: number; value: number; plans: number; unpaid: number }

function emptyBand(): ReceivedBand {
  return { low: 0, high: 0, mid: 0 }
}

function bandFrom(low: number, high: number): ReceivedBand {
  return { low, high, mid: (low + high) / 2 }
}

function addBand(total: ReceivedBand, next: ReceivedBand) {
  total.low += next.low
  total.high += next.high
  total.mid += next.mid
}

function roundHalfEven(value: number): number {
  const negative = value < 0
  const absolute = Math.abs(value)
  const fraction = absolute - Math.floor(absolute)
  if (Math.abs(fraction - 0.5) < 1e-8) {
    const floor = Math.floor(absolute)
    const even = floor % 2 === 0 ? floor : floor + 1
    return negative ? -even : even
  }
  return negative ? -Math.round(absolute) : Math.round(absolute)
}

function monthIndex(iso: string): number {
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1
}

function monthKey(index: number): string {
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return `${year}-${String(month).padStart(2, "0")}`
}

const RECEIVED_YEAR_1 = { start: monthIndex(GROWTH_YEAR_1.start), end: monthIndex(GROWTH_YEAR_1.end) }
const RECEIVED_YEAR_2 = { start: monthIndex(GROWTH_YEAR_2.start), end: monthIndex(GROWTH_YEAR_2.end) }

function placedInYears(months: number[], total: number): [number, number] {
  if (!months.length) return [0, 0]
  const each = total / months.length
  let year1 = 0
  let year2 = 0
  months.forEach((month) => {
    if (month >= RECEIVED_YEAR_1.start && month <= RECEIVED_YEAR_1.end) year1 += each
    else if (month >= RECEIVED_YEAR_2.start && month <= RECEIVED_YEAR_2.end) year2 += each
  })
  return [year1, year2]
}

function exactYears(months: number[], total: number): [ReceivedBand, ReceivedBand] {
  const [year1, year2] = placedInYears(months, total)
  return [bandFrom(year1, year1), bandFrom(year2, year2)]
}

function rangeYears(gapAtEnd: number[], gapAtStart: number[], total: number): [ReceivedBand, ReceivedBand] {
  const [end1, end2] = placedInYears(gapAtEnd, total)
  const [start1, start2] = placedInYears(gapAtStart, total)
  return [bandFrom(Math.min(end1, start1), Math.max(end1, start1)), bandFrom(Math.min(end2, start2), Math.max(end2, start2))]
}

type PlacedMembership = CustomerMembershipReceived & { exactInWindow: number }

function blankPlaced(): PlacedMembership {
  return { year1: emptyBand(), year2: emptyBand(), method: "none", payments: 0, each: 0, total: 0, firstMonth: null, lastMonth: null, span: 0, exactInWindow: 0 }
}

type PaymentSchedule = { months: number[]; alternate: number[] | null; total: number; method: "exact" | "range" | "spread"; payments: number; first: number; last: number }

function moneyInMonths(months: number[], total: number, start: number, end: number): number {
  if (!months.length || !total) return 0
  const each = total / months.length
  let sum = 0
  months.forEach((month) => {
    if (month >= start && month <= end) sum += each
  })
  return sum
}

function bandInWindow(schedule: PaymentSchedule, start: number, end: number): ReceivedBand {
  const primary = moneyInMonths(schedule.months, schedule.total, start, end)
  if (!schedule.alternate) return bandFrom(primary, primary)
  const other = moneyInMonths(schedule.alternate, schedule.total, start, end)
  return bandFrom(Math.min(primary, other), Math.max(primary, other))
}

function memberpressSchedule(customer: Customer): PaymentSchedule | null {
  const total = amount(customer.mpTotalSpent)
  if (total <= 0 || !customer.mpFirstTxn || !customer.mpLastTxn) return null
  const first = monthIndex(customer.mpFirstTxn)
  const last = monthIndex(customer.mpLastTxn)
  const span = last - first + 1
  if (span < 1) return null
  const annual = customer.mpEverAnnual === true
  const monthly = customer.mpEverMonthly === true
  if (annual && !monthly) {
    let payments = roundHalfEven(total / ANNUAL_LIST_PRICE)
    if (total < ANNUAL_ONE_PAYMENT_BELOW) payments = 1
    payments = Math.max(payments, 1)
    const months = Array.from({ length: payments }, (_, index) => first + 12 * index)
    if (payments > 1) months[months.length - 1] = last
    return { months, alternate: null, total, method: "exact", payments, first, last }
  }
  if (monthly && !annual) {
    const payments = Math.max(roundHalfEven(total / MONTHLY_LIST_PRICE), 1)
    if (payments >= span) {
      return { months: Array.from({ length: span }, (_, index) => first + index), alternate: null, total, method: "exact", payments: span, first, last }
    }
    const gapAtEnd = payments === 1 ? [last] : [...Array.from({ length: payments - 1 }, (_, index) => first + index), last]
    const gapAtStart = payments === 1 ? [first] : [first, ...Array.from({ length: payments - 1 }, (_, index) => last - (payments - 2) + index)]
    return { months: gapAtEnd, alternate: gapAtStart, total, method: "range", payments, first, last }
  }
  if (annual && monthly) {
    return { months: Array.from({ length: span }, (_, index) => first + index), alternate: null, total, method: "spread", payments: span, first, last }
  }
  return null
}

function memberfulSchedule(customer: Customer): PaymentSchedule | null {
  if (customer.mfPlan !== "Monthly" && customer.mfPlan !== "Annual") return null
  const total = amount(customer.mfTotalSpend)
  if (total <= 0 || !customer.mfExpiry) return null
  const price = customer.mfPlan === "Monthly" ? MONTHLY_LIST_PRICE : ANNUAL_LIST_PRICE
  const step = customer.mfPlan === "Monthly" ? 1 : 12
  const payments = Math.max(roundHalfEven(total / price), 1)
  const expiry = monthIndex(customer.mfExpiry)
  const months = Array.from({ length: payments }, (_, index) => expiry - step * (index + 1))
  const ordered = [...months].sort((left, right) => left - right)
  return { months, alternate: null, total, method: "exact", payments, first: ordered[0], last: ordered[ordered.length - 1] }
}

function memberpressPlaced(customer: Customer): (PlacedMembership & { bucket: "exact" | "range" | "spread" }) | null {
  const schedule = memberpressSchedule(customer)
  if (!schedule) return null
  const [year1, year2] = schedule.alternate ? rangeYears(schedule.months, schedule.alternate, schedule.total) : exactYears(schedule.months, schedule.total)
  const span = schedule.last - schedule.first + 1
  return {
    year1,
    year2,
    method: schedule.method,
    bucket: schedule.method,
    payments: schedule.payments,
    each: schedule.total / schedule.payments,
    total: schedule.total,
    firstMonth: monthKey(schedule.first),
    lastMonth: monthKey(schedule.last),
    span,
    exactInWindow: schedule.method === "exact" ? year1.mid + year2.mid : 0,
  }
}

function memberfulPlaced(customer: Customer): PlacedMembership | null {
  const schedule = memberfulSchedule(customer)
  if (!schedule) return null
  const [year1, year2] = exactYears(schedule.months, schedule.total)
  return {
    year1,
    year2,
    method: "exact",
    payments: schedule.payments,
    each: schedule.total / schedule.payments,
    total: schedule.total,
    firstMonth: monthKey(schedule.first),
    lastMonth: monthKey(schedule.last),
    span: schedule.last - schedule.first + 1,
    exactInWindow: year1.mid + year2.mid,
  }
}

function placedForCustomer(customer: Customer): PlacedMembership & { bucket: "exact" | "range" | "spread" | null; bucketMoney: number } {
  const memberpress = memberpressPlaced(customer)
  const memberful = memberfulPlaced(customer)
  const placed = blankPlaced()
  if (memberpress) {
    addBand(placed.year1, memberpress.year1)
    addBand(placed.year2, memberpress.year2)
    placed.exactInWindow += memberpress.exactInWindow
    placed.method = memberpress.method
    placed.payments = memberpress.payments
    placed.each = memberpress.each
    placed.total = memberpress.total
    placed.firstMonth = memberpress.firstMonth
    placed.lastMonth = memberpress.lastMonth
    placed.span = memberpress.span
  }
  if (memberful) {
    addBand(placed.year1, memberful.year1)
    addBand(placed.year2, memberful.year2)
    placed.exactInWindow += memberful.exactInWindow
    if (!memberpress) {
      placed.method = memberful.method
      placed.payments = memberful.payments
      placed.each = memberful.each
      placed.total = memberful.total
      placed.firstMonth = memberful.firstMonth
      placed.lastMonth = memberful.lastMonth
      placed.span = memberful.span
    }
  }
  return { ...placed, bucket: memberpress?.bucket ?? null, bucketMoney: memberpress?.total ?? 0 }
}

export function membershipReceived(data: WhqData): MembershipReceived {
  const year1 = emptyBand()
  const year2 = emptyBand()
  const split: MembershipMethodSplit = { exactCustomers: 0, exactMoney: 0, rangeCustomers: 0, rangeMoney: 0, spreadCustomers: 0, spreadMoney: 0 }
  let exactInWindow = 0
  data.customers.forEach((customer) => {
    const placed = placedForCustomer(customer)
    addBand(year1, placed.year1)
    addBand(year2, placed.year2)
    exactInWindow += placed.exactInWindow
    if (placed.bucket === "exact") {
      split.exactCustomers += 1
      split.exactMoney += placed.bucketMoney
    } else if (placed.bucket === "range") {
      split.rangeCustomers += 1
      split.rangeMoney += placed.bucketMoney
    } else if (placed.bucket === "spread") {
      split.spreadCustomers += 1
      split.spreadMoney += placed.bucketMoney
    }
  })
  return { year1, year2, exactShare: share(exactInWindow, year1.mid + year2.mid), split }
}

export function membershipReceivedBetween(data: WhqData, start: string, end: string): ReceivedBand {
  const from = Math.min(monthIndex(start), monthIndex(end))
  const to = Math.max(monthIndex(start), monthIndex(end))
  const total = emptyBand()
  data.customers.forEach((customer) => {
    const memberpress = memberpressSchedule(customer)
    if (memberpress) addBand(total, bandInWindow(memberpress, from, to))
    const memberful = memberfulSchedule(customer)
    if (memberful) addBand(total, bandInWindow(memberful, from, to))
  })
  return total
}

export function membershipReceivedForCustomer(id: string): CustomerMembershipReceived {
  const customer = getWhq().customers.find((row) => row.customerId === id)
  if (!customer) return blankPlaced()
  const placed = placedForCustomer(customer)
  return { year1: placed.year1, year2: placed.year2, method: placed.method, payments: placed.payments, each: placed.each, total: placed.total, firstMonth: placed.firstMonth, lastMonth: placed.lastMonth, span: placed.span }
}

function countArticle(value: number): "a" | "an" {
  const text = String(value)
  if (text === "8" || text === "11" || text === "18" || /^8\d*$/.test(text)) return "an"
  return "a"
}

export function membershipReceivedExample(row: CustomerMembershipReceived): string {
  const years = `Year 1: ${formatMoney(row.year1.low)}–${formatMoney(row.year1.high)}. Year 2: ${formatMoney(row.year2.low)}–${formatMoney(row.year2.high)}.`
  if (row.method !== "range" || !row.firstMonth || !row.lastMonth || row.payments <= 0) return years
  const skipped = row.span - row.payments
  const skippedText = skipped === 1 ? "one month was skipped" : `${formatCount(Math.max(skipped, 0))} months were skipped`
  return `${formatCount(row.payments)} payments of ${formatMoney(row.each)} (${formatMoney(row.total)}) between ${monthLabel(row.firstMonth)} and ${monthLabel(row.lastMonth)}, ${countArticle(row.span)} ${formatCount(row.span)}-month span, so ${skippedText}. ${years}`
}

export function recordedActiveCustomers(data: WhqData, plan: "Monthly" | "Annual"): Customer[] {
  const membership = plan === "Monthly" ? "Monthly - active" : "Annual - active"
  return data.customers.filter((customer) => customer.currentMembership === membership && recordedMembershipSpend(customer) > 0)
}

export function recordedPayingStock(data: WhqData): RecordedPayingStock {
  const monthly = recordedActiveCustomers(data, "Monthly").length
  const annual = recordedActiveCustomers(data, "Annual").length
  const plans = paidNowCustomers(data).length
  const total = monthly + annual
  return { monthly, annual, total, value: listPriceValue(monthly, annual), plans, unpaid: plans - total }
}

export function growthComparison(data: WhqData): GrowthComparison {
  const year1 = stockAt(data, GROWTH_YEAR_1.end, "memberpress")
  const year2 = stockAt(data, GROWTH_YEAR_2.end, "memberful")
  const payingMonths = [
    ...monthsFrom("2024-12", "2026-03").map((month) => payingPoint(month, stockAt(data, endOfMonth(month), "memberpress"), "estimate")),
    payingPoint("2026-04", null, "gap"),
    ...monthsFrom("2026-05", "2026-10").map((month) => payingPoint(month, stockAt(data, endOfMonth(month), "memberful"), "exact")),
  ]
  let newLeftOut = 0
  let lapsedLeftOut = 0
  const flowMonths = monthsFrom("2026-05", "2026-11").map((month) => {
    let newPaying = 0
    let lapsed = 0
    data.customers.forEach((customer) => {
      if (customer.mfPlan !== "Monthly" && customer.mfPlan !== "Annual") return
      const paid = recordedMembershipSpend(customer) > 0
      if (customer.mfMigrated === false && customer.mfCreated != null && customer.mfCreated.startsWith(month)) {
        if (paid) newPaying += 1
        else newLeftOut += 1
      }
      if (customer.mfActive === false && customer.mfExpiry != null && customer.mfExpiry.startsWith(month)) {
        if (paid) lapsed += 1
        else lapsedLeftOut += 1
      }
    })
    const partMonth = month === "2026-11"
    return { month, label: partMonth ? `${shortMonthLabel(month)}*` : shortMonthLabel(month), newPaying, lapsed, net: newPaying - lapsed, partMonth }
  })
  const newPaying = flowMonths.reduce((sum, month) => sum + month.newPaying, 0)
  const lapsed = flowMonths.reduce((sum, month) => sum + month.lapsed, 0)
  const year2Flow = flowMonths.filter((month) => !month.partMonth)
  const received = membershipReceived(data)
  return {
    shop1: shopRevenueBetween(data, GROWTH_YEAR_1.start, GROWTH_YEAR_1.end),
    shop2: shopRevenueBetween(data, GROWTH_YEAR_2.start, GROWTH_YEAR_2.end),
    monthly1: year1.monthly,
    annual1: year1.annual,
    monthly2: year2.monthly,
    annual2: year2.annual,
    members1: year1.monthly + year1.annual,
    members2: year2.monthly + year2.annual,
    value1: listPriceValue(year1.monthly, year1.annual),
    value2: listPriceValue(year2.monthly, year2.annual),
    received1: received.year1,
    received2: received.year2,
    receivedExactShare: received.exactShare,
    receivedSplit: received.split,
    newPaying,
    lapsed,
    newPayingYear2: year2Flow.reduce((sum, month) => sum + month.newPaying, 0),
    lapsedYear2: year2Flow.reduce((sum, month) => sum + month.lapsed, 0),
    newLeftOut,
    lapsedLeftOut,
    excludedUnpaid: unpaidMemberfulPlans(data, GROWTH_YEAR_2.end),
    payingMonths,
    flowMonths,
  }
}

export function growthVerdict(growth: GrowthComparison): string {
  const membership1 = growth.received1.mid
  const membership2 = growth.received2.mid
  const whole1 = growth.shop1 + membership1
  const whole2 = growth.shop2 + membership2
  const wholeDelta = whole2 - whole1
  const shopDelta = growth.shop2 - growth.shop1
  const membershipDelta = membership2 - membership1
  const direction = wholeDelta < 0 ? "down" : wholeDelta > 0 ? "up" : "unchanged"
  const shopVerb = shopDelta > 0 ? "grew" : shopDelta < 0 ? "fell" : "was unchanged"
  const membershipVerb = membershipDelta > 0 ? "rose" : membershipDelta < 0 ? "fell" : "was unchanged"
  const link = shopDelta !== 0 && membershipDelta !== 0 && (shopDelta > 0) !== (membershipDelta > 0) ? "but" : "and"
  const wholeChange = wholeDelta > 0 ? `+${formatMoney(wholeDelta)}` : formatMoney(wholeDelta)
  const movement = `shop revenue ${shopVerb} ${formatPct(share(Math.abs(shopDelta), growth.shop1))}, ${link} membership money received ${membershipVerb} ${formatPct(share(Math.abs(membershipDelta), membership1))}`
  if (direction === "unchanged") return `Overall the business is unchanged (${formatMoney(whole2)}): ${movement}.`
  return `Overall the business is ${direction} ${formatPct(share(Math.abs(wholeDelta), whole1))} (${wholeChange}): ${movement}.`
}
