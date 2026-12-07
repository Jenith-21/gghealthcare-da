import {
  ANNUAL_LIST_PRICE,
  AUTO_RENEW_CUTOFF,
  MONTHLY_LIST_PRICE,
  NO_ANSWER,
  NO_POSTCODE,
  REPEAT_QUIET_BEFORE,
  UNRECORDED_LOCATION,
  BURSARY_ANNUAL_CAPTION,
  annualAutoRenewOff,
  bursaryAnnualConversion,
  bursarySameDayNote,
  averageOrderValue,
  donationRevenue,
  formatCount,
  formatDecimal,
  formatMoney,
  formatPct,
  formatUkDate,
  formatWindow,
  lapsedInPeriod,
  membershipReceivedBetween,
  MEMBERSHIP_AS_OF,
  payingStockOn,
  formerPayerMembershipRevenue,
  formerPayers,
  formerPayersLeftOut,
  giftedComplimentaryNote,
  membershipRevenue,
  recordedActiveCustomers,
  recordedPayingStock,
  memberSpendComparison,
  newSignupConversion,
  newSignups,
  otherRevenue,
  otherShopRevenue,
  paidNowCustomers,
  retreatCustomerCount,
  retreatCustomerRows,
  retreatPlaces,
  retreatRevenue,
  shopOrderCount,
  shopOrderRevenue,
  totalRevenue,
  datasetEndDate,
  lifetimeValidOrders,
  validOrders,
  validRetreatOrders,
  type Customer,
  type Order,
  type WhqData,
} from "./whq-data"

export type CellKind = "text" | "money" | "count" | "pct" | "decimal"

export type BreakdownRow = {
  label: string
  detail?: string
  order?: number
  customers?: number | null
  orders?: number | null
  places?: number | null
  revenue?: number | null
  spend?: number | null
  average?: number | null
  share?: number | null
  shareRevenue?: number | null
  paid?: number | null
  conversion?: number | null
  discount?: number | null
  listPrice?: number | null
  retreatCustomers?: number | null
  retreatRevenue?: number | null
  membership?: number | null
  bookings?: number | null
}

export type BreakdownColumn = {
  key: keyof BreakdownRow
  header: string
  kind: CellKind
}

export type Breakdown = {
  title: string
  note: string
  kpis: { label: string; value: string; caption: string }[]
  chart: { label: string; value: number }[] | null
  chartKind: "money" | "count"
  chartUnit: string
  columns: BreakdownColumn[]
  rows: BreakdownRow[]
  sortKey: keyof BreakdownRow
  sortAscending: boolean
  drill?: (label: string) => Breakdown | null
  filename: string
  chartLabelWidth?: number
  pattern?: { label: string; value: string }[]
  extra?: {
    title: string
    columns: BreakdownColumn[]
    rows: BreakdownRow[]
    sortKey: keyof BreakdownRow
    sortAscending: boolean
    filename: string
  }
}

const STATUS_ORDER = ["Monthly - active", "Annual - active", "Free", "Monthly - lapsed", "Annual - lapsed", "Memberpress only (not migrated)", "Non-member (shop only)"]
const SEGMENTS = ["A", "B", "C", "D"]
const BUCKETS = ["1", "2", "3", "4", "5", "6+"]
const PRICE_ORDER = ["Full price", "Member 15% discount", "Other promo code", "Free place / gift card"]
const LEAD_ORDER = ["≤7 days", "8–14 days", "15–30 days", "31–60 days", ">60 days"]
const BANDS: { band: string; test: (value: number) => boolean }[] = [
  { band: "£0", test: (value) => value === 0 },
  { band: "£0.01–£50", test: (value) => value > 0 && value <= 50 },
  { band: "£50.01–£100", test: (value) => value > 50 && value <= 100 },
  { band: "£100.01–£300", test: (value) => value > 100 && value <= 300 },
  { band: "£300+", test: (value) => value > 300 },
]

function amount(value: number | null | undefined): number {
  return value ?? 0
}

function share(part: number, whole: number): number | null {
  if (!whole) return null
  return part / whole
}

function mean(values: number[]): number | null {
  if (!values.length) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function dayNumber(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  return Date.UTC(year, month - 1, day) / 86400000
}

function monthLabel(month: string): string {
  const match = month.match(/^(\d{4})-(\d{2})$/)
  if (!match) return month || "(No date)"
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })
}

function statusOf(customer: Customer): string {
  return customer.currentMembership || "(Blank)"
}

function segmentOf(revenue: number): string {
  if (revenue >= 300) return "A"
  if (revenue >= 100) return "B"
  if (revenue >= 0.01) return "C"
  return "D"
}

function paidNow(customer: Customer): boolean {
  return customer.currentMembership === "Monthly - active" || customer.currentMembership === "Annual - active"
}

function isNewSignup(customer: Customer): boolean {
  return customer.mfMigrated === false && customer.mfCreated != null
}

function isPaidPlan(plan: string): boolean {
  return plan === "Monthly" || plan === "Annual"
}

function orderLocation(order: Order): string {
  return order.retreatLocation || UNRECORDED_LOCATION
}

function priceOf(order: Order): string {
  if (amount(order.netRevenue) === 0) return "Free place / gift card"
  if (order.memberDiscountUsed === true) return "Member 15% discount"
  if (order.coupon) return "Other promo code"
  return "Full price"
}

function leadOf(order: Order): string | null {
  if (!order.retreatDate || !order.orderDate) return null
  const gap = dayNumber(order.retreatDate) - dayNumber(order.orderDate)
  if (gap < -1 || gap > 299) return null
  if (gap <= 7) return "≤7 days"
  if (gap <= 14) return "8–14 days"
  if (gap <= 30) return "15–30 days"
  if (gap <= 60) return "31–60 days"
  return ">60 days"
}

function bucketOf(places: number): string {
  if (places >= 6) return "6+"
  return String(places)
}

function bucketRank(label: string): number {
  if (label === "6+") return 6
  const value = Number(label)
  return Number.isNaN(value) ? 99 : value
}

function byRank(label: string, order: string[]): number {
  const index = order.indexOf(label)
  return index === -1 ? order.length + 1 : index
}

function customerNote(data: WhqData): string {
  const filtered = data.orderWindow ? " Customer figures are all-time and do not use the date filter." : ""
  const retreat = data.retreatView ? " Retreat tab filters are applied." : ""
  return `All time.${filtered}${retreat}`
}

function statusNote(data: WhqData): string {
  const filtered = data.orderWindow ? " Current membership does not use the date filter." : ""
  const retreat = data.retreatView ? " Retreat tab filters are applied." : ""
  return `Current membership, as of Nov 2026.${filtered}${retreat}`
}

function orderNote(data: WhqData): string {
  const range = data.orderWindow ? `Valid shop orders, ${formatWindow(data.orderWindow)}.` : "All valid shop orders."
  const retreat = data.retreatView ? " Retreat tab filters are applied." : ""
  return `${range}${retreat}`
}

function signupNote(data: WhqData): string {
  const range = data.signupWindow ? `New sign-ups created ${formatWindow(data.signupWindow)}.` : "New sign-ups since May 2026."
  const limits: string[] = []
  if (data.signupChannels?.length) limits.push(`channels ${data.signupChannels.join(", ")}`)
  if (data.signupPlans?.length) limits.push(`plans ${data.signupPlans.join(", ")}`)
  return limits.length ? `${range} Limited to ${limits.join(" and ")}.` : range
}

function slug(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.csv`
}

function pack(options: {
  title: string
  note: string
  kpis: Breakdown["kpis"]
  columns: BreakdownColumn[]
  rows: BreakdownRow[]
  chartKey: keyof BreakdownRow
  chartKind: "money" | "count"
  chartUnit: string
  sortKey: keyof BreakdownRow
  sortAscending: boolean
  drill?: (label: string) => Breakdown | null
}): Breakdown {
  const chartRows = options.rows.filter((row) => Number(row[options.chartKey] ?? 0) !== 0)
  return {
    title: options.title,
    note: options.note,
    kpis: options.kpis,
    chart: chartRows.length > 1 ? chartRows.map((row) => ({ label: row.label, value: Number(row[options.chartKey] ?? 0) })) : null,
    chartKind: options.chartKind,
    chartUnit: options.chartUnit,
    columns: options.columns,
    rows: options.rows,
    sortKey: options.sortKey,
    sortAscending: options.sortAscending,
    drill: options.drill,
    filename: slug(options.title),
  }
}

function kpi(label: string, value: string, caption: string) {
  return { label, value, caption }
}

function distinctCustomers(orders: Order[]): number {
  return new Set(orders.map((order) => order.customerId).filter(Boolean)).size
}

function statusRows(groups: Map<string, Customer[]>, spendOf: (customer: Customer) => number, population: number, moneyTotal: number): BreakdownRow[] {
  const labels = [...STATUS_ORDER]
  groups.forEach((_rows, status) => {
    if (!labels.includes(status)) labels.push(status)
  })
  return labels
    .filter((status) => (groups.get(status)?.length ?? 0) > 0)
    .map((status) => {
      const people = groups.get(status) ?? []
      const spend = people.reduce((sum, customer) => sum + spendOf(customer), 0)
      return {
        label: status,
        order: byRank(status, STATUS_ORDER),
        customers: people.length,
        share: share(people.length, population),
        spend,
        average: people.length ? spend / people.length : null,
        shareRevenue: share(spend, moneyTotal),
        retreatCustomers: people.filter((customer) => customer.isRetreatCustomer === true).length,
        retreatRevenue: people.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0),
        membership: people.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0),
        revenue: people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0),
        paid: people.filter(paidNow).length,
      }
    })
}

function groupStatus(people: Customer[]): Map<string, Customer[]> {
  const groups = new Map<string, Customer[]>()
  people.forEach((customer) => {
    const status = statusOf(customer)
    const rows = groups.get(status) ?? []
    rows.push(customer)
    groups.set(status, rows)
  })
  return groups
}

function segmentRows(people: Customer[], population: number, revenueOf: (customer: Customer) => number, revenueTotal: number): BreakdownRow[] {
  const groups = new Map<string, Customer[]>(SEGMENTS.map((segment) => [segment, []]))
  people.forEach((customer) => {
    const segment = segmentOf(amount(customer.totalRevenue))
    const rows = groups.get(segment) ?? []
    rows.push(customer)
    groups.set(segment, rows)
  })
  return SEGMENTS.filter((segment) => (groups.get(segment)?.length ?? 0) > 0).map((segment) => {
    const rows = groups.get(segment) ?? []
    const revenue = rows.reduce((sum, customer) => sum + revenueOf(customer), 0)
    return {
      label: segment,
      order: byRank(segment, SEGMENTS),
      customers: rows.length,
      share: share(rows.length, population),
      revenue,
      average: mean(rows.map((customer) => amount(customer.totalRevenue))),
      shareRevenue: share(revenue, revenueTotal),
      membership: rows.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0),
      retreatCustomers: rows.filter((customer) => customer.isRetreatCustomer === true).length,
      retreatRevenue: rows.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0),
      paid: rows.filter(paidNow).length,
      spend: rows.reduce((sum, customer) => sum + amount(customer.mpTotalSpent), 0),
    }
  })
}

function peopleInSegment(people: Customer[], segment: string): Customer[] {
  return people.filter((customer) => segmentOf(amount(customer.totalRevenue)) === segment)
}

function memberPopulation(data: WhqData, plan: string): Customer[] {
  if (plan === "Annual members") return data.customers.filter((customer) => customer.mpEverAnnual === true)
  return data.customers.filter((customer) => customer.mpEverMonthly === true && customer.mpEverAnnual !== true && amount(customer.mpTotalSpent) > 0)
}

function annualActive(data: WhqData): Customer[] {
  return recordedActiveCustomers(data, "Annual")
}

function monthlyActive(data: WhqData): Customer[] {
  return recordedActiveCustomers(data, "Monthly")
}

function programmeOrders(data: WhqData): Order[] {
  return validOrders(data).filter((order) => order.category.startsWith("Programme"))
}

function otherShopOrders(data: WhqData): Order[] {
  return validOrders(data).filter((order) => order.category !== "Retreat" && !order.category.startsWith("Programme"))
}

function categoryOrders(data: WhqData, category: string): Order[] {
  return validOrders(data).filter((order) => (order.category || "(No category)") === category)
}

function ordersInBand(data: WhqData, band: string): Order[] {
  const match = BANDS.find((item) => item.band === band)
  if (!match) return []
  return validOrders(data).filter((order) => match.test(amount(order.netRevenue)))
}

function retreatOrdersInMonth(data: WhqData, month: string): Order[] {
  return validRetreatOrders(data).filter((order) => (order.orderDate ? order.orderDate.slice(0, 7) : "") === month)
}

function windowRetreatCustomers(data: WhqData): { customer: Customer | null; places: number; revenue: number }[] {
  const customers = new Map(data.customers.map((customer) => [customer.customerId, customer]))
  const grouped = new Map<string, { customer: Customer | null; places: number; revenue: number }>()
  validRetreatOrders(data).forEach((order) => {
    if (!order.customerId) return
    const current = grouped.get(order.customerId) ?? { customer: customers.get(order.customerId) ?? null, places: 0, revenue: 0 }
    current.places += amount(order.quantity)
    current.revenue += amount(order.netRevenue)
    grouped.set(order.customerId, current)
  })
  return [...grouped.values()]
}

function bookingPopulation(data: WhqData, mode: "mix" | "lifetime"): { label: string; customer: Customer | null; places: number; revenue: number }[] {
  if (mode === "mix" && data.orderWindow) {
    return windowRetreatCustomers(data).map((row) => ({ ...row, label: bucketOf(row.places) }))
  }
  return retreatCustomerRows(data).map((customer) => ({
    customer,
    places: amount(customer.retreatBookings),
    revenue: amount(customer.retreatRevenue),
    label: bucketOf(amount(customer.retreatBookings)),
  }))
}

function customersInGroup(data: WhqData, group: string): Customer[] {
  const retreats = retreatCustomerRows(data)
  if (group === "Annual, active, auto-renew off") return annualAutoRenewOff(data)
  if (group === "Former payers") return formerPayers(data)
  if (group === "Retreat customers, not paid now") return retreats.filter((customer) => !paidNow(customer))
  if (group === "Paid now, no retreat booked") return paidNowCustomers(data).filter((customer) => customer.isRetreatCustomer !== true)
  if (group === "Repeat retreat bookers, last shop order before Jun 2026") {
    return data.customers.filter((customer) => amount(customer.retreatBookings) > 1 && customer.lastWooOrder != null && customer.lastWooOrder < REPEAT_QUIET_BEFORE)
  }
  if (group === "Free, never paid, no retreat") {
    return data.customers.filter((customer) => customer.currentMembership === "Free" && customer.everPaidMember === false && customer.isRetreatCustomer !== true)
  }
  return []
}

function overlapPeople(data: WhqData, row: string, column: string): Customer[] {
  const everPaid = row === "Ever paid"
  const retreat = column === "Retreat customer"
  return data.customers.filter((customer) => (customer.everPaidMember === true) === everPaid && (customer.isRetreatCustomer === true) === retreat)
}

function donors(data: WhqData): Customer[] {
  return data.customers.filter((customer) => amount(customer.donationRevenue) > 0)
}

function categoryMap(orders: Order[]): Map<string, Order[]> {
  const groups = new Map<string, Order[]>()
  orders.forEach((order) => {
    const category = order.category || "(No category)"
    const rows = groups.get(category) ?? []
    rows.push(order)
    groups.set(category, rows)
  })
  return groups
}

function categoryTable(orders: Order[], wholeRevenue: number, wholeOrders: number): BreakdownRow[] {
  return [...categoryMap(orders).entries()]
    .map(([label, rows]) => {
      const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      return {
        label,
        orders: rows.length,
        revenue,
        share: share(rows.length, wholeOrders),
        shareRevenue: share(revenue, wholeRevenue),
        places: rows.reduce((sum, order) => sum + amount(order.quantity), 0),
        customers: distinctCustomers(rows),
      }
    })
    .sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || left.label.localeCompare(right.label))
}

function monthTable(orders: Order[], wholeRevenue: number): BreakdownRow[] {
  const groups = new Map<string, Order[]>()
  orders.forEach((order) => {
    const month = order.orderMonth || (order.orderDate ? order.orderDate.slice(0, 7) : "")
    const rows = groups.get(month) ?? []
    rows.push(order)
    groups.set(month, rows)
  })
  return [...groups.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, rows], index) => {
      const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      return {
        label: month ? monthLabel(month) : "(No date)",
        order: index,
        orders: rows.length,
        revenue,
        shareRevenue: share(revenue, wholeRevenue),
        places: rows.reduce((sum, order) => sum + amount(order.quantity), 0),
      }
    })
}

function locationTable(orders: Order[], wholeRevenue: number, wholePlaces: number): BreakdownRow[] {
  const groups = new Map<string, Order[]>()
  orders.forEach((order) => {
    const location = orderLocation(order)
    const rows = groups.get(location) ?? []
    rows.push(order)
    groups.set(location, rows)
  })
  return [...groups.entries()]
    .map(([label, rows]) => {
      const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      const places = rows.reduce((sum, order) => sum + amount(order.quantity), 0)
      return {
        label,
        orders: rows.length,
        places,
        customers: distinctCustomers(rows),
        revenue,
        share: share(places, wholePlaces),
        shareRevenue: share(revenue, wholeRevenue),
      }
    })
    .sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || left.label.localeCompare(right.label))
}

function priceTable(orders: Order[]): BreakdownRow[] {
  const groups = new Map<string, Order[]>(PRICE_ORDER.map((price) => [price, []]))
  orders.forEach((order) => {
    const price = priceOf(order)
    const rows = groups.get(price) ?? []
    rows.push(order)
    groups.set(price, rows)
  })
  const places = orders.reduce((sum, order) => sum + amount(order.quantity), 0)
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  return PRICE_ORDER.filter((price) => (groups.get(price)?.length ?? 0) > 0).map((price) => {
    const rows = groups.get(price) ?? []
    const rowPlaces = rows.reduce((sum, order) => sum + amount(order.quantity), 0)
    const rowRevenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
    return {
      label: price,
      order: byRank(price, PRICE_ORDER),
      orders: rows.length,
      places: rowPlaces,
      revenue: rowRevenue,
      discount: rows.reduce((sum, order) => sum + amount(order.discount), 0),
      share: share(rowPlaces, places),
      shareRevenue: share(rowRevenue, revenue),
    }
  })
}

const moneyColumns = {
  part: { key: "label", header: "Part", kind: "text" },
  category: { key: "label", header: "Category", kind: "text" },
  status: { key: "label", header: "Status", kind: "text" },
  segment: { key: "label", header: "Segment", kind: "text" },
  location: { key: "label", header: "Location", kind: "text" },
  month: { key: "label", header: "Month", kind: "text" },
  customers: { key: "customers", header: "Customers", kind: "count" },
  detail: { key: "detail", header: "Largest product", kind: "text" },
  orders: { key: "orders", header: "Orders", kind: "count" },
  places: { key: "places", header: "Places", kind: "count" },
  revenue: { key: "revenue", header: "Revenue", kind: "money" },
  spend: { key: "spend", header: "Memberpress spend", kind: "money" },
  membership: { key: "membership", header: "Membership revenue", kind: "money" },
  retreatRevenue: { key: "retreatRevenue", header: "Retreat revenue", kind: "money" },
  retreatCustomers: { key: "retreatCustomers", header: "Retreat customers", kind: "count" },
  average: { key: "average", header: "Average", kind: "money" },
  share: { key: "share", header: "Share", kind: "pct" },
  shareRevenue: { key: "shareRevenue", header: "Share of revenue", kind: "pct" },
  paid: { key: "paid", header: "Paid now", kind: "count" },
  discount: { key: "discount", header: "Discount", kind: "money" },
  listPrice: { key: "listPrice", header: "Price per year", kind: "money" },
  bookings: { key: "bookings", header: "Bookings", kind: "decimal" },
  conversion: { key: "conversion", header: "Conversion", kind: "pct" },
} satisfies Record<string, BreakdownColumn>

function membershipMoney(data: WhqData): Breakdown {
  const people = data.customers
  const total = membershipRevenue(data)
  const withMoney = people.filter((customer) => amount(customer.membershipRevenue) !== 0)
  const rows = statusRows(groupStatus(withMoney), (customer) => amount(customer.membershipRevenue), withMoney.length, total).filter((row) => (row.membership ?? 0) !== 0)
  return pack({
    title: "Membership revenue",
    note: `${customerNote(data)} Membership revenue by current status. Statuses with no membership revenue are left out. The membership column sums to membership revenue.`,
    kpis: [
      kpi("Membership revenue", formatMoney(total), formatPct(share(total, totalRevenue(data))) + " of total revenue"),
      kpi("Customers with membership revenue", formatCount(withMoney.length), "Any status"),
      kpi("Average", formatMoney(withMoney.length ? total / withMoney.length : 0), "Among those customers"),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.membership, moneyColumns.average, { ...moneyColumns.shareRevenue, header: "Share of membership revenue" }, moneyColumns.retreatCustomers],
    rows,
    chartKey: "membership",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => {
      const subset = groupStatus(withMoney).get(label) ?? []
      if (!subset.length) return null
      return breakdownPeopleBySegment(data, subset, `Membership revenue · ${label}`, `${customerNote(data)} Customers currently ${label} with membership revenue.`)
    },
  })
}

function breakdownPeopleBySegment(data: WhqData, people: Customer[], title: string, note: string): Breakdown {
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title,
    note: `${note} Split by total-revenue segment.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "In this slice"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Average", formatMoney(people.length ? revenue / people.length : 0), "Total revenue per customer"),
      kpi("Retreat customers", formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length), "Lifetime retreat flag"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.average, moneyColumns.retreatCustomers, moneyColumns.paid],
    rows: segmentRows(people, people.length, (customer) => amount(customer.totalRevenue), revenue),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => {
      const subset = peopleInSegment(people, label)
      if (new Set(subset.map(statusOf)).size < 2) return null
      return breakdownPeopleByStatus(data, subset, `${title} · Segment ${label}`, `${note} Segment ${label} only.`)
    },
  })
}

function breakdownPeopleByStatus(data: WhqData, people: Customer[], title: string, note: string): Breakdown {
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  const rows = statusRows(groupStatus(people), (customer) => amount(customer.totalRevenue), people.length, revenue)
  return pack({
    title,
    note: `${note} Split by current membership.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "In this slice"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Paid now", formatCount(people.filter(paidNow).length), "Monthly or annual, active"),
      kpi("Retreat customers", formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length), "Lifetime retreat flag"),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.membership, moneyColumns.retreatCustomers],
    rows,
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

function retreatLocationBreakdown(data: WhqData, orders: Order[], title: string, note: string, chartKey: "revenue" | "places" = "revenue"): Breakdown {
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const places = orders.reduce((sum, order) => sum + amount(order.quantity), 0)
  return pack({
    title,
    note: `${note} A customer who booked more than one location is counted in each location.`,
    kpis: [
      kpi("Revenue", formatMoney(revenue), "These retreat orders"),
      kpi("Places", formatCount(places), "Quantity on the orders"),
      kpi("Orders", formatCount(orders.length), "Valid retreat orders"),
      kpi("Customers", formatCount(distinctCustomers(orders)), "Distinct customer ids"),
    ],
    columns: [moneyColumns.location, moneyColumns.orders, moneyColumns.places, moneyColumns.customers, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: chartKey === "places" ? "Share of places" : "Share of revenue" }],
    rows: locationTable(orders, revenue, places).map((row) => ({ ...row, shareRevenue: chartKey === "places" ? row.share : row.shareRevenue })),
    chartKey,
    chartKind: chartKey === "places" ? "count" : "money",
    chartUnit: chartKey === "places" ? "Places" : "£",
    sortKey: chartKey,
    sortAscending: false,
    drill: (label) => {
      const atLocation = orders.filter((order) => orderLocation(order) === label)
      if (!atLocation.length) return null
      return priceBreakdown(data, atLocation, `${title} · ${label}`, `${note} ${label} only.`)
    },
  })
}

function priceBreakdown(data: WhqData, orders: Order[], title: string, note: string): Breakdown {
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const places = orders.reduce((sum, order) => sum + amount(order.quantity), 0)
  return pack({
    title,
    note: `${note} Price paid uses the same rules as the price-paid table: a zero order is a free place, then member discount, then any other coupon, otherwise full price.`,
    kpis: [
      kpi("Revenue", formatMoney(revenue), "These orders"),
      kpi("Places", formatCount(places), "Quantity"),
      kpi("Orders", formatCount(orders.length), "Valid retreat orders"),
    ],
    columns: [{ ...moneyColumns.part, header: "Price paid" }, moneyColumns.orders, moneyColumns.places, moneyColumns.revenue, moneyColumns.discount, { ...moneyColumns.share, header: "Share of places" }],
    rows: priceTable(orders),
    chartKey: "places",
    chartKind: "count",
    chartUnit: "Places",
    sortKey: "label",
    sortAscending: true,
  })
}

function categoryBreakdown(data: WhqData, orders: Order[], title: string, note: string, wholeRevenue?: number): Breakdown {
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const base = wholeRevenue ?? revenue
  return pack({
    title,
    note,
    kpis: [
      kpi("Revenue", formatMoney(revenue), "These orders"),
      kpi("Orders", formatCount(orders.length), "Valid shop orders"),
      kpi("Categories", formatCount(categoryMap(orders).size), "Distinct order categories"),
    ],
    columns: [moneyColumns.category, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this revenue" }, moneyColumns.customers],
    rows: categoryTable(orders, base, orders.length),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "revenue",
    sortAscending: false,
    drill: (label) => {
      const subset = orders.filter((order) => (order.category || "(No category)") === label)
      if (!subset.length) return null
      if (label === "Retreat" || subset.every((order) => order.category === "Retreat")) {
        return retreatLocationBreakdown(data, subset, `${title} · ${label}`, orderNote(data))
      }
      return monthBreakdown(subset, `${title} · ${label}`, `${orderNote(data)} Category ${label}.`)
    },
  })
}

function monthBreakdown(orders: Order[], title: string, note: string): Breakdown {
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  return pack({
    title,
    note,
    kpis: [
      kpi("Revenue", formatMoney(revenue), "These orders"),
      kpi("Orders", formatCount(orders.length), "Valid shop orders"),
      kpi("Revenue per order", formatMoney(orders.length ? revenue / orders.length : 0), "Net revenue divided by orders"),
    ],
    columns: [moneyColumns.month, moneyColumns.orders, moneyColumns.revenue, moneyColumns.shareRevenue],
    rows: monthTable(orders, revenue),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

function donationBreakdown(data: WhqData): Breakdown {
  const people = donors(data)
  const total = people.reduce((sum, customer) => sum + amount(customer.donationRevenue), 0)
  return pack({
    title: "Donations",
    note: `${customerNote(data)} Memberful donations are a lifetime total on the customer. There is no dated donation record, so this does not follow the date filter.`,
    kpis: [
      kpi("Donations", formatMoney(total), "Lifetime total on the customer"),
      kpi("Customers", formatCount(people.length), "With a donation amount"),
      kpi("Average", formatMoney(people.length ? total / people.length : 0), "Per customer with a donation"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, { ...moneyColumns.revenue, header: "Donations" }, moneyColumns.share, moneyColumns.shareRevenue],
    rows: segmentRows(people, people.length, (customer) => amount(customer.donationRevenue), total),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

function otherStream(data: WhqData): Breakdown {
  const shop = validOrders(data).filter((order) => order.category !== "Retreat")
  const shopRevenue = shop.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const donations = data.orderWindow ? 0 : donationRevenue(data)
  const total = shopRevenue + donations
  const rows = categoryTable(shop, total, shop.length)
  if (!data.orderWindow && donations !== 0) {
    rows.push({
      label: "Memberful donations",
      orders: null,
      revenue: donations,
      share: null,
      shareRevenue: share(donations, total),
      places: null,
      customers: donors(data).length,
    })
    rows.sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || left.label.localeCompare(right.label))
  }
  return pack({
    title: "Other",
    note: data.orderWindow
      ? `${orderNote(data)} Other is shop orders that are not retreats. Membership and donations are not in this bar. The revenue column sums to the Other bar.`
      : `${customerNote(data)} Other is shop orders that are not retreats, plus Memberful donations. The revenue column sums to the Other bar.`,
    kpis: [
      kpi("Other revenue", formatMoney(total), data.orderWindow ? "Shop orders that are not retreats" : "Other shop orders plus donations"),
      kpi("Shop orders", formatCount(shop.length), "Not retreats"),
      kpi("Shop revenue", formatMoney(shopRevenue), "Net revenue on those orders"),
      ...(data.orderWindow ? [] : [kpi("Donations", formatMoney(donations), `${formatCount(donors(data).length)} customers`)]),
    ],
    columns: [moneyColumns.category, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of Other" }, moneyColumns.customers],
    rows,
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "revenue",
    sortAscending: false,
    drill: (label) => {
      if (label === "Memberful donations") return donationBreakdown(data)
      const subset = shop.filter((order) => (order.category || "(No category)") === label)
      if (!subset.length) return null
      return monthBreakdown(subset, `Other · ${label}`, `${orderNote(data)} Category ${label}.`)
    },
  })
}

function programmes(data: WhqData): Breakdown {
  const orders = programmeOrders(data)
  const categories = categoryMap(orders)
  if (categories.size > 1) return categoryBreakdown(data, orders, "Programmes", `${orderNote(data)} Orders whose category starts with Programme. The revenue column sums to the Programmes bar.`)
  return monthBreakdown(orders, "Programmes", `${orderNote(data)} Orders whose category starts with Programme, by order month.`)
}

function otherShop(data: WhqData): Breakdown {
  return categoryBreakdown(data, otherShopOrders(data), "Other shop", `${orderNote(data)} Shop orders that are not retreats and not programmes. The revenue column sums to the Other shop bar.`)
}

function gifts(data: WhqData): Breakdown {
  const orders = otherShopOrders(data)
  const shopRevenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const donations = donationRevenue(data)
  const total = shopRevenue + donations
  const rows = categoryTable(orders, total, orders.length)
  if (donations !== 0) {
    rows.push({ label: "Memberful donations", orders: null, revenue: donations, share: null, shareRevenue: share(donations, total), places: null, customers: donors(data).length })
    rows.sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || left.label.localeCompare(right.label))
  }
  return pack({
    title: "Gifts, donations and other",
    note: `${customerNote(data)} Shop orders that are not retreats and not programmes, plus Memberful donations. The revenue column sums to this bar.`,
    kpis: [
      kpi("Revenue", formatMoney(total), "This bar"),
      kpi("Shop orders", formatCount(orders.length), "Not retreats or programmes"),
      kpi("Donations", formatMoney(donations), `${formatCount(donors(data).length)} customers`),
    ],
    columns: [moneyColumns.category, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this bar" }, moneyColumns.customers],
    rows,
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "revenue",
    sortAscending: false,
    drill: (label) => {
      if (label === "Memberful donations") return donationBreakdown(data)
      const subset = orders.filter((order) => (order.category || "(No category)") === label)
      if (!subset.length) return null
      return monthBreakdown(subset, `Gifts, donations and other · ${label}`, `${orderNote(data)} Category ${label}.`)
    },
  })
}

function memberPlan(data: WhqData, plan: string): Breakdown {
  const people = memberPopulation(data, plan)
  const comparison = memberSpendComparison(data)
  const group = plan === "Annual members" ? comparison.annual : comparison.monthly
  const rows = statusRows(groupStatus(people), (customer) => amount(customer.mpTotalSpent), people.length, group.total)
  const active = people.filter((customer) => customer.currentMembership === (plan === "Annual members" ? "Annual - active" : "Monthly - active")).length
  return pack({
    title: plan,
    note: `${customerNote(data)} Memberpress spend for ${plan.toLowerCase()}. ${plan === "Annual members" ? "Annual means an annual Memberpress payment on record." : "Monthly-only means a monthly Memberpress payment and no annual one."} The spend column sums to the total behind the average on the bar.`,
    kpis: [
      kpi("Members", formatCount(group.customers), plan),
      kpi("Memberpress spend", formatMoney(group.total), "Memberpress payments"),
      kpi("Average", formatMoney(group.average ?? 0), "Spend divided by members"),
      kpi("Retreat customers", formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length), `${formatCount(active)} currently ${plan === "Annual members" ? "annual" : "monthly"} active`),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.spend, moneyColumns.average, moneyColumns.retreatCustomers, moneyColumns.retreatRevenue],
    rows,
    chartKey: "spend",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => breakdownPeopleBySegment(data, groupStatus(people).get(label) ?? [], `${plan} · ${label}`, `${customerNote(data)} ${plan} whose current membership is ${label}.`),
  })
}

const TOP_BAND_CUSTOMERS = 15
const TOP_PRODUCT_BARS = 12

function productName(order: Order): string {
  return order.product || "(No product)"
}

function productMap(orders: Order[]): Map<string, Order[]> {
  const groups = new Map<string, Order[]>()
  orders.forEach((order) => {
    const product = productName(order)
    const rows = groups.get(product) ?? []
    rows.push(order)
    groups.set(product, rows)
  })
  return groups
}

function productTable(orders: Order[], wholeRevenue: number): BreakdownRow[] {
  return [...productMap(orders).entries()]
    .map(([label, rows]) => {
      const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      return {
        label,
        orders: rows.length,
        revenue,
        share: share(rows.length, orders.length),
        shareRevenue: share(revenue, wholeRevenue),
        customers: distinctCustomers(rows),
      }
    })
    .sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || (right.orders ?? 0) - (left.orders ?? 0) || left.label.localeCompare(right.label))
}

function largestProduct(orders: Order[]): string {
  const totals = new Map<string, { revenue: number; orders: number }>()
  orders.forEach((order) => {
    const name = productName(order)
    const current = totals.get(name) ?? { revenue: 0, orders: 0 }
    current.revenue += amount(order.netRevenue)
    current.orders += 1
    totals.set(name, current)
  })
  return [...totals.entries()].sort((left, right) => right[1].revenue - left[1].revenue || right[1].orders - left[1].orders || left[0].localeCompare(right[0]))[0]?.[0] ?? ""
}

function customerRows(orders: Order[], wholeRevenue: number, limit: number): BreakdownRow[] {
  const groups = new Map<string, Order[]>()
  orders.forEach((order) => {
    const id = order.customerId || "(No customer)"
    const rows = groups.get(id) ?? []
    rows.push(order)
    groups.set(id, rows)
  })
  return [...groups.entries()]
    .map(([label, rows]) => {
      const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      return {
        label,
        detail: largestProduct(rows),
        orders: rows.length,
        revenue,
        shareRevenue: share(revenue, wholeRevenue),
      }
    })
    .sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || (right.orders ?? 0) - (left.orders ?? 0) || left.label.localeCompare(right.label))
    .slice(0, limit)
}

function productChart(rows: BreakdownRow[], key: "revenue" | "orders"): { label: string; value: number }[] | null {
  const ranked = rows.filter((row) => Number(row[key] ?? 0) !== 0)
  if (ranked.length < 2) return null
  if (ranked.length <= TOP_PRODUCT_BARS) return ranked.map((row) => ({ label: row.label, value: Number(row[key] ?? 0) }))
  const top = ranked.slice(0, TOP_PRODUCT_BARS)
  const rest = ranked.slice(TOP_PRODUCT_BARS).reduce((sum, row) => sum + Number(row[key] ?? 0), 0)
  return [...top.map((row) => ({ label: row.label, value: Number(row[key] ?? 0) })), { label: "Other products", value: rest }]
}

function orderBand(data: WhqData, band: string): Breakdown {
  const orders = ordersInBand(data, band)
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const all = validOrders(data)
  const allRevenue = shopOrderRevenue(data)
  const products = productTable(orders, revenue)
  const customers = new Set(orders.map((order) => order.customerId).filter(Boolean)).size
  const shown = Math.min(TOP_BAND_CUSTOMERS, customers)
  const byMoney = revenue > 0
  const rankedCustomers = customerRows(orders, revenue, shown)
  const view = pack({
    title: `Orders ${band}`,
    note: `${orderNote(data)} Valid shop orders whose net revenue falls in ${band}, by product. Customers are ranked by ${byMoney ? "revenue" : "order count"} in this band${customers > shown ? `, showing the top ${formatCount(shown)}` : ""}.`,
    kpis: [
      kpi("Orders", formatCount(orders.length), formatPct(share(orders.length, all.length)) + " of shop orders"),
      kpi("Revenue", formatMoney(revenue), formatPct(share(revenue, allRevenue)) + " of shop revenue"),
      kpi("Products", formatCount(products.length), "Distinct products on these orders"),
      kpi("Customers", formatCount(customers), "Distinct customers on these orders"),
    ],
    columns: [{ ...moneyColumns.part, header: "Product" }, moneyColumns.orders, moneyColumns.customers, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this band" }],
    rows: products,
    chartKey: byMoney ? "revenue" : "orders",
    chartKind: byMoney ? "money" : "count",
    chartUnit: byMoney ? "£" : "Orders",
    sortKey: byMoney ? "revenue" : "orders",
    sortAscending: false,
    drill: (label) => bandDrill(data, band, orders, label),
  })
  return {
    ...view,
    chart: productChart(products, byMoney ? "revenue" : "orders"),
    chartLabelWidth: 280,
    extra: rankedCustomers.length
      ? {
          title: customers > shown ? `Top ${formatCount(shown)} customers` : "Customers",
          columns: [{ ...moneyColumns.part, header: "Customer" }, moneyColumns.detail, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this band" }],
          rows: rankedCustomers,
          sortKey: byMoney ? "revenue" : "orders",
          sortAscending: false,
          filename: `${slug(`orders ${band} customers`)}`,
        }
      : undefined,
  }
}

function bandDrill(data: WhqData, band: string, orders: Order[], label: string): Breakdown | null {
  if (label === "Other products") {
    const bandRevenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
    const rest = productTable(orders, bandRevenue).slice(TOP_PRODUCT_BARS)
    const restRevenue = rest.reduce((sum, row) => sum + (row.revenue ?? 0), 0)
    const view = pack({
      title: `Orders ${band} · Other products`,
      note: `${orderNote(data)} Products outside the first ${formatCount(TOP_PRODUCT_BARS)} by ${bandRevenue > 0 ? "revenue" : "orders"} in ${band}.`,
      kpis: [
        kpi("Products", formatCount(rest.length), "Outside the first bars"),
        kpi("Orders", formatCount(rest.reduce((sum, row) => sum + (row.orders ?? 0), 0)), "On these products"),
        kpi("Revenue", formatMoney(restRevenue), "Net revenue"),
      ],
      columns: [{ ...moneyColumns.part, header: "Product" }, moneyColumns.orders, moneyColumns.customers, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this band" }],
      rows: rest,
      chartKey: restRevenue > 0 ? "revenue" : "orders",
      chartKind: restRevenue > 0 ? "money" : "count",
      chartUnit: restRevenue > 0 ? "£" : "Orders",
      sortKey: restRevenue > 0 ? "revenue" : "orders",
      sortAscending: false,
      drill: (product) => bandDrill(data, band, orders, product),
    })
    return rest.length > 15 ? { ...view, chart: null } : view
  }
  const productOrders = orders.filter((order) => productName(order) === label)
  if (productOrders.length) return bandCustomers(band, label, productOrders)
  const customerOrders = orders.filter((order) => (order.customerId || "(No customer)") === label)
  if (!customerOrders.length) return null
  const revenue = customerOrders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  return pack({
    title: `Orders ${band} · ${label}`,
    note: `${orderNote(data)} Products bought by ${label} on orders in ${band}.`,
    kpis: [
      kpi("Orders", formatCount(customerOrders.length), "In this band"),
      kpi("Revenue", formatMoney(revenue), "Net revenue in this band"),
      kpi("Products", formatCount(productMap(customerOrders).size), "Distinct products"),
    ],
    columns: [{ ...moneyColumns.part, header: "Product" }, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this customer" }],
    rows: productTable(customerOrders, revenue),
    chartKey: revenue > 0 ? "revenue" : "orders",
    chartKind: revenue > 0 ? "money" : "count",
    chartUnit: revenue > 0 ? "£" : "Orders",
    sortKey: revenue > 0 ? "revenue" : "orders",
    sortAscending: false,
  })
}

function bandCustomers(band: string, product: string, orders: Order[]): Breakdown {
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const rows = customerRows(orders, revenue, Number.POSITIVE_INFINITY)
  return pack({
    title: `Orders ${band} · ${product}`,
    note: `Customers with a valid shop order for ${product} in ${band}, by ${revenue > 0 ? "revenue" : "orders"}.`,
    kpis: [
      kpi("Orders", formatCount(orders.length), "This product in the band"),
      kpi("Revenue", formatMoney(revenue), "Net revenue"),
      kpi("Customers", formatCount(rows.length), "Distinct customers"),
    ],
    columns: [{ ...moneyColumns.part, header: "Customer" }, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of this product" }],
    rows,
    chartKey: revenue > 0 ? "revenue" : "orders",
    chartKind: revenue > 0 ? "money" : "count",
    chartUnit: revenue > 0 ? "£" : "Orders",
    sortKey: revenue > 0 ? "revenue" : "orders",
    sortAscending: false,
    drill: (label) => {
      const customerOrders = orders.filter((order) => (order.customerId || "(No customer)") === label)
      if (!customerOrders.length) return null
      const customerRevenue = customerOrders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      return pack({
        title: `${label} · ${product}`,
        note: `Orders by ${label} for ${product} in ${band}. The export lists one product on each order.`,
        kpis: [
          kpi("Orders", formatCount(customerOrders.length), "This product in the band"),
          kpi("Revenue", formatMoney(customerRevenue), "Net revenue"),
        ],
        columns: [moneyColumns.month, moneyColumns.orders, moneyColumns.revenue],
        rows: monthTable(customerOrders, customerRevenue),
        chartKey: "revenue",
        chartKind: "money",
        chartUnit: "£",
        sortKey: "label",
        sortAscending: true,
      })
    },
  })
}

function bookingRows(rows: { label: string; customer: Customer | null; places: number; revenue: number }[]): BreakdownRow[] {
  const labels = [...new Set([...BUCKETS, ...rows.map((row) => row.label)])].sort((left, right) => bucketRank(left) - bucketRank(right))
  const customers = rows.length
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0)
  return labels
    .filter((label) => rows.some((row) => row.label === label))
    .map((label) => {
      const bucket = rows.filter((row) => row.label === label)
      const bucketRevenue = bucket.reduce((sum, row) => sum + row.revenue, 0)
      return {
        label,
        order: label === "6+" ? 6 : Number(label),
        customers: bucket.length,
        share: share(bucket.length, customers),
        revenue: bucketRevenue,
        shareRevenue: share(bucketRevenue, revenue),
        places: bucket.reduce((sum, row) => sum + row.places, 0),
      }
    })
}

function bookingSplit(data: WhqData, mode: "mix" | "lifetime", bucket: string): Breakdown {
  const population = bookingPopulation(data, mode).filter((row) => row.label === bucket)
  const groups = [
    { label: "Has been a paying member", rows: population.filter((row) => row.customer?.everPaidMember === true) },
    { label: "Never a paying member", rows: population.filter((row) => row.customer?.everPaidMember !== true) },
  ]
  const revenue = population.reduce((sum, row) => sum + row.revenue, 0)
  const windowed = mode === "mix" && data.orderWindow != null
  return pack({
    title: `${bucket} booking${bucket === "1" ? "" : "s"}`,
    note: windowed
      ? `${orderNote(data)} Retreat customers with ${bucket} place${bucket === "1" ? "" : "s"} on retreat orders in the date range, split by whether they have ever paid for membership.`
      : `${customerNote(data)} Retreat customers with ${bucket} lifetime retreat booking${bucket === "1" ? "" : "s"}, split by whether they have ever paid for membership.`,
    kpis: [
      kpi("Customers", formatCount(population.length), "In this booking count"),
      kpi("Retreat revenue", formatMoney(revenue), windowed ? "On orders in the date range" : "Lifetime retreat revenue"),
      kpi("Places", formatCount(population.reduce((sum, row) => sum + row.places, 0)), windowed ? "Quantity in the date range" : "Lifetime bookings"),
    ],
    columns: [{ ...moneyColumns.part, header: "Membership history" }, moneyColumns.customers, { ...moneyColumns.revenue, header: "Retreat revenue" }, moneyColumns.places, moneyColumns.share],
    rows: groups.map((group, index) => ({
      label: group.label,
      order: index,
      customers: group.rows.length,
      revenue: group.rows.reduce((sum, row) => sum + row.revenue, 0),
      places: group.rows.reduce((sum, row) => sum + row.places, 0),
      share: share(group.rows.length, population.length),
    })),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

function signupSlice(data: WhqData, month: string, plan: "free" | "monthly" | "annual" | "paid" | "all"): Customer[] {
  return newSignups(data).filter((customer) => {
    const created = customer.mfCreated ? customer.mfCreated.slice(0, 7) : ""
    if (month !== "all" && created !== month) return false
    if (plan === "free") return !isPaidPlan(customer.mfPlan)
    if (plan === "monthly") return customer.mfPlan === "Monthly"
    if (plan === "annual") return customer.mfPlan === "Annual"
    if (plan === "paid") return isPaidPlan(customer.mfPlan)
    return true
  })
}

function channelRows(people: Customer[]): BreakdownRow[] {
  const groups = new Map<string, Customer[]>()
  people.forEach((customer) => {
    const channel = customer.acquisitionChannel || NO_ANSWER
    const rows = groups.get(channel) ?? []
    rows.push(customer)
    groups.set(channel, rows)
  })
  return [...groups.entries()]
    .map(([label, rows]) => {
      const paid = rows.filter((customer) => isPaidPlan(customer.mfPlan)).length
      return { label, customers: rows.length, paid, conversion: share(paid, rows.length), share: share(rows.length, people.length) }
    })
    .sort((left, right) => (right.customers ?? 0) - (left.customers ?? 0) || left.label.localeCompare(right.label))
}

function planRows(people: Customer[]): BreakdownRow[] {
  const order = ["Free", "Monthly", "Annual"]
  const groups = new Map<string, Customer[]>()
  people.forEach((customer) => {
    const plan = order.includes(customer.mfPlan) ? customer.mfPlan : customer.mfPlan || "(No plan)"
    const rows = groups.get(plan) ?? []
    rows.push(customer)
    groups.set(plan, rows)
  })
  const labels = [...order, ...[...groups.keys()].filter((plan) => !order.includes(plan))]
  return labels.filter((plan) => (groups.get(plan)?.length ?? 0) > 0).map((plan) => {
    const rows = groups.get(plan) ?? []
    return { label: plan, order: order.includes(plan) ? order.indexOf(plan) : order.length, customers: rows.length, share: share(rows.length, people.length) }
  })
}

function autoRenewGroups(people: Customer[]): { label: string; rows: Customer[] }[] {
  const off = people.filter((customer) => customer.mfAutoRenew === false)
  const soon = off.filter((customer) => customer.mfExpiry != null && customer.mfExpiry <= AUTO_RENEW_CUTOFF)
  const later = off.filter((customer) => !soon.includes(customer))
  const on = people.filter((customer) => customer.mfAutoRenew !== false)
  const onLabel = on.some((customer) => customer.mfAutoRenew == null) ? "Auto-renew on or not recorded" : "Auto-renew on"
  return [
    { label: onLabel, rows: on },
    { label: "Auto-renew off, expiry on or before 28 Feb 2027", rows: soon },
    { label: "Auto-renew off, expiry after 28 Feb 2027 or blank", rows: later },
  ].filter((group) => group.rows.length > 0)
}

function expiryMonthRows(people: Customer[]): BreakdownRow[] {
  const groups = new Map<string, Customer[]>()
  people.forEach((customer) => {
    const month = customer.mfExpiry ? customer.mfExpiry.slice(0, 7) : ""
    const rows = groups.get(month) ?? []
    rows.push(customer)
    groups.set(month, rows)
  })
  return [...groups.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, rows], index) => ({
      label: month ? monthLabel(month) : "(No expiry)",
      order: index,
      customers: rows.length,
      share: share(rows.length, people.length),
      listPrice: rows.length * ANNUAL_LIST_PRICE,
    }))
}

function segmentOfStatus(data: WhqData, status: string): Breakdown {
  const people = data.customers.filter((customer) => statusOf(customer) === status)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: status,
    note: `${statusNote(data)} Customers whose current membership is ${status}, by total-revenue segment.`,
    kpis: [
      kpi("Customers", formatCount(people.length), formatPct(share(people.length, data.customers.length)) + " of customers"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Average", formatMoney(people.length ? revenue / people.length : 0), "Total revenue per customer"),
      kpi("Retreat customers", formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length), "Lifetime retreat flag"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.membership, moneyColumns.retreatCustomers],
    rows: segmentRows(people, people.length, (customer) => amount(customer.totalRevenue), revenue),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

function datedEnd(data: WhqData): string | null {
  const window = data.orderWindow
  if (!window || (!window.start && !window.end)) return null
  if (window.start && window.end) return window.start > window.end ? window.start : window.end
  return window.end ?? window.start ?? null
}

function datedBounds(data: WhqData): { start: string; end: string } | null {
  const window = data.orderWindow
  if (!window || (!window.start && !window.end)) return null
  const start = window.start ?? "2000-01-01"
  const end = window.end ?? "2099-12-31"
  return start <= end ? { start, end } : { start: end, end: start }
}

export function breakdownForKpi(data: WhqData, label: string): Breakdown | null {
  const dated = datedEnd(data) != null
  if (label === "Total revenue") return breakdownAllRevenue(data)
  if (label === "Shop revenue") return breakdownShopRevenue(data)
  if (label === "run-rate" || label === "Membership run-rate") return dated && label === "run-rate" ? breakdownDatedRunRate(data) : breakdownRunRate(data)
  if (label === "paying" || label === "Paid now") return dated && label === "paying" ? breakdownDatedPaying(data) : breakdownPaidNow(data)
  if (label === "Retreat customers") return breakdownBookingSummary(data, "customers")
  if (label === "Average order value") return breakdownOrderBands(data)
  if (label === "received" || label === "Membership revenue") return dated && label === "received" ? breakdownReceivedWindow(data) : membershipMoney(data)
  if (label === "monthly" || label === "Active monthly") return dated && label === "monthly" ? breakdownDatedPlan(data, "Monthly") : breakdownActiveMonthly(data)
  if (label === "annual" || label === "Active annual") return dated && label === "annual" ? breakdownDatedPlan(data, "Annual") : breakdownActiveAnnual(data)
  if (label === "free" || label === "Free members") return segmentOfStatus(data, "Free")
  if (label === "signups" || label === "New sign-ups") return breakdownSignupChannels(data)
  if (label === "lapsed" || label === "Former payers") return dated && label === "lapsed" ? breakdownLapsedPeriod(data) : breakdownFormerPayers(data)
  if (label === "Retreat revenue") return retreatLocationBreakdown(data, validRetreatOrders(data), "Retreat revenue", orderNote(data), "revenue")
  if (label === "Places") return retreatLocationBreakdown(data, validRetreatOrders(data), "Places", orderNote(data), "places")
  if (label === "Repeat revenue") return breakdownBookingSummary(data, "revenue")
  return null
}

export function breakdownStream(data: WhqData, stream: string): Breakdown | null {
  if (stream === "Membership") return membershipMoney(data)
  if (stream === "Retreats") return retreatLocationBreakdown(data, validRetreatOrders(data), "Retreats", orderNote(data), "revenue")
  if (stream === "Other") return otherStream(data)
  if (stream === "Programmes") return programmes(data)
  if (stream === "Other shop") return otherShop(data)
  if (stream === "Gifts, donations and other") return gifts(data)
  return null
}

export function breakdownMemberPlan(data: WhqData, plan: string): Breakdown {
  return memberPlan(data, plan)
}

export function breakdownOrderBand(data: WhqData, band: string): Breakdown {
  return orderBand(data, band)
}

export function breakdownRetreatCalendarMonth(data: WhqData, month: string, year: number): Breakdown {
  const key = `${year}-${month}`
  return retreatLocationBreakdown(data, retreatOrdersInMonth(data, key), `Retreats · ${monthLabel(key)}`, `${orderNote(data)} Retreat orders placed in ${monthLabel(key)}.`, "places")
}

export function breakdownRetreatOrderMonth(data: WhqData, month: string): Breakdown {
  const orders = validRetreatOrders(data).filter((order) => (order.orderDate ? order.orderDate.slice(0, 7) : "") === month)
  const revenue = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const multi = validOrders(data).filter((order) => (order.orderDate ? order.orderDate.slice(0, 7) : "") === month && order.flagMissingLineItems === true).length
  const view = retreatLocationBreakdown(data, orders, `Retreat orders · ${monthLabel(month)}`, `${orderNote(data)} Retreat orders placed in ${monthLabel(month)}, by location.`, "revenue")
  return {
    ...view,
    kpis: [
      kpi("Orders", formatCount(orders.length), "Valid retreat orders"),
      kpi("Revenue", formatMoney(revenue), "Net revenue"),
      kpi("Revenue per order", formatMoney(orders.length ? revenue / orders.length : 0), "The bar on the chart"),
      kpi("Orders with more than one item", formatCount(multi), "Order total is above the first item"),
    ],
  }
}

export function breakdownShopMonth(data: WhqData, month: string, part: "retreat" | "other"): Breakdown {
  const orders = validOrders(data).filter((order) => order.orderMonth === month)
  const subset = orders.filter((order) => (part === "retreat" ? order.category === "Retreat" : order.category !== "Retreat"))
  if (part === "retreat") return retreatLocationBreakdown(data, subset, `Retreats · ${monthLabel(month)}`, `${orderNote(data)} Retreat orders in ${monthLabel(month)}.`, "revenue")
  return categoryBreakdown(data, subset, `Other shop · ${monthLabel(month)}`, `${orderNote(data)} Shop orders in ${monthLabel(month)} that are not retreats.`)
}

export function breakdownStatus(data: WhqData, status: string): Breakdown {
  return segmentOfStatus(data, status)
}

export function breakdownSignupMonth(data: WhqData, month: string, plan: "free" | "monthly" | "annual" | "paid"): Breakdown {
  const people = signupSlice(data, month, plan)
  const planLabel = plan === "free" ? "Free" : plan === "monthly" ? "Monthly" : plan === "annual" ? "Annual" : "Monthly or annual"
  const paid = people.filter((customer) => isPaidPlan(customer.mfPlan)).length
  return pack({
    title: `Sign-ups · ${monthLabel(month)} · ${planLabel}`,
    note: `${signupNote(data)} Created in ${monthLabel(month)} on ${planLabel}, by acquisition channel.`,
    kpis: [
      kpi("Sign-ups", formatCount(people.length), planLabel),
      kpi("Paid plan", formatCount(paid), "Monthly or annual"),
      kpi("Channels", formatCount(new Set(people.map((customer) => customer.acquisitionChannel || NO_ANSWER)).size), "Distinct channels"),
    ],
    columns: [{ ...moneyColumns.part, header: "Channel" }, { ...moneyColumns.customers, header: "Sign-ups" }, moneyColumns.share],
    rows: channelRows(people),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Sign-ups",
    sortKey: "customers",
    sortAscending: false,
  })
}

export function breakdownPlanValue(data: WhqData, plan: string): Breakdown {
  if (plan === "Annual") return breakdownActiveAnnual(data)
  return breakdownActiveMonthly(data)
}

export function breakdownBookingBucket(data: WhqData, bucket: string, mode: "mix" | "lifetime"): Breakdown {
  return bookingSplit(data, mode, bucket)
}

export function breakdownLocation(data: WhqData, location: string): Breakdown {
  const orders = validRetreatOrders(data).filter((order) => orderLocation(order) === location)
  return priceBreakdown(data, orders, location, `${orderNote(data)} Retreat orders at ${location}.`)
}

export function breakdownOverlap(data: WhqData, row: string, column: string): Breakdown {
  const people = overlapPeople(data, row, column)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: `${row} · ${column}`,
    note: `${customerNote(data)} These customers match both sides of the cell, split by current membership.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "This cell"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Membership revenue", formatMoney(people.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0)), "Lifetime"),
      kpi("Retreat revenue", formatMoney(people.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)), "Lifetime"),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.membership, moneyColumns.retreatRevenue],
    rows: statusRows(groupStatus(people), (customer) => amount(customer.totalRevenue), people.length, revenue),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownBookingGroup(data: WhqData, type: string): Breakdown {
  const paying = type === "Has been a paying member"
  const people = retreatCustomerRows(data).filter((customer) => (customer.everPaidMember === true) === paying)
  const bookings = people.map((customer) => amount(customer.retreatBookings))
  const average = mean(bookings)
  const groups = new Map<string, Customer[]>()
  people.forEach((customer) => {
    const label = bucketOf(amount(customer.retreatBookings))
    const rows = groups.get(label) ?? []
    rows.push(customer)
    groups.set(label, rows)
  })
  const labels = [...new Set([...BUCKETS, ...groups.keys()])]
  const revenue = people.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)
  return pack({
    title: type,
    note: `${customerNote(data)} Retreat customers who ${paying ? "have" : "have never"} paid for membership, by lifetime booking count. The average on the bar is the mean of these counts.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "Retreat customers"),
      kpi("Average bookings", formatDecimal(average), "Mean lifetime retreat bookings"),
      kpi("Bookings", formatCount(bookings.reduce((sum, value) => sum + value, 0)), "Sum of retreat bookings"),
      kpi("Retreat revenue", formatMoney(revenue), "Lifetime"),
    ],
    columns: [{ ...moneyColumns.part, header: "Bookings" }, moneyColumns.customers, moneyColumns.share, moneyColumns.retreatRevenue],
    rows: labels
      .filter((label) => (groups.get(label)?.length ?? 0) > 0)
      .map((label) => {
        const rows = groups.get(label) ?? []
        return {
          label,
          order: label === "6+" ? 6 : Number(label),
          customers: rows.length,
          share: share(rows.length, people.length),
        retreatRevenue: rows.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0),
      }
    })
      .sort((left, right) => (left.order ?? 0) - (right.order ?? 0)),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownSegment(data: WhqData, segment: string): Breakdown {
  const people = data.customers.filter((customer) => segmentOf(amount(customer.totalRevenue)) === segment)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  const allRevenue = data.customers.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: `Segment ${segment}`,
    note: `${customerNote(data)} Customers in segment ${segment}, by current membership. Segment A is £300 and above, B is £100–£299.99, C is £0.01–£99.99, D is £0.`,
    kpis: [
      kpi("Customers", formatCount(people.length), formatPct(share(people.length, data.customers.length)) + " of customers"),
      kpi("Revenue", formatMoney(revenue), formatPct(share(revenue, allRevenue)) + " of customer revenue"),
      kpi("Average", formatMoney(people.length ? revenue / people.length : 0), "Total revenue per customer"),
      kpi("Paid now", formatCount(people.filter(paidNow).length), `${formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length)} retreat customers`),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of segment revenue" }, moneyColumns.paid, moneyColumns.retreatCustomers],
    rows: statusRows(groupStatus(people), (customer) => amount(customer.totalRevenue), people.length, revenue),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownFormerStatus(data: WhqData, status: string): Breakdown {
  const people = formerPayers(data).filter((customer) => statusOf(customer) === status)
  const membership = people.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: `Former payers · ${status}`,
    note: `${customerNote(data)} Former payers whose current membership is ${status}, by total-revenue segment. A former payer has paid for membership and is not paid now.`,
    kpis: [
      kpi("Customers", formatCount(people.length), formatPct(share(people.length, formerPayers(data).length)) + " of former payers"),
      kpi("Membership revenue", formatMoney(membership), "Lifetime"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.membership, moneyColumns.revenue],
    rows: segmentRows(people, people.length, (customer) => amount(customer.membershipRevenue), membership).map((row) => ({ ...row, revenue: segmentRevenue(people, row.label) })),
    chartKey: "membership",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
  })
}

function segmentRevenue(people: Customer[], segment: string): number {
  return peopleInSegment(people, segment).reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
}

export function breakdownExpiryMonth(data: WhqData, month: string): Breakdown {
  const people = annualAutoRenewOff(data).filter((customer) => (customer.mfExpiry ? customer.mfExpiry.slice(0, 7) : "") === month)
  const fresh = people.filter(isNewSignup)
  const earlier = people.filter((customer) => !isNewSignup(customer))
  const groups = [
    { label: "New sign-up", rows: fresh },
    { label: "Migrated or earlier", rows: earlier },
  ].filter((group) => group.rows.length > 0)
  return pack({
    title: `Auto-renew off · ${monthLabel(month)}`,
    note: `${statusNote(data)} Active annual members with auto-renew off and expiry in ${monthLabel(month)}. New sign-up means a Memberful account created from May 2026 that was not migrated.`,
    kpis: [
      kpi("Members", formatCount(people.length), "Auto-renew off"),
      kpi("List-price value", formatMoney(people.length * ANNUAL_LIST_PRICE), "Count times £190"),
      kpi("On or before 28 Feb 2027", people.some((customer) => customer.mfExpiry != null && customer.mfExpiry <= AUTO_RENEW_CUTOFF) ? "Yes" : "No", "Expiry date"),
    ],
    columns: [{ ...moneyColumns.part, header: "Origin" }, { ...moneyColumns.customers, header: "Members" }, moneyColumns.share, moneyColumns.retreatCustomers, moneyColumns.membership],
    rows: groups.map((group, index) => ({
      label: group.label,
      order: index,
      customers: group.rows.length,
      share: share(group.rows.length, people.length),
      retreatCustomers: group.rows.filter((customer) => customer.isRetreatCustomer === true).length,
      membership: group.rows.reduce((sum, customer) => sum + amount(customer.membershipRevenue), 0),
    })),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Members",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownGroup(data: WhqData, group: string, segments: string[] = []): Breakdown {
  const selected = new Set(segments)
  const people = customersInGroup(data, group).filter((customer) => !selected.size || selected.has(segmentOf(amount(customer.totalRevenue))))
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  const limit = selected.size ? ` Limited to segments ${segments.join(", ")}.` : ""
  return pack({
    title: group,
    note: `${customerNote(data)} Customers in this group, by current membership.${limit}`,
    kpis: [
      kpi("Customers", formatCount(people.length), "In this group"),
      kpi("Revenue", formatMoney(revenue), "Total revenue"),
      kpi("Average", formatMoney(people.length ? revenue / people.length : 0), "Total revenue per customer"),
      kpi("Paid now", formatCount(people.filter(paidNow).length), `${formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length)} retreat customers`),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.average, moneyColumns.retreatCustomers],
    rows: statusRows(groupStatus(people), (customer) => amount(customer.totalRevenue), people.length, revenue),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownLeadBucket(data: WhqData, label: string): Breakdown {
  const orders = validRetreatOrders(data).filter((order) => leadOf(order) === label)
  return retreatLocationBreakdown(data, orders, `Lead time · ${label}`, `${orderNote(data)} Dated retreat bookings whose lead time is ${label}. Lead time is the retreat date minus the order date, kept when it is between −1 and 299 days.`, "places")
}

export function breakdownPriceType(data: WhqData, price: string): Breakdown {
  const orders = validRetreatOrders(data).filter((order) => priceOf(order) === price)
  return retreatLocationBreakdown(data, orders, price, `${orderNote(data)} Retreat orders priced as ${price}.`, "places")
}

export function breakdownCategory(data: WhqData, category: string): Breakdown {
  return monthBreakdown(categoryOrders(data, category), category, `${orderNote(data)} Valid shop orders in ${category}, by order month.`)
}

export function breakdownProduct(data: WhqData, product: string): Breakdown {
  const orders = validOrders(data).filter((order) => (order.product || "(No product)") === product)
  return monthBreakdown(orders, product, `${orderNote(data)} Valid shop orders for ${product}, by order month.`)
}

export function breakdownChannel(data: WhqData, channel: string): Breakdown {
  const people = newSignups(data).filter((customer) => (customer.acquisitionChannel || NO_ANSWER) === channel)
  return pack({
    title: channel,
    note: `${signupNote(data)} New sign-ups from ${channel}, by Memberful plan.`,
    kpis: [
      kpi("Sign-ups", formatCount(people.length), channel),
      kpi("Paid plan", formatCount(people.filter((customer) => isPaidPlan(customer.mfPlan)).length), "Monthly or annual"),
      kpi("Conversion", formatPct(share(people.filter((customer) => isPaidPlan(customer.mfPlan)).length, people.length)), "Paid plan divided by sign-ups"),
    ],
    columns: [{ ...moneyColumns.part, header: "Plan" }, { ...moneyColumns.customers, header: "Sign-ups" }, moneyColumns.share],
    rows: planRows(people),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Sign-ups",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownGoal(data: WhqData, goal: string): Breakdown {
  const people = newSignups(data).filter((customer) => (customer.signupGoal || NO_ANSWER) === goal)
  const paid = people.filter((customer) => isPaidPlan(customer.mfPlan)).length
  return pack({
    title: goal,
    note: `${signupNote(data)} New sign-ups who gave this goal, by acquisition channel.`,
    kpis: [
      kpi("Sign-ups", formatCount(people.length), "This goal"),
      kpi("Paid plan", formatCount(paid), "Monthly or annual"),
      kpi("Conversion", formatPct(share(paid, people.length)), "Paid plan divided by sign-ups"),
    ],
    columns: [{ ...moneyColumns.part, header: "Channel" }, { ...moneyColumns.customers, header: "Sign-ups" }, { ...moneyColumns.paid, header: "Paid plan" }, moneyColumns.conversion, moneyColumns.share],
    rows: channelRows(people),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Sign-ups",
    sortKey: "customers",
    sortAscending: false,
  })
}

export function breakdownPostcode(data: WhqData, area: string): Breakdown {
  const retreatIds = new Set(validRetreatOrders(data).map((order) => order.customerId))
  const source = !data.orderWindow && !data.retreatView ? retreatCustomerRows(data) : data.customers.filter((customer) => retreatIds.has(customer.customerId))
  const people = source.filter((customer) => (customer.postcodeArea || NO_POSTCODE) === area)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: area,
    note: `${customerNote(data)} Retreat customers in postcode area ${area}, by total-revenue segment.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "This postcode area"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Retreat revenue", formatMoney(people.reduce((sum, customer) => sum + amount(customer.retreatRevenue), 0)), "Lifetime"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.retreatRevenue],
    rows: segmentRows(people, people.length, (customer) => amount(customer.totalRevenue), revenue),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

export function breakdownValueType(data: WhqData, type: string): Breakdown {
  const people = data.customers.filter((customer) => {
    const paid = customer.everPaidMember === true
    const retreat = customer.isRetreatCustomer === true
    if (type === "Membership only") return paid && !retreat
    if (type === "Retreats only") return retreat && !paid
    if (type === "Both") return paid && retreat
    return false
  })
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: type,
    note: `${customerNote(data)} ${type}, by total-revenue segment.`,
    kpis: [
      kpi("Customers", formatCount(people.length), type),
      kpi("Average revenue", formatMoney(people.length ? revenue / people.length : 0), "Mean total revenue"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.average],
    rows: segmentRows(people, people.length, (customer) => amount(customer.totalRevenue), revenue),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

function breakdownAllRevenue(data: WhqData): Breakdown {
  const membership = membershipRevenue(data)
  const retreats = retreatRevenue(data)
  const shopOther = otherShopRevenue(data)
  const donations = donationRevenue(data)
  const total = totalRevenue(data)
  const rows: BreakdownRow[] = [
    { label: "Membership", order: 0, revenue: membership, shareRevenue: share(membership, total) },
    { label: "Retreats", order: 1, revenue: retreats, shareRevenue: share(retreats, total), orders: validRetreatOrders(data).length },
    { label: "Other shop", order: 2, revenue: shopOther, shareRevenue: share(shopOther, total), orders: otherShopOrders(data).length + programmeOrders(data).length },
    { label: "Donations", order: 3, revenue: donations, shareRevenue: share(donations, total), customers: donors(data).length },
  ]
  return pack({
    title: "Total revenue",
    note: `${customerNote(data)} Membership, valid shop orders and Memberful donations. The revenue column sums to total revenue.`,
    kpis: [
      kpi("Total revenue", formatMoney(total), "Membership, shop, donations"),
      kpi("Membership", formatMoney(membership), formatPct(share(membership, total)) + " of total"),
      kpi("Shop", formatMoney(retreats + shopOther), `${formatCount(shopOrderCount(data))} valid orders`),
      kpi("Donations", formatMoney(donations), `${formatCount(donors(data).length)} customers`),
    ],
    columns: [moneyColumns.part, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of total" }, moneyColumns.orders, moneyColumns.customers],
    rows,
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => {
      if (label === "Membership") return membershipMoney(data)
      if (label === "Retreats") return retreatLocationBreakdown(data, validRetreatOrders(data), "Retreats", orderNote(data), "revenue")
      if (label === "Other shop") return categoryBreakdown(data, validOrders(data).filter((order) => order.category !== "Retreat"), "Other shop", `${orderNote(data)} Shop orders that are not retreats.`)
      if (label === "Donations") return donationBreakdown(data)
      return null
    },
  })
}

function breakdownShopRevenue(data: WhqData): Breakdown {
  const orders = validOrders(data)
  const revenue = shopOrderRevenue(data)
  const aov = averageOrderValue(data)
  return pack({
    title: "Shop revenue",
    note: `${orderNote(data)} Valid shop orders by category. The revenue column sums to shop revenue. Membership is not included.`,
    kpis: [
      kpi("Shop revenue", formatMoney(revenue), formatWindow(data.orderWindow)),
      kpi("Orders", formatCount(orders.length), "Valid shop orders"),
      kpi("Average order value", formatMoney(aov ?? 0), "Revenue divided by orders"),
    ],
    columns: [moneyColumns.category, moneyColumns.orders, moneyColumns.revenue, { ...moneyColumns.shareRevenue, header: "Share of shop revenue" }],
    rows: categoryTable(orders, revenue, orders.length),
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "revenue",
    sortAscending: false,
    drill: (label) => {
      const subset = orders.filter((order) => (order.category || "(No category)") === label)
      if (!subset.length) return null
      if (subset.every((order) => order.category === "Retreat")) return retreatLocationBreakdown(data, subset, "Retreats", orderNote(data), "revenue")
      return monthBreakdown(subset, label, `${orderNote(data)} Category ${label}.`)
    },
  })
}

function breakdownRunRate(data: WhqData): Breakdown {
  const stock = recordedPayingStock(data)
  const monthlyValue = stock.monthly * MONTHLY_LIST_PRICE * 12
  const annualValue = stock.annual * ANNUAL_LIST_PRICE
  return pack({
    title: "Membership run-rate (27 Nov 2026)",
    note: `${statusNote(data)} Only plans with a recorded payment. Monthly is that count times ${formatMoney(MONTHLY_LIST_PRICE)} times 12. Annual is that count times ${formatMoney(ANNUAL_LIST_PRICE)}. ${formatCount(stock.plans)} including ${formatCount(stock.unpaid)} plans with no recorded payment.`,
    kpis: [
      kpi("Run-rate (27 Nov 2026)", formatMoney(stock.value), "Recorded payments, at list prices"),
      kpi("Monthly", formatMoney(monthlyValue), `${formatCount(stock.monthly)} paying`),
      kpi("Annual", formatMoney(annualValue), `${formatCount(stock.annual)} paying`),
    ],
    columns: [{ ...moneyColumns.part, header: "Plan" }, moneyColumns.customers, moneyColumns.listPrice, { ...moneyColumns.revenue, header: "Run-rate" }, { ...moneyColumns.shareRevenue, header: "Share of run-rate" }],
    rows: [
      { label: "Monthly, paying", order: 0, customers: stock.monthly, listPrice: MONTHLY_LIST_PRICE * 12, revenue: monthlyValue, shareRevenue: share(monthlyValue, stock.value) },
      { label: "Annual, paying", order: 1, customers: stock.annual, listPrice: ANNUAL_LIST_PRICE, revenue: annualValue, shareRevenue: share(annualValue, stock.value) },
    ],
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => breakdownPeopleBySegment(data, recordedActiveCustomers(data, label.startsWith("Monthly") ? "Monthly" : "Annual"), label, `${statusNote(data)} Paid-now customers on this plan with a recorded payment.`),
  })
}

function stockNote(data: WhqData): string {
  const end = datedEnd(data) ?? MEMBERSHIP_AS_OF
  const stock = payingStockOn(data, end)
  const estimate = stock.estimated ? " Estimated from Memberpress." : ""
  const snapped = stock.snapped ? ` Nearest valid date to ${formatUkDate(stock.requested)}.` : ""
  return `On ${formatUkDate(stock.date)}.${estimate}${snapped} A recorded membership payment is required.`
}

function breakdownDatedRunRate(data: WhqData): Breakdown {
  const stock = payingStockOn(data, datedEnd(data) ?? MEMBERSHIP_AS_OF)
  const monthlyValue = stock.monthly.length * MONTHLY_LIST_PRICE * 12
  const annualValue = stock.annual.length * ANNUAL_LIST_PRICE
  const value = monthlyValue + annualValue
  const when = formatUkDate(stock.date)
  return pack({
    title: `Membership run-rate on ${when}`,
    note: `${stockNote(data)} Monthly is the count times ${formatMoney(MONTHLY_LIST_PRICE)} times 12. Annual is the count times ${formatMoney(ANNUAL_LIST_PRICE)}.`,
    kpis: [
      kpi(`Run-rate on ${when}`, formatMoney(value), "At list prices"),
      kpi("Monthly", formatMoney(monthlyValue), `${formatCount(stock.monthly.length)} paying`),
      kpi("Annual", formatMoney(annualValue), `${formatCount(stock.annual.length)} paying`),
    ],
    columns: [{ ...moneyColumns.part, header: "Plan" }, moneyColumns.customers, moneyColumns.listPrice, { ...moneyColumns.revenue, header: "Run-rate" }, { ...moneyColumns.shareRevenue, header: "Share of run-rate" }],
    rows: [
      { label: "Monthly, paying", order: 0, customers: stock.monthly.length, listPrice: MONTHLY_LIST_PRICE * 12, revenue: monthlyValue, shareRevenue: share(monthlyValue, value) },
      { label: "Annual, paying", order: 1, customers: stock.annual.length, listPrice: ANNUAL_LIST_PRICE, revenue: annualValue, shareRevenue: share(annualValue, value) },
    ],
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => breakdownPeopleBySegment(data, label.startsWith("Monthly") ? stock.monthly : stock.annual, label, stockNote(data)),
  })
}

function breakdownDatedPaying(data: WhqData): Breakdown {
  const stock = payingStockOn(data, datedEnd(data) ?? MEMBERSHIP_AS_OF)
  const people = [...stock.monthly, ...stock.annual]
  return breakdownPeopleBySegment(data, people, `Paying members on ${formatUkDate(stock.date)}`, stockNote(data))
}

function breakdownDatedPlan(data: WhqData, plan: "Monthly" | "Annual"): Breakdown {
  const stock = payingStockOn(data, datedEnd(data) ?? MEMBERSHIP_AS_OF)
  const people = plan === "Monthly" ? stock.monthly : stock.annual
  return breakdownPeopleBySegment(data, people, `${plan} on ${formatUkDate(stock.date)}`, stockNote(data))
}

function breakdownReceivedWindow(data: WhqData): Breakdown {
  const bounds = datedBounds(data)
  const band = bounds ? membershipReceivedBetween(data, bounds.start, bounds.end) : { low: 0, high: 0, mid: 0 }
  return pack({
    title: "Membership money received",
    note: `Payments placed in the months covered by ${formatWindow(data.orderWindow ?? null)}. The tile uses the midpoint. Low and high differ where a Memberpress monthly plan has fewer payments than the months between the first and last transaction.`,
    kpis: [
      kpi("Received", formatMoney(band.mid), "Midpoint"),
      kpi("Low", formatMoney(band.low), "Lower placement"),
      kpi("High", formatMoney(band.high), "Higher placement"),
    ],
    columns: [{ ...moneyColumns.part, header: "Figure" }, { ...moneyColumns.revenue, header: "Amount" }],
    rows: [
      { label: "Low", order: 0, revenue: band.low },
      { label: "Midpoint", order: 1, revenue: band.mid },
      { label: "High", order: 2, revenue: band.high },
    ],
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "order",
    sortAscending: true,
  })
}

function breakdownLapsedPeriod(data: WhqData): Breakdown {
  const bounds = datedBounds(data)
  const people = bounds ? lapsedInPeriod(data, bounds.start, bounds.end) : []
  return breakdownPeopleBySegment(data, people, "Lapsed in this period", `Paid membership ended ${formatWindow(data.orderWindow ?? null)}, and the current membership is not Monthly - active or Annual - active.`)
}

function breakdownPaidNow(data: WhqData): Breakdown {
  const monthly = monthlyActive(data)
  const annual = annualActive(data)
  const groups = autoRenewGroups(annual)
  const rows: BreakdownRow[] = [
    { label: "Monthly, active", order: 0, customers: monthly.length, share: share(monthly.length, monthly.length + annual.length), revenue: monthly.length * MONTHLY_LIST_PRICE * 12 },
    ...groups.map((group, index) => ({
      label: `Annual, ${group.label.charAt(0).toLowerCase()}${group.label.slice(1)}`,
      order: index + 1,
      customers: group.rows.length,
      share: share(group.rows.length, monthly.length + annual.length),
      revenue: group.rows.length * ANNUAL_LIST_PRICE,
    })),
  ]
  return pack({
    title: "Paying members (27 Nov 2026)",
    note: `${statusNote(data)} Only plans with a recorded payment. Annual is split by the auto-renew flag on those customers. ${formatCount(recordedPayingStock(data).plans)} including ${formatCount(recordedPayingStock(data).unpaid)} plans with no recorded payment.`,
    kpis: [
      kpi("Paying members (27 Nov 2026)", formatCount(monthly.length + annual.length), formatPct(share(monthly.length + annual.length, data.customers.length)) + " of customers"),
      kpi("Monthly", formatCount(monthly.length), "With a recorded payment"),
      kpi("Annual", formatCount(annual.length), `${formatCount(annual.filter((customer) => customer.mfAutoRenew === false).length)} with auto-renew off`),
    ],
    columns: [{ ...moneyColumns.part, header: "Group" }, moneyColumns.customers, moneyColumns.share, { ...moneyColumns.revenue, header: "List-price value" }],
    rows,
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => {
      if (label.startsWith("Monthly")) return breakdownPeopleBySegment(data, monthly, "Monthly, active", statusNote(data))
      const group = groups.find((item) => label === `Annual, ${item.label.charAt(0).toLowerCase()}${item.label.slice(1)}`)
      if (!group) return null
      if (group.label.startsWith("Auto-renew off")) {
        return pack({
          title: label,
          note: `${statusNote(data)} These annual-active customers, by expiry month.`,
          kpis: [kpi("Members", formatCount(group.rows.length), label), kpi("List-price value", formatMoney(group.rows.length * ANNUAL_LIST_PRICE), "Count times £190")],
          columns: [moneyColumns.month, { ...moneyColumns.customers, header: "Members" }, moneyColumns.share, { ...moneyColumns.listPrice, header: "List-price value" }],
          rows: expiryMonthRows(group.rows),
          chartKey: "customers",
          chartKind: "count",
          chartUnit: "Members",
          sortKey: "label",
          sortAscending: true,
        })
      }
      return breakdownPeopleBySegment(data, group.rows, label, statusNote(data))
    },
  })
}

function breakdownBookingSummary(data: WhqData, chartKey: "customers" | "revenue"): Breakdown {
  const rows = bookingPopulation(data, "mix")
  const windowed = data.orderWindow != null
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0)
  const repeatRevenue = rows.filter((row) => row.label !== "1" && row.label !== "0").reduce((sum, row) => sum + row.revenue, 0)
  return pack({
    title: chartKey === "customers" ? "Retreat customers by bookings" : "Retreat revenue by bookings",
    note: windowed
      ? `${orderNote(data)} Each customer is counted once, by places on retreat orders in the date range. Repeat is every count above 1. Repeat revenue is ${formatMoney(repeatRevenue)} (${formatPct(share(repeatRevenue, revenue))} of this retreat revenue).`
      : `${customerNote(data)} Each retreat customer is counted once, by lifetime retreat bookings. Repeat is every count above 1. Repeat retreat revenue is ${formatMoney(repeatRevenue)} (${formatPct(share(repeatRevenue, revenue))}).`,
    kpis: [
      kpi("Customers", formatCount(rows.length), windowed ? "With a retreat order in the range" : "Retreat customers"),
      kpi("Retreat revenue", formatMoney(revenue), windowed ? "Orders in the range" : "Lifetime"),
      kpi("Repeat customers", formatCount(rows.filter((row) => row.label !== "1" && row.label !== "0").length), formatPct(share(rows.filter((row) => row.label !== "1" && row.label !== "0").length, rows.length))),
      kpi("Repeat revenue", formatPct(share(repeatRevenue, revenue)), "Share of this retreat revenue"),
    ],
    columns: [{ ...moneyColumns.part, header: "Bookings" }, moneyColumns.customers, moneyColumns.share, { ...moneyColumns.revenue, header: "Retreat revenue" }, moneyColumns.shareRevenue, moneyColumns.places],
    rows: bookingRows(rows),
    chartKey,
    chartKind: chartKey === "customers" ? "count" : "money",
    chartUnit: chartKey === "customers" ? "Customers" : "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => bookingSplit(data, "mix", label),
  })
}

function breakdownOrderBands(data: WhqData): Breakdown {
  const orders = validOrders(data)
  const revenue = shopOrderRevenue(data)
  const rows = BANDS.map((band, index) => {
    const subset = orders.filter((order) => band.test(amount(order.netRevenue)))
    const bandRevenue = subset.reduce((sum, order) => sum + amount(order.netRevenue), 0)
    return {
      label: band.band,
      order: index,
      orders: subset.length,
      share: share(subset.length, orders.length),
      revenue: bandRevenue,
      shareRevenue: share(bandRevenue, revenue),
      average: subset.length ? bandRevenue / subset.length : null,
    }
  }).filter((row) => (row.orders ?? 0) > 0)
  return pack({
    title: "Shop orders by value",
    note: `${orderNote(data)} Valid shop orders by net-revenue band. Average order value is ${formatMoney(averageOrderValue(data) ?? 0)}.`,
    kpis: [
      kpi("Average order value", formatMoney(averageOrderValue(data) ?? 0), "Shop revenue divided by orders"),
      kpi("Orders", formatCount(orders.length), "Valid shop orders"),
      kpi("Shop revenue", formatMoney(revenue), "Net revenue"),
    ],
    columns: [{ ...moneyColumns.part, header: "Band" }, moneyColumns.orders, { ...moneyColumns.share, header: "Share of orders" }, moneyColumns.revenue, moneyColumns.shareRevenue, { ...moneyColumns.average, header: "Revenue per order" }],
    rows,
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => orderBand(data, label),
  })
}

function breakdownActiveMonthly(data: WhqData): Breakdown {
  const people = monthlyActive(data)
  const revenue = people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)
  return pack({
    title: "Monthly, paying",
    note: `${statusNote(data)} Customers paid now on Monthly with a recorded payment, by total-revenue segment. List-price run-rate for this group is ${formatMoney(people.length * MONTHLY_LIST_PRICE * 12)}.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "With a recorded payment"),
      kpi("Run-rate", formatMoney(people.length * MONTHLY_LIST_PRICE * 12), "Count times £20 times 12"),
      kpi("Total revenue", formatMoney(revenue), "On these customers"),
      kpi("Retreat customers", formatCount(people.filter((customer) => customer.isRetreatCustomer === true).length), "Lifetime retreat flag"),
    ],
    columns: [moneyColumns.segment, moneyColumns.customers, moneyColumns.share, moneyColumns.revenue, moneyColumns.average, moneyColumns.retreatCustomers],
    rows: segmentRows(people, people.length, (customer) => amount(customer.totalRevenue), revenue),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

function breakdownActiveAnnual(data: WhqData): Breakdown {
  const people = annualActive(data)
  const groups = autoRenewGroups(people)
  return pack({
    title: "Annual, paying",
    note: `${statusNote(data)} Customers paid now on Annual with a recorded payment, split by auto-renew. List price is £190 each. The published auto-renew-off count uses Memberful plan, active flag and auto-renew off, which is ${formatCount(annualAutoRenewOff(data).length)} customers.`,
    kpis: [
      kpi("Customers", formatCount(people.length), "With a recorded payment"),
      kpi("Run-rate", formatMoney(people.length * ANNUAL_LIST_PRICE), "Count times £190"),
      kpi("Auto-renew off", formatCount(people.filter((customer) => customer.mfAutoRenew === false).length), "On these annual-active customers"),
      kpi("Expire by 28 Feb 2027", formatCount(people.filter((customer) => customer.mfAutoRenew === false && customer.mfExpiry != null && customer.mfExpiry <= AUTO_RENEW_CUTOFF).length), "Auto-renew off"),
    ],
    columns: [{ ...moneyColumns.part, header: "Auto-renew" }, { ...moneyColumns.customers, header: "Members" }, moneyColumns.share, { ...moneyColumns.revenue, header: "List-price value" }],
    rows: groups.map((group, index) => ({
      label: group.label,
      order: index,
      customers: group.rows.length,
      share: share(group.rows.length, people.length),
      revenue: group.rows.length * ANNUAL_LIST_PRICE,
    })),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Members",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => {
      const group = groups.find((item) => item.label === label)
      if (!group) return null
      if (label.startsWith("Auto-renew off")) {
        return pack({
          title: label,
          note: `${statusNote(data)} Annual-active customers in this auto-renew group, by expiry month.`,
          kpis: [kpi("Members", formatCount(group.rows.length), label), kpi("List-price value", formatMoney(group.rows.length * ANNUAL_LIST_PRICE), "Count times £190")],
          columns: [moneyColumns.month, { ...moneyColumns.customers, header: "Members" }, moneyColumns.share, { ...moneyColumns.revenue, header: "List-price value" }],
          rows: expiryMonthRows(group.rows),
          chartKey: "customers",
          chartKind: "count",
          chartUnit: "Members",
          sortKey: "label",
          sortAscending: true,
        })
      }
      return breakdownPeopleBySegment(data, group.rows, label, statusNote(data))
    },
  })
}

function breakdownSignupChannels(data: WhqData): Breakdown {
  const people = newSignups(data)
  const paid = people.filter((customer) => isPaidPlan(customer.mfPlan)).length
  return pack({
    title: "New sign-ups",
    note: `${signupNote(data)} By acquisition channel.`,
    kpis: [
      kpi("Sign-ups", formatCount(people.length), signupNote(data)),
      kpi("Paid plan", formatCount(paid), "Monthly or annual"),
      kpi("Conversion", formatPct(newSignupConversion(data)), "Paid plan divided by sign-ups"),
    ],
    columns: [{ ...moneyColumns.part, header: "Channel" }, { ...moneyColumns.customers, header: "Sign-ups" }, { ...moneyColumns.paid, header: "Paid plan" }, moneyColumns.conversion, moneyColumns.share],
    rows: channelRows(people),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Sign-ups",
    sortKey: "customers",
    sortAscending: false,
    drill: (label) => breakdownChannel(data, label),
  })
}

function breakdownFormerPayers(data: WhqData): Breakdown {
  const people = formerPayers(data)
  const membership = formerPayerMembershipRevenue(data)
  const rows = statusRows(groupStatus(people), (customer) => amount(customer.membershipRevenue), people.length, membership).filter((row) => (row.customers ?? 0) > 0)
  return pack({
    title: "Former payers",
    note: `${customerNote(data)} People with a recorded membership payment who are not paid now, by current membership. Membership revenue sums to ${formatMoney(membership)}. ${giftedComplimentaryNote(formerPayersLeftOut(data))}`,
    kpis: [
      kpi("Former payers", formatCount(people.length), "Paid before, not paid now"),
      kpi("Membership revenue", formatMoney(membership), "Lifetime"),
      kpi("Total revenue", formatMoney(people.reduce((sum, customer) => sum + amount(customer.totalRevenue), 0)), "On these customers"),
    ],
    columns: [moneyColumns.status, moneyColumns.customers, moneyColumns.share, moneyColumns.membership, moneyColumns.revenue, moneyColumns.retreatCustomers],
    rows: rows.map((row) => ({ ...row, membership: row.spend })),
    chartKey: "membership",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "label",
    sortAscending: true,
    drill: (label) => breakdownFormerStatus(data, label),
  })
}

export function breakdownBursaryCohort(data: WhqData): Breakdown {
  const conversion = bursaryAnnualConversion(data)
  const note = [BURSARY_ANNUAL_CAPTION, bursarySameDayNote(conversion.sameDay)].filter(Boolean).join(" ")
  return pack({
    title: "Gold Star bursary cohort",
    note,
    kpis: [
      kpi("Free bursary", formatCount(conversion.bursary), "Memberpress product 96387"),
      kpi("Annual at £0", formatCount(conversion.carriedOver), `${formatCount(conversion.carriedActive)} still active`),
      kpi("Paid £190 or more", formatCount(conversion.annual), "Recorded on the annual plan"),
      kpi("Membership spend", formatMoney(conversion.revenue), "On the people who paid £190 or more"),
    ],
    columns: [
      { key: "label", header: "Where they are now", kind: "text" },
      moneyColumns.customers,
      moneyColumns.share,
      moneyColumns.membership,
    ],
    rows: conversion.outcomes.map((row) => ({
      label: row.label,
      order: row.order,
      customers: row.customers,
      share: row.share,
      membership: row.revenue,
    })),
    chartKey: "customers",
    chartKind: "count",
    chartUnit: "Customers",
    sortKey: "label",
    sortAscending: true,
  })
}

function purchaseLabel(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name
  return `${name} (recorded total)`
}

function purchasePattern(orders: Order[], endDate: string): { label: string; value: string }[] {
  const dated = orders.filter((order) => order.orderDate).sort((left, right) => (left.orderDate ?? "").localeCompare(right.orderDate ?? ""))
  if (!dated.length) return [{ label: "Shop orders", value: "No valid shop orders. Recorded spend is membership and donations." }]
  const first = dated[0]
  const last = dated[dated.length - 1]
  const days = last.orderDate && endDate ? dayNumber(endDate) - dayNumber(last.orderDate) : null
  const shop = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const locations = new Map<string, { orders: number; revenue: number }>()
  orders.forEach((order) => {
    const name = order.retreatLocation || "No location recorded"
    const current = locations.get(name) ?? { orders: 0, revenue: 0 }
    current.orders += 1
    current.revenue += amount(order.netRevenue)
    locations.set(name, current)
  })
  const where = [...locations.entries()]
    .sort((left, right) => right[1].revenue - left[1].revenue || right[1].orders - left[1].orders || left[0].localeCompare(right[0]))
    .map(([name, row]) => `${name} · ${formatCount(row.orders)} · ${formatMoney(row.revenue)}`)
    .join("; ")
  return [
    { label: "First shop order", value: `${formatUkDate(first.orderDate)} · ${productName(first)}` },
    { label: "Last shop order", value: `${formatUkDate(last.orderDate)}${days == null ? "" : ` · ${formatCount(days)} days before ${formatUkDate(endDate)}`}` },
    { label: "Average order", value: `${formatMoney(shop / orders.length)} · ${formatCount(orders.length)} orders` },
    { label: "Where they booked", value: where },
  ]
}

export function breakdownCustomerPurchases(data: WhqData, customerId: string): Breakdown {
  const customer = data.customers.find((row) => row.customerId === customerId)
  const orders = lifetimeValidOrders(data).filter((order) => order.customerId === customerId)
  const shop = orders.reduce((sum, order) => sum + amount(order.netRevenue), 0)
  const membership = amount(customer?.membershipRevenue)
  const donations = amount(customer?.donationRevenue)
  const total = shop + membership + donations
  const status = customer?.currentMembership || "(Blank)"
  const productRows = [...productMap(orders).entries()].map(([label, rows]) => {
    const revenue = rows.reduce((sum, order) => sum + amount(order.netRevenue), 0)
    const categories = [...new Set(rows.map((order) => order.category).filter(Boolean))]
    return {
      label,
      detail: categories.join(", ") || "Shop",
      orders: rows.length,
      places: rows.reduce((sum, order) => sum + amount(order.quantity), 0),
      revenue,
      shareRevenue: share(revenue, total),
    }
  })
  const taken = new Set(productRows.map((row) => row.label))
  const rows: BreakdownRow[] = [...productRows]
  if (membership !== 0) {
    rows.push({
      label: purchaseLabel("Membership", taken),
      detail: "Lifetime total",
      revenue: membership,
      shareRevenue: share(membership, total),
    })
  }
  if (donations !== 0) {
    rows.push({
      label: purchaseLabel("Donations", taken),
      detail: "Lifetime total",
      revenue: donations,
      shareRevenue: share(donations, total),
    })
  }
  rows.sort((left, right) => (right.revenue ?? 0) - (left.revenue ?? 0) || left.label.localeCompare(right.label))
  const shopProducts = new Set(productRows.map((row) => row.label))
  return {
    ...pack({
    title: customerId,
    note: `All-time purchases for ${customerId}, ranked by revenue. Current membership status is ${status}. Shop rows are valid orders. Membership and donations are the lifetime totals on the customer, because the source has no dated payments. The date filter does not apply.`,
    kpis: [
      kpi("Total spent", formatMoney(total), "Membership, shop, and donations"),
      kpi("Shop revenue", formatMoney(shop), `${formatCount(orders.length)} valid orders`),
      kpi("Membership", formatMoney(membership), status),
      kpi("Donations", formatMoney(donations), "Memberful"),
    ],
    columns: [
      { key: "label", header: "Purchase", kind: "text" },
      { key: "detail", header: "Category", kind: "text" },
      { key: "orders", header: "Orders", kind: "count" },
      { key: "places", header: "Quantity", kind: "count" },
      { key: "revenue", header: "Revenue", kind: "money" },
      { key: "shareRevenue", header: "Share of their spend", kind: "pct" },
    ],
    rows,
    chartKey: "revenue",
    chartKind: "money",
    chartUnit: "£",
    sortKey: "revenue",
    sortAscending: false,
    drill: (label) => {
      if (!shopProducts.has(label)) return null
      const matched = orders.filter((order) => productName(order) === label)
      const revenue = matched.reduce((sum, order) => sum + amount(order.netRevenue), 0)
      const dated = [...matched].sort((left, right) => (right.orderDate ?? "").localeCompare(left.orderDate ?? ""))
      return {
        ...pack({
        title: `${customerId} · ${label}`,
        note: `Valid shop orders of ${label} for ${customerId}. The date filter does not apply.`,
        kpis: [
          kpi("Revenue", formatMoney(revenue), "This product"),
          kpi("Orders", formatCount(matched.length), "Valid shop orders"),
          kpi("Quantity", formatCount(matched.reduce((sum, order) => sum + amount(order.quantity), 0)), "Sum of quantity"),
        ],
        columns: [
          { key: "label", header: "Order date", kind: "text" },
          { key: "detail", header: "Location", kind: "text" },
          { key: "places", header: "Quantity", kind: "count" },
          { key: "revenue", header: "Revenue", kind: "money" },
        ],
        rows: dated.map((order, index) => ({
          label: order.orderDate ? formatUkDate(order.orderDate) : "(No date)",
          order: index,
          detail: order.retreatLocation || order.category || "—",
          places: amount(order.quantity),
          revenue: amount(order.netRevenue),
        })),
        chartKey: "revenue",
        chartKind: "money",
        chartUnit: "£",
        sortKey: "label",
        sortAscending: true,
      }),
        chart: null,
      }
    },
  }),
    chart: null,
    pattern: purchasePattern(orders, datasetEndDate(data)),
  }
}
