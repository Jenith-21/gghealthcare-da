import { useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import { AS_OF, loadLines } from "../../data/sales"
import {
  buildStory,
  DEFAULT_STORY_FILTERS,
  type Activity,
  type StoryCompare,
  type BigCustomer,
  type StoryCustomer,
  type StoryFilters,
  type StoryMixLine,
  type StoryProduct,
  type WinRow,
} from "../../data/story"
import { formatCompact, formatPounds, formatShare, formatSignedNumber, pctChange } from "../../lib/money"
import type { Finding, FindingTable } from "../finding"
import { Chapter, ChartTip, DataTable, GOLD, GREEN, GREY, GRID, KpiCard, NAVY, Panel, RED, axisTick, deltaFrom, signed } from "../widgets"

const CHAPTERS = [
  ["ch-1", "The average order"],
  ["ch-2", "Two buying patterns"],
  ["ch-3", "Products that make 80%"],
  ["ch-4", "Core regulars"],
  ["ch-5", "Customers who left"],
  ["ch-6", "Big orders"],
  ["ch-7", "Two businesses, three moves"],
] as const

function daysQuiet(date: string): number {
  const [year, month, day] = date.split("-").map(Number)
  if (!year || !month || !day) return 0
  return Math.max(0, Math.round((AS_OF - Date.UTC(year, month - 1, day)) / 86_400_000))
}

function whole(value: number): string {
  return `${Math.round(value * 100)}%`
}

type CrossPair = {
  anchor: string
  anchorCode: string
  offer: string
  offerCode: string
  anchorKind: string
  offerKind: string
  anchorCategory: string
  offerCategory: string
  both: number
  anchorCustomers: number
  attach: number
  sameOrder: number
  afterwards: number
  notYet: number
  usual: number
  opportunity: number
  lift: number
  anchorRevenue: number
  offerRevenue: number
  offerUnits: number
}

type CrossPerson = {
  account: string
  name: string
  anchorNet: number
  offerNet: number
  when: string
}

function medianOf(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function buildCrossSell(lines: StoryMixLine[]): { pairs: CrossPair[]; people: (anchorCode: string, offerCode: string) => { both: CrossPerson[]; missing: CrossPerson[] } } {
  const buyers = new Map<string, { name: string; products: Map<string, { net: number; units: number; invoices: Set<string>; first: number }> }>()
  const products = new Map<string, { name: string; category: string; group: "machine" | "consumable"; revenue: number; units: number; customers: string[] }>()
  for (const line of lines) {
    if (!line.code || line.net <= 0 || !line.account) continue
    const buyer = buyers.get(line.account) ?? { name: line.customer || line.account, products: new Map() }
    if (line.customer) buyer.name = line.customer
    const held = buyer.products.get(line.code) ?? { net: 0, units: 0, invoices: new Set<string>(), first: line.year * 12 + line.month }
    held.net += line.net
    held.units += line.units
    held.invoices.add(line.invoice)
    held.first = Math.min(held.first, line.year * 12 + line.month)
    buyer.products.set(line.code, held)
    buyers.set(line.account, buyer)
    const product = products.get(line.code) ?? { name: line.name || line.code, category: line.category || "Other", group: line.group, revenue: 0, units: 0, customers: [] }
    if (!product.name && line.name) product.name = line.name
    product.revenue += line.net
    product.units += line.units
    products.set(line.code, product)
  }
  for (const [account, buyer] of buyers) {
    for (const [code, held] of buyer.products) {
      if (held.net <= 0) continue
      const product = products.get(code)
      if (product) product.customers.push(account)
    }
  }
  const ranked = [...products.entries()]
    .filter(([, product]) => product.revenue > 0 && product.customers.length >= (product.group === "machine" ? 3 : 8))
    .sort((a, b) => b[1].customers.length - a[1].customers.length || b[1].revenue - a[1].revenue)
  const eligible = [...ranked.filter(([, product]) => product.group === "machine"), ...ranked.filter(([, product]) => product.group !== "machine").slice(0, 280)]
  const customerSets = new Map<string, Set<string>>(eligible.map(([code, product]) => [code, new Set(product.customers)]))
  const customerCount = buyers.size
  const pairs: CrossPair[] = []
  for (const [anchorCode, anchor] of eligible) {
    const anchorBuyers = customerSets.get(anchorCode)
    if (!anchorBuyers || anchorBuyers.size < (anchor.group === "machine" ? 3 : 10)) continue
    for (const [offerCode, offer] of eligible) {
      if (anchorCode === offerCode) continue
      if (offer.group === "machine" && anchor.group !== "machine") continue
      const offerBuyers = customerSets.get(offerCode)
      if (!offerBuyers || offerBuyers.size < (offer.group === "machine" ? 3 : 8)) continue
      const smaller = anchorBuyers.size <= offerBuyers.size ? anchorBuyers : offerBuyers
      const larger = smaller === anchorBuyers ? offerBuyers : anchorBuyers
      if (smaller.size < (anchor.group === "machine" ? 3 : 5)) continue
      const shared: string[] = []
      for (const account of smaller) if (larger.has(account)) shared.push(account)
      if (shared.length < (anchor.group === "machine" ? 3 : 5)) continue
      let sameOrder = 0
      let afterwards = 0
      const offerNets: number[] = []
      for (const account of shared) {
        const held = buyers.get(account)?.products
        const left = held?.get(anchorCode)
        const right = held?.get(offerCode)
        if (!left || !right) continue
        offerNets.push(right.net)
        if ([...left.invoices].some((invoice) => right.invoices.has(invoice))) sameOrder += 1
        if (right.first > left.first) afterwards += 1
      }
      const both = shared.length
      const usual = medianOf(offerNets)
      const notYet = anchor.customers.length - both
      const attach = both / anchor.customers.length
      const popularity = offer.customers.length / customerCount
      const lift = popularity ? attach / popularity : 0
      if (notYet < (anchor.group === "machine" ? 2 : 5) || attach < 0.2 || lift < 1.5 || usual <= 0) continue
      pairs.push({
        anchor: anchor.name,
        anchorCode,
        offer: offer.name,
        offerCode,
        anchorKind: anchor.group === "machine" ? "Machine" : "Consumable",
        offerKind: offer.group === "machine" ? "Machine" : "Consumable",
        anchorCategory: anchor.category,
        offerCategory: offer.category,
        both,
        anchorCustomers: anchor.customers.length,
        attach,
        sameOrder,
        afterwards,
        notYet,
        usual,
        opportunity: notYet * usual,
        lift,
        anchorRevenue: anchor.revenue,
        offerRevenue: offer.revenue,
        offerUnits: offer.units,
      })
    }
  }
  pairs.sort((a, b) => b.opportunity - a.opportunity || b.both - a.both)
  const machinePairs = pairs.filter((pair) => pair.anchorKind === "Machine").slice(0, 80)
  const otherPairs = pairs.filter((pair) => pair.anchorKind !== "Machine").slice(0, 160)
  const shown = [...machinePairs, ...otherPairs]
  const people = (anchorCode: string, offerCode: string) => {
    const both: CrossPerson[] = []
    const missing: CrossPerson[] = []
    for (const [account, buyer] of buyers) {
      const left = buyer.products.get(anchorCode)
      if (!left || left.net <= 0) continue
      const right = buyer.products.get(offerCode)
      if (!right || right.net <= 0) {
        missing.push({ account, name: buyer.name, anchorNet: left.net, offerNet: 0, when: "Not yet" })
        continue
      }
      const same = [...left.invoices].some((invoice) => right.invoices.has(invoice))
      const when = same ? "Same order" : right.first > left.first ? "Offer afterwards" : "Already buying it"
      both.push({ account, name: buyer.name, anchorNet: left.net, offerNet: right.net, when })
    }
    both.sort((a, b) => b.offerNet - a.offerNet || b.anchorNet - a.anchorNet)
    missing.sort((a, b) => b.anchorNet - a.anchorNet)
    return { both, missing }
  }
  return { pairs: shown, people }
}

function one(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function formatUnitPrice(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}£${Math.abs(value).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function short(value: string, length = 36): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value
}

function unitChange(units: [number, number, number]): number | null {
  if (!units[0]) return units[2] > 0 ? Number.POSITIVE_INFINITY : null
  return ((units[2] - units[0]) / units[0]) * 100
}

function Insight({ children }: { children: string }) {
  return <p className="border border-line border-l-[3px] border-l-[#8B7E57] bg-paper px-4 py-3 text-[14px] leading-relaxed text-[#243044]">{children}</p>
}

function activityText(row: StoryCustomer): string {
  if (row.activity === "Active" && row.spendChange != null && row.spendChange <= -40) {
    return `Active (spend down ${Math.abs(Math.round(row.spendChange))}%)`
  }
  return row.activity
}

function activityClass(activity: Activity): string {
  if (activity === "Active") return "text-up"
  if (activity === "Gone quiet") return "text-down"
  return "text-[#685F41]"
}

export function StoryTab() {
  const lines = useMemo(() => loadLines(), [])
  const [filters, setFilters] = useState<StoryFilters>(DEFAULT_STORY_FILTERS)
  const story = useMemo(() => buildStory(lines, filters), [lines, filters])
  const [productRank, setProductRank] = useState<"revenue" | "units" | "customers">("revenue")
  const { openFinding, pushFinding, replaceFinding } = useSales()
  const [chapter, setChapter] = useState("ch-1")
  const c1 = story.chapter1
  const c2 = story.chapter2
  const c3 = story.chapter3
  const c4 = story.chapter4
  const c5 = story.chapter5
  const c6 = story.chapter6
  const raise = (current: number, pick: (row: StoryCompare) => number, fallback: { text: string; direction: "up" | "down" | "flat" }[]) => {
    if (!story.compares.length) return fallback
    return story.compares.map((row) => {
      const pct = pctChange(current, pick(row))
      return { text: `${signed(pct)} vs ${row.label}`, direction: deltaFrom(pct) }
    })
  }
  const yearTable = (): FindingTable[] | undefined => {
    if (!story.compares.length) return undefined
    const headers = ["", story.windowLabel, ...story.compares.flatMap((row) => [row.label, "Change"])]
    const metric = (label: string, current: number, pick: (row: StoryCompare) => number, money: boolean) => [
      label,
      money ? formatPounds(current) : Math.round(current).toLocaleString("en-GB"),
      ...story.compares.flatMap((row) => {
        const value = pick(row)
        return [money ? formatPounds(value) : Math.round(value).toLocaleString("en-GB"), signed(pctChange(current, value))]
      }),
    ]
    return [{
      title: "Same range in earlier years",
      headers,
      align: ["left", ...headers.slice(1).map(() => "right" as const)],
      rows: [
        metric("Net sales", c1.net, (row) => row.net, true),
        metric("Orders", c1.orders, (row) => row.orders, false),
        metric("Customers", c1.customers, (row) => row.customers, false),
        metric("Average order", c1.aov, (row) => row.aov, true),
        metric("Middle order", c1.median, (row) => row.median, true),
      ],
    }]
  }
  const orderTotal = c2.consumables.orders + c2.machines.orders + c2.otherOrders
  const orderRevenue = c2.consumables.revenue + c2.machines.revenue + c2.otherRevenue
  const lost = c5.churnedRevenue + c5.halvedLoss
  const multiple = c6.medianOthers ? c6.medianBuyers / c6.medianOthers : 0
  const neverConsumables = c6.cohort ? 1 - c6.boughtConsumables / c6.cohort : 0
  const crossSell = useMemo(() => buildCrossSell(story.mix), [story.mix])

  const topProducts = useMemo(() => {
    const sorted = [...c3.products]
    if (productRank === "units") sorted.sort((a, b) => b.units24 - a.units24)
    else if (productRank === "customers") sorted.sort((a, b) => b.customers - a.customers)
    else sorted.sort((a, b) => b.revenue - a.revenue)
    return sorted.map((row, index) => ({ ...row, rank: index + 1 }))
  }, [c3.products, productRank])

  const bandRows = () =>
    c2.bands.map((band) => [
      band.label,
      band.orders.toLocaleString("en-GB"),
      orderTotal ? one(band.orders / orderTotal) : "—",
      formatPounds(band.revenue),
      orderRevenue ? one(band.revenue / orderRevenue) : "—",
    ])
  const typeRows = () =>
    [
      ["Consumables", c2.consumables],
      ["Machines", c2.machines],
      ["Other / service", { orders: c2.otherOrders, revenue: c2.otherRevenue, aov: c2.otherOrders ? c2.otherRevenue / c2.otherOrders : 0, median: 0, customers: 0 }],
    ].map(([name, side]) => {
      const row = side as { orders: number; revenue: number; aov: number; customers: number }
      return [String(name), row.orders.toLocaleString("en-GB"), orderTotal ? one(row.orders / orderTotal) : "—", formatPounds(row.revenue), orderRevenue ? one(row.revenue / orderRevenue) : "—", formatPounds(row.aov)]
    })
  const rankChoices = (value: "revenue" | "units", onPick: (rank: "revenue" | "units") => void) => ({
    value,
    options: [
      { id: "revenue", label: "Rank by revenue" },
      { id: "units", label: "Rank by units" },
    ],
    onPick: (id: string) => onPick(id === "units" ? "units" : "revenue"),
  })
  const bandExplorer = (pick: { category: string; band: string; type: string; rank: "revenue" | "units" | "invoices" | "aov" | "price" | "change"; dir: "desc" | "asc"; from?: string; to?: string; group?: "all" | "consumable" | "machine" }): Finding => {
    const group = pick.group ?? "all"
    const stamps = [...new Set(story.mix.map((line) => line.year * 100 + line.month))].sort((a, b) => a - b)
    const dateOptions = stamps.map((stamp) => {
      const year = Math.floor(stamp / 100)
      const month = stamp % 100
      return { id: `${year}-${String(month).padStart(2, "0")}`, label: `${MONTHS[month - 1]} ${year}` }
    })
    const firstDate = dateOptions[0]?.id ?? ""
    const lastDate = dateOptions[dateOptions.length - 1]?.id ?? ""
    let fromDate = pick.from && dateOptions.some((option) => option.id === pick.from) ? pick.from : firstDate
    let toDate = pick.to && dateOptions.some((option) => option.id === pick.to) ? pick.to : lastDate
    if (fromDate > toDate) [fromDate, toDate] = [toDate, fromDate]
    const fromStamp = Number(fromDate.replace("-", ""))
    const toStamp = Number(toDate.replace("-", ""))
    const matched = story.mix.filter((line) => {
      const stamp = line.year * 100 + line.month
      return stamp >= fromStamp && stamp <= toStamp && (group === "all" || line.group === group) && (pick.category === "all" || line.category === pick.category) && (pick.band === "all" || line.band === pick.band) && (pick.type === "all" || line.type === pick.type)
    })
    const revenue = matched.reduce((sum, line) => sum + line.net, 0)
    const units = matched.reduce((sum, line) => sum + line.units, 0)
    const orders = new Set(matched.map((line) => line.invoice)).size
    const months = MONTHS.map((label, index) => ({ label, value: matched.reduce((sum, line) => (line.month === index + 1 ? sum + line.net : sum), 0) }))
    const peak = months.reduce((best, month) => (month.value > best.value ? month : best), months[0])
    const products = new Map<string, { code: string; name: string; net: number; units: number; invoices: Set<string>; price: number; y2024: number; y2026: number }>()
    for (const line of matched) {
      const current = products.get(line.code) ?? { code: line.code, name: line.name, net: 0, units: 0, invoices: new Set<string>(), price: 0, y2024: 0, y2026: 0 }
      current.net += line.net
      current.units += line.units
      current.invoices.add(line.invoice)
      if (line.price > 0) current.price = line.price
      if (line.month <= 9 && line.year === 2024) current.y2024 += line.net
      if (line.month <= 9 && line.year === 2026) current.y2026 += line.net
      products.set(line.code, current)
    }
    const changeOf = (item: { y2024: number; y2026: number }) => (item.y2024 ? ((item.y2026 - item.y2024) / item.y2024) * 100 : null)
    const changeText = (item: { y2024: number; y2026: number }) => {
      const change = changeOf(item)
      if (change != null) return formatSignedNumber(change)
      return item.y2026 ? "New" : "—"
    }
    const metric = (item: { net: number; units: number; invoices: Set<string>; price: number }) => {
      if (pick.rank === "units") return item.units
      if (pick.rank === "invoices") return item.invoices.size
      if (pick.rank === "aov") return item.invoices.size ? item.net / item.invoices.size : 0
      if (pick.rank === "price") return item.price || (item.units ? item.net / item.units : 0)
      return item.net
    }
    const ranked = [...products.values()].sort((a, b) => {
      if (pick.rank === "change") {
        const left = changeOf(a)
        const right = changeOf(b)
        if (left != null && right != null) return pick.dir === "asc" ? left - right : right - left
        if (left != null) return -1
        if (right != null) return 1
        return b.net - a.net
      }
      return (pick.dir === "asc" ? metric(a) - metric(b) : metric(b) - metric(a)) || b.net - a.net
    })
    const shown = ranked.slice(0, 20)
    const mixProduct = (code: string): Finding => {
      const lines = matched.filter((line) => line.code === code)
      const name = lines[0]?.name ?? code
      const revenue = lines.reduce((sum, line) => sum + line.net, 0)
      const units = lines.reduce((sum, line) => sum + line.units, 0)
      const invoiceMonths = new Map<string, number>()
      for (const line of lines) {
        const stamp = line.year * 12 + line.month
        const previous = invoiceMonths.get(line.invoice)
        if (previous == null || stamp < previous) invoiceMonths.set(line.invoice, stamp)
      }
      const stamps = [...invoiceMonths.values()].sort((a, b) => a - b)
      const gap = stamps.length > 1 ? (stamps[stamps.length - 1] - stamps[0]) / (stamps.length - 1) : 0
      const buyers = new Map<string, { account: string; name: string; type: string; net: number; units: number; invoices: Set<string> }>()
      for (const line of lines) {
        const current = buyers.get(line.account) ?? { account: line.account, name: line.customer, type: line.type, net: 0, units: 0, invoices: new Set<string>() }
        current.net += line.net
        current.units += line.units
        current.invoices.add(line.invoice)
        buyers.set(line.account, current)
      }
      const customers = [...buyers.values()].sort((a, b) => b.net - a.net || b.units - a.units)
      const repeats = customers.filter((item) => item.invoices.size > 1)
      const years = [...new Set(lines.map((line) => line.year))].sort((a, b) => a - b)
      const price = lines.reduce((best, line) => (line.price > 0 ? line.price : best), 0) || (units ? Math.abs(revenue / units) : 0)
      const first = stamps[0]
      const last = stamps[stamps.length - 1]
      const monthName = (stamp: number) => `${MONTHS[(stamp - 1) % 12]} ${Math.floor((stamp - 1) / 12)}`
      return {
        title: name,
        summary: stamps.length > 1
          ? `Bought on ${stamps.length.toLocaleString("en-GB")} invoices by ${customers.length.toLocaleString("en-GB")} ${customers.length === 1 ? "customer" : "customers"}, about every ${gap >= 10 ? Math.round(gap).toLocaleString("en-GB") : gap.toFixed(1)} months. ${repeats.length.toLocaleString("en-GB")} ${repeats.length === 1 ? "customer" : "customers"} bought it more than once. First ${monthName(first)}, last ${monthName(last)}.`
          : `Bought once, on one invoice, by ${customers[0]?.name ?? "one customer"}.`,
        kpis: [
          { label: "How often", value: stamps.length.toLocaleString("en-GB"), note: stamps.length > 1 ? `About every ${gap >= 10 ? Math.round(gap) : gap.toFixed(1)} months` : "One invoice" },
          { label: "Customers", value: customers.length.toLocaleString("en-GB"), note: `${repeats.length.toLocaleString("en-GB")} bought it again` },
          { label: "Revenue", value: formatPounds(revenue), note: `${Math.round(units).toLocaleString("en-GB")} units` },
          { label: "Unit price", value: formatUnitPrice(price), note: formatPounds(stamps.length ? revenue / stamps.length : 0) + " per invoice" },
        ],
        bars: [
          { title: "Invoices by month", money: false, interval: 0, points: MONTHS.map((label, index) => ({ label, value: lines.filter((line) => line.month === index + 1).reduce((ids, line) => ids.add(line.invoice), new Set<string>()).size })) },
          { title: "Revenue by month", money: true, interval: 0, points: MONTHS.map((label, index) => ({ label, value: lines.filter((line) => line.month === index + 1).reduce((sum, line) => sum + line.net, 0) })) },
        ],
        tables: [
          {
            title: "By year",
            headers: ["Year", "Invoices", "Customers", "£", "Units"],
            align: ["left", "right", "right", "right", "right"],
            rows: years.map((year) => {
              const yearLines = lines.filter((line) => line.year === year)
              return [String(year), new Set(yearLines.map((line) => line.invoice)).size.toLocaleString("en-GB"), new Set(yearLines.map((line) => line.account)).size.toLocaleString("en-GB"), formatPounds(yearLines.reduce((sum, line) => sum + line.net, 0)), Math.round(yearLines.reduce((sum, line) => sum + line.units, 0)).toLocaleString("en-GB")]
            }),
          },
          {
            title: "Customers, largest spend first",
            headers: ["Customer", "Type", "£", "Units", "Invoices", "Share of £"],
            align: ["left", "left", "right", "right", "right", "right"],
            rows: customers.map((item) => [item.name, item.type, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), item.invoices.size.toLocaleString("en-GB"), formatShare(revenue ? item.net / revenue : null)]),
            onRow: (index) => {
              const person = c4.roster.find((row) => row.account === customers[index].account)
              if (person) pushFinding(customerFinding(person))
            },
          },
        ],
      }
    }
    const totals = (key: "category" | "band" | "type", sameGroup = false) => {
      const amounts = new Map<string, number>()
      for (const line of story.mix) {
        if (sameGroup && group !== "all" && line.group !== group) continue
        amounts.set(line[key], (amounts.get(line[key]) ?? 0) + line.net)
      }
      return [...amounts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label)
    }
    const choose = (next: Partial<typeof pick>) => replaceFinding(bandExplorer({ ...pick, ...next }))
    const groupName = group === "machine" ? "Machines" : group === "consumable" ? "Consumables" : "Machines and consumables"
    const categoryName = pick.category === "all" ? "all categories" : pick.category
    const bandName = pick.band === "all" ? "all unit prices" : `unit price ${pick.band}`
    const typeName = pick.type === "all" ? "all customer types" : pick.type
    const fromLabel = dateOptions.find((option) => option.id === fromDate)?.label ?? fromDate
    const toLabel = dateOptions.find((option) => option.id === toDate)?.label ?? toDate
    const dateLabel = fromDate === toDate ? fromLabel : `${fromLabel} – ${toLabel}`
    const years = [...new Set(stamps.map((stamp) => Math.floor(stamp / 100)))]
    return {
      title: "Price bands",
      summary: matched.length
        ? `${groupName}, ${categoryName}, ${bandName}, ${typeName}, ${dateLabel}. ${formatPounds(revenue)} across ${orders.toLocaleString("en-GB")} orders. The busiest month is ${peak.label}. The price buttons are the product's unit price, so a cheap extra on a large invoice stays out. Average order on a product is that product's revenue divided by the invoices it appears on.`
        : `${groupName}, ${categoryName}, ${bandName}, ${typeName}, ${dateLabel}. Nothing matches that selection.`,
      range: {
        label: "Date range",
        from: fromDate,
        to: toDate,
        options: dateOptions,
        presets: [
          { id: "all", label: "All", from: firstDate, to: lastDate },
          ...years.map((year) => {
            const inYear = dateOptions.filter((option) => option.id.startsWith(`${year}-`))
            return { id: String(year), label: String(year), from: inYear[0]?.id ?? firstDate, to: inYear[inYear.length - 1]?.id ?? lastDate }
          }),
        ],
        onChange: (from, to) => choose({ from, to }),
      },
      selectors: [
        { label: "Products", value: group, options: [{ id: "all", label: "All" }, { id: "consumable", label: "Consumables" }, { id: "machine", label: "Machines" }], onPick: (id) => { const next = id === "machine" || id === "consumable" ? id : "all"; const categories = totals("category", false).filter((label) => next === "all" || story.mix.some((line) => line.group === next && line.category === label)); choose({ group: next, category: next !== "all" && pick.category !== "all" && !categories.includes(pick.category) ? "all" : pick.category }) } },
        { label: "Product category", value: pick.category, options: [{ id: "all", label: "All" }, ...totals("category", true).map((label) => ({ id: label, label }))], onPick: (id) => choose({ category: id }) },
        { label: "Unit price", value: pick.band, options: [{ id: "all", label: "All" }, ...c2.bands.map((band) => ({ id: band.label, label: band.label }))], onPick: (id) => choose({ band: id }) },
        { label: "Customer type", value: pick.type, options: [{ id: "all", label: "All" }, ...totals("type").map((label) => ({ id: label, label }))], onPick: (id) => choose({ type: id }) },
      ],
      kpis: [
        { label: "Revenue", value: formatPounds(revenue), note: dateLabel },
        { label: "Orders", value: orders.toLocaleString("en-GB"), note: "Invoices in this selection" },
        { label: "Units", value: Math.round(units).toLocaleString("en-GB"), note: "Quantity" },
        { label: "Average order", value: formatPounds(orders ? revenue / orders : 0), note: "Revenue ÷ orders" },
      ],
      bars: [{ title: "Seasonality by month", money: true, interval: 0, points: months.map((month) => ({ label: month.label, value: month.value, color: month.label === peak.label && peak.value !== 0 ? NAVY : GOLD })) }],
      table: {
        title: "Top products. Change is January–September 2026 against January–September 2024. Click a column to sort, or a row for who buys it.",
        headers: ["Product", "£", "Units", "Invoices", "AOV", "Unit price", "Change"],
        align: ["left", "right", "right", "right", "right", "right", "right"],
        sort: {
          column: { revenue: 1, units: 2, invoices: 3, aov: 4, price: 5, change: 6 }[pick.rank],
          descending: pick.dir === "desc",
          onSort: (column) => {
            const rank = (["revenue", "units", "invoices", "aov", "price", "change"] as const)[column - 1]
            if (!rank) return
            choose({ rank, dir: pick.rank === rank && pick.dir === "desc" ? "asc" : "desc" })
          },
        },
        onRow: (index) => pushFinding(mixProduct(shown[index].code)),
        rows: shown.map((item) => {
          const price = item.price || (item.units ? item.net / item.units : 0)
          return [item.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), item.invoices.size.toLocaleString("en-GB"), formatPounds(item.invoices.size ? item.net / item.invoices.size : 0), formatUnitPrice(price), changeText(item)]
        }),
      },
    }
  }
  const productFinding = (row: StoryProduct, rank: "revenue" | "units" = "revenue"): Finding => {
    const buyers = [...row.buyers].sort((a, b) => (rank === "units" ? b.units - a.units || b.revenue - a.revenue : b.revenue - a.revenue || b.units - a.units))
    const total = buyers.reduce((sum, item) => sum + item.revenue, 0)
    return {
      title: row.name,
      summary: `${row.code} · ${row.category}. ${buyers.length.toLocaleString("en-GB")} customers bought this in the ${story.windowLabel}. Ranked by ${rank}. Click a customer for everything they bought.`,
      kpis: [
        { label: "Revenue", value: formatPounds(row.revenue), note: story.windowLabel },
        { label: "Customers", value: row.customers.toLocaleString("en-GB"), note: `${row.invoices.toLocaleString("en-GB")} invoices` },
        { label: "Units, Jan–Sep", value: row.units.join(" / "), note: `Full year ${row.fullUnits[0].toLocaleString("en-GB")} / ${row.fullUnits[1].toLocaleString("en-GB")}` },
        { label: "Change, Jan–Sep", value: formatPounds(row.change), note: "2026 minus 2024" },
      ],
      bars: [{ title: "Units, January–September", money: false, points: [{ label: "2024", value: row.units[0], color: NAVY }, { label: "2025", value: row.units[1], color: GOLD }, { label: "2026", value: row.units[2], color: row.units[2] < row.units[0] ? RED : GREEN }] }],
      choices: rankChoices(rank, (next) => replaceFinding(productFinding(row, next))),
      table: {
        title: rank === "units" ? "Customers, most units first" : "Customers, largest spend first",
        headers: ["Customer", "£", "Units", "Share of £"],
        align: ["left", "right", "right", "right"],
        rows: buyers.map((item) => [item.name, formatPounds(item.revenue), Math.round(item.units).toLocaleString("en-GB"), formatShare(total ? item.revenue / total : null)]),
        onRow: (index) => {
          const known = c4.roster.find((item) => item.account === buyers[index].account)
          if (known) pushFinding(customerFinding(known))
        },
      },
    }
  }
  const machinesOf = (account: string) => {
    const items = new Map<string, { name: string; net: number; units: number; invoices: Set<string>; when: string[] }>()
    for (const line of story.mix) {
      if (line.account !== account || line.group !== "machine") continue
      const current = items.get(line.code) ?? { name: line.name, net: 0, units: 0, invoices: new Set<string>(), when: [] }
      current.net += line.net
      current.units += line.units
      current.invoices.add(line.invoice)
      const label = `${MONTHS[line.month - 1] ?? ""} ${line.year}`.trim()
      if (label && !current.when.includes(label)) current.when.push(label)
      items.set(line.code, current)
    }
    return [...items.values()].sort((a, b) => b.net - a.net || b.units - a.units)
  }
  const machineTable = (account: string): FindingTable => {
    const machines = machinesOf(account)
    return {
      title: "Machines they bought, largest first",
      headers: ["Machine", "£", "Units", "Invoices", "When"],
      align: ["left", "right", "right", "right", "left"],
      rows: machines.length
        ? machines.map((item) => [item.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), item.invoices.size.toLocaleString("en-GB"), item.when.join(", ")])
        : [["None in this period", "—", "—", "—", "—"]],
    }
  }
  const customerFinding = (row: StoryCustomer, rank: "revenue" | "units" = "revenue"): Finding => {
    const items = [...row.catalogue].sort((a, b) => (rank === "units" ? b.units - a.units || b.net - a.net : b.net - a.net || b.units - a.units))
    const total = items.reduce((sum, item) => sum + item.net, 0)
    const machines = machinesOf(row.account)
    const machineNet = machines.reduce((sum, item) => sum + item.net, 0)
    const machineInvoices = new Set(machines.flatMap((item) => [...item.invoices])).size
    return {
      title: row.name,
      summary: `${row.segment}. ${formatPounds(row.revenue)} of consumables across ${row.orders.toLocaleString("en-GB")} invoices, and ${formatPounds(machineNet)} of machines across ${machineInvoices.toLocaleString("en-GB")} invoices. Last consumables order ${row.lastDate}. Consumables are ranked by ${rank}.`,
      kpis: [
        { label: "Consumables", value: formatPounds(row.revenue), note: story.windowLabel },
        { label: "Machines", value: formatPounds(machineNet), note: machines.length ? `${machines.length.toLocaleString("en-GB")} models` : "None in this period" },
        { label: "Status", value: activityText(row), note: row.type },
        { label: "Products", value: row.products.toLocaleString("en-GB"), note: "Consumable codes" },
      ],
      choices: rankChoices(rank, (next) => replaceFinding(customerFinding(row, next))),
      tables: [
        {
          title: rank === "units" ? "Products they prefer, most units first" : "Products they prefer, largest spend first",
          headers: ["Product", "£", "Units", "Share of £"],
          align: ["left", "right", "right", "right"],
          rows: items.map((item) => [item.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), formatShare(total ? item.net / total : null)]),
        },
        machineTable(row.account),
      ],
    }
  }
  const openCustomer = (row: StoryCustomer, stacked = false) => (stacked ? pushFinding : openFinding)(customerFinding(row))
  const bigCustomerFinding = (row: BigCustomer): Finding => {
    const known = c4.roster.find((item) => item.account === row.account)
    if (known) return customerFinding(known)
    return {
      title: row.name,
      summary: `${row.type}. ${formatPounds(row.revenue)} of big orders across ${row.orders.toLocaleString("en-GB")} invoices. First one ${row.firstDate}. Consumables in this window ${formatPounds(row.consumables)}.${row.churned ? " Now churned." : ""}`,
      kpis: [
        { label: "Big orders", value: formatPounds(row.revenue), note: `${row.orders.toLocaleString("en-GB")} invoices` },
        { label: "Consumables", value: formatPounds(row.consumables), note: story.windowLabel },
        { label: "Segment", value: row.churned ? `${row.segment} · now churned` : row.segment, note: row.type },
        { label: "First big order", value: row.firstDate, note: "Jan 2024 – Sep 2026" },
      ],
      tables: [machineTable(row.account)],
    }
  }
  const cellFinding = (title: string, lead: string, people: StoryCustomer[], match: (item: StoryCustomer["catalogue"][number]) => boolean, productLimit?: number): Finding => {
    const products = new Map<string, { name: string; net: number; units: number; customers: number }>()
    const buyers: { person: StoryCustomer; net: number; units: number }[] = []
    for (const person of people) {
      let net = 0
      let units = 0
      for (const item of person.catalogue) {
        if (!match(item) || item.net === 0) continue
        const current = products.get(item.code) ?? { name: item.name, net: 0, units: 0, customers: 0 }
        current.net += item.net
        current.units += item.units
        current.customers += 1
        products.set(item.code, current)
        net += item.net
        units += item.units
      }
      if (net !== 0) buyers.push({ person, net, units })
    }
    const ranked = [...products.values()].sort((a, b) => b.net - a.net || b.units - a.units)
    const rankedCustomers = buyers.sort((a, b) => b.net - a.net || b.units - a.units)
    const spent = ranked.reduce((sum, item) => sum + item.net, 0)
    const shown = productLimit ? ranked.slice(0, productLimit) : ranked
    return {
      title,
      summary: `${lead} ${ranked.length.toLocaleString("en-GB")} products, ${rankedCustomers.length.toLocaleString("en-GB")} customers, ${formatPounds(spent)}.`,
      tables: [
        {
          title: "Products, largest spend first",
          headers: ["Product", "£", "Units", "Customers"],
          align: ["left", "right", "right", "right"],
          rows: shown.map((item) => [item.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), item.customers.toLocaleString("en-GB")]),
        },
        {
          title: "Customers, largest spend in this group first",
          headers: ["Customer", "£", "Units", "Share of £"],
          align: ["left", "right", "right", "right"],
          rows: rankedCustomers.map((item) => [item.person.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB"), formatShare(spent ? item.net / spent : null)]),
          onRow: (index) => pushFinding(customerFinding(rankedCustomers[index].person)),
        },
      ],
    }
  }
  const customersOf = (segment: string) => c4.roster.filter((row) => row.segment === segment)
  const segmentFinding = (name: string): Finding => {
    const rows = customersOf(name)
    const quiet = rows.filter((row) => row.activity === "Gone quiet").sort((a, b) => b.revenue - a.revenue || b.lastUtc - a.lastUtc)
    const segment = c4.segments.find((item) => item.name === name)
    const days = (row: StoryCustomer) => Math.max(0, Math.round((AS_OF - row.lastUtc) / 86_400_000))
    const quietRevenue = quiet.reduce((sum, row) => sum + row.revenue, 0)
    return {
      title: name,
      summary: segment ? `${segment.customers.toLocaleString("en-GB")} customers, ${formatPounds(segment.revenue)}. ${quiet.length.toLocaleString("en-GB")} of them have gone quiet and spent ${formatPounds(quietRevenue)} before they stopped. Click a customer for the products they buy.` : name,
      kpis: segment
        ? [
            { label: "Customers", value: segment.customers.toLocaleString("en-GB"), note: c4.customers ? one(segment.customers / c4.customers) : "—" },
            { label: "Revenue", value: formatPounds(segment.revenue), note: c4.total ? one(segment.revenue / c4.total) : "—" },
            { label: "Middle order", value: formatPounds(segment.medianAov), note: "Median of each customer's average" },
            { label: "Gone quiet", value: quiet.length.toLocaleString("en-GB"), note: formatPounds(quietRevenue) },
          ]
        : [],
      tables: [
        {
          title: "All customers, largest first",
          headers: ["Customer", "£", "Invoices", "Middle order", "Status", "Mainly buys"],
          align: ["left", "right", "right", "right", "left", "left"],
          wrapColumn: 5,
          rows: rows.map((row) => [row.name, formatPounds(row.revenue), row.orders.toLocaleString("en-GB"), formatPounds(row.aov), activityText(row), row.topProducts]),
          onRow: (index) => openCustomer(rows[index], true),
        },
        {
          title: "Gone quiet, largest first",
          headers: ["Customer", "£", "Invoices", "Last order", "Days quiet", "Mainly buys"],
          align: ["left", "right", "right", "left", "right", "left"],
          wrapColumn: 5,
          rows: quiet.map((row) => [row.name, formatPounds(row.revenue), row.orders.toLocaleString("en-GB"), row.lastDate, days(row).toLocaleString("en-GB"), row.topProducts]),
          onRow: (index) => openCustomer(quiet[index], true),
        },
      ],
    }
  }

  const averageFinding = (): Finding => ({
    title: "Average order and the middle order",
    summary: `The average, ${formatPounds(c1.aov)}, is every order added together and divided by ${c1.orders.toLocaleString("en-GB")}. The middle order, ${formatPounds(c1.median)}, is the one in the middle when those orders are lined up from smallest to largest. Half of all orders are ${formatPounds(c1.median)} or smaller. A few machine orders of many thousands of pounds pull the average up to a size that almost no real order is.`,
    tables: yearTable(),
    kpis: [
      { label: "Average order", value: formatPounds(c1.aov), note: "Sum of orders ÷ number of orders" },
      { label: "Middle order", value: formatPounds(c1.median), note: "Half of orders are this or smaller" },
      { label: "Gap", value: formatPounds(c1.aov - c1.median), note: "How far the large orders pull the average" },
      { label: "Orders", value: c1.orders.toLocaleString("en-GB"), note: `${c1.customers.toLocaleString("en-GB")} customers` },
    ],
    bars: [{ title: "How many orders sit in each size", money: false, points: c1.histogram.map((bin) => ({ label: bin.label, value: bin.orders, color: bin.label === c1.medianBin ? NAVY : GOLD })) }],
    table: { title: "Orders and revenue by size", headers: ["Band", "Orders", "Share of orders", "Revenue", "Share of revenue"], align: ["left", "right", "right", "right", "right"], rows: bandRows() },
  })
  const productTable = (title: string, rows: StoryProduct[]) => ({
    title,
    headers: ["Product", "£", "Customers", "Jan–Sep units", "Trend"],
    align: ["left", "right", "right", "left", "left"] as ("left" | "right")[],
    wrapColumn: 0,
    rows: rows.map((row) => [row.name, formatPounds(row.revenue), row.customers.toLocaleString("en-GB"), row.units.join(" / "), `${row.trend}${row.singleCustomer ? " · 1 customer" : ""}`]),
    onRow: (index: number) => pushFinding(productFinding(rows[index])),
  })
  const winFinding = (row: WinRow, mode: "stopped" | "halved"): Finding => ({
    title: row.name,
    summary: mode === "stopped"
      ? `${formatPounds(row.prior)} of consumables across ${row.priorOrders.toLocaleString("en-GB")} invoices in Oct 2024 – Sep 2025, then nothing in the next 12 months. Last order ${row.lastDate}.`
      : `${formatPounds(row.prior)} in Oct 2024 – Sep 2025, then ${formatPounds(row.latest)} in the next 12 months. That is a drop of ${formatPounds(row.prior - row.latest)}.`,
    kpis: [
      { label: "Prior 12 months", value: formatPounds(row.prior), note: `${row.priorOrders.toLocaleString("en-GB")} invoices` },
      { label: "Latest 12 months", value: formatPounds(row.latest), note: `${row.latestOrders.toLocaleString("en-GB")} invoices` },
      { label: "Change", value: formatPounds(row.latest - row.prior), note: row.prior ? one(row.latest / row.prior - 1) : "—" },
      { label: "Last order", value: row.lastDate, note: mode === "stopped" ? `${daysQuiet(row.lastDate).toLocaleString("en-GB")} days quiet` : "Prior 12 months" },
    ],
    table: {
      title: "What they bought, Oct 2024 – Sep 2025",
      headers: ["Product", "£", "Units"],
      align: ["left", "right", "right"],
      rows: row.purchases.map((item) => [item.name, formatPounds(item.net), Math.round(item.units).toLocaleString("en-GB")]),
    },
  })

  const go = (id: string) => {
    setChapter(id)
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }
  const patch = (next: Partial<StoryFilters>) => setFilters((current) => ({ ...current, ...next }))

  return (
    <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <nav className="sticky top-32 z-30 mb-4 flex gap-1 overflow-x-auto border border-line bg-paper p-2 lg:mb-0 lg:flex-col lg:overflow-visible">
        {CHAPTERS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => go(id)} className={`shrink-0 px-2 py-1.5 text-left text-[13px] ${chapter === id ? "bg-[#F4F2EC] text-ink" : "text-[#243044] hover:bg-[#F4F2EC]"}`}>
            {label}
          </button>
        ))}
      </nav>

      <div className="min-w-0 space-y-12">
        <div className="border border-line bg-paper px-4 py-3">
          <div className="flex flex-wrap items-end gap-4">
            <FilterSelect label="Product group" value={filters.group} onChange={(group) => patch({ group: group as StoryFilters["group"] })} options={[["all", "All"], ["consumables", "Consumables"], ["machines", "Machines"]]} />
            <FilterSelect label="Window" value={filters.window} onChange={(window) => patch({ window: window as StoryFilters["window"] })} options={[["last24", "Last 24 months"], ["full", "Full period"], ["jan-sep", "Jan–Sep each year"], ["full-years", "Full year 2025 vs 2024"]]} />
            <label className="flex items-center gap-2 pb-2 text-[13px] text-[#243044]">
              <input type="checkbox" checked={filters.includeFinance} onChange={(event) => patch({ includeFinance: event.target.checked })} />
              Include finance-funded
            </label>
          </div>
          <p className="mt-3 max-w-3xl text-[12px] leading-relaxed text-taupe">{filters.window === "jan-sep" ? "Showing January–September 2026. Percentages compare it with the same months in 2025 and in 2024. " : filters.window === "full-years" ? "Showing the full year 2025. Percentages compare it with the full year 2024. " : ""}The product and customer sections leave finance-funded invoices out unless that box is ticked. Big orders stay on Jan 2024 – Sep 2026. Click a card, a chart, or a row for the breakdown.</p>
        </div>

        <Chapter
          id="ch-1"
          title={`${formatCompact(c1.net)} in the ${story.windowLabel}, but the average order hides two different businesses`}
          lede={`Creeds billed ${formatPounds(c1.net)} in the ${story.windowLabel} across ${c1.orders.toLocaleString("en-GB")} orders from ${c1.customers.toLocaleString("en-GB")} customers. The average order of ${formatPounds(c1.aov)} describes almost no real order: the typical order is ${formatPounds(c1.median)}.`}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label={`Net sales, ${story.windowLabel}`} value={formatPounds(c1.net)} lines={raise(c1.net, (row) => row.net, [{ text: "Every sales line", direction: "flat" }])} caption="Credits included" onClick={() => openFinding({
              title: "Net sales",
              summary: `${formatPounds(c1.net)} is every line in the ${story.windowLabel}, credits included. The average order uses only invoices above £0, so it does not multiply back to this total.`,
              tables: yearTable(),
              kpis: [
                { label: "Net sales", value: formatPounds(c1.net), note: "All lines" },
                { label: "Positive invoices", value: formatPounds(c1.aov * c1.orders), note: "What the average is built from" },
                { label: "Orders", value: c1.orders.toLocaleString("en-GB"), note: `${c1.customers.toLocaleString("en-GB")} customers` },
                { label: "Average order", value: formatPounds(c1.aov), note: "Positive invoices ÷ orders" },
              ],
              table: { title: "The two buying patterns", headers: ["Type", "Orders", "Share of orders", "Revenue", "Share of revenue", "Average"], align: ["left", "right", "right", "right", "right", "right"], rows: typeRows() },
            })} />
            <KpiCard label="Orders" value={c1.orders.toLocaleString("en-GB")} lines={raise(c1.orders, (row) => row.orders, [{ text: `${c1.customers.toLocaleString("en-GB")} customers`, direction: "flat" }])} caption={story.compares.length ? `${c1.customers.toLocaleString("en-GB")} customers` : "Invoices above £0"} onClick={() => openFinding({
              title: "Orders",
              summary: `An order is an invoice above £0. ${c1.orders.toLocaleString("en-GB")} of them, from ${c1.customers.toLocaleString("en-GB")} customers. Credit notes are not orders.`,
              tables: yearTable(),
              kpis: [
                { label: "Orders", value: c1.orders.toLocaleString("en-GB"), note: story.windowLabel },
                { label: "Customers", value: c1.customers.toLocaleString("en-GB"), note: "Accounts on those invoices" },
                { label: "Consumables orders", value: c2.consumables.orders.toLocaleString("en-GB"), note: orderTotal ? one(c2.consumables.orders / orderTotal) : "—" },
                { label: "Machine orders", value: c2.machines.orders.toLocaleString("en-GB"), note: orderTotal ? one(c2.machines.orders / orderTotal) : "—" },
              ],
              bars: [{ title: "Orders by size", money: false, points: c1.histogram.map((bin) => ({ label: bin.label, value: bin.orders })) }],
              table: { title: "Orders by price band", headers: ["Band", "Orders", "Share of orders", "Revenue", "Share of revenue"], align: ["left", "right", "right", "right", "right"], rows: bandRows() },
            })} />
            <KpiCard label="Average order value" value={formatPounds(c1.aov)} lines={raise(c1.aov, (row) => row.aov, [{ text: "All orders added up ÷ count", direction: "flat" }])} caption="A few machines pull this up" onClick={() => openFinding(averageFinding())} />
            <KpiCard label="Middle order" value={formatPounds(c1.median)} lines={raise(c1.median, (row) => row.median, [{ text: "The one in the middle", direction: "flat" }])} caption="Half of orders are this or smaller" onClick={() => openFinding(averageFinding())} />
          </div>
          <Panel title="The average sits where almost no orders are" aside="Invoice totals, log scale" onClick={() => openFinding(averageFinding())}>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={c1.histogram.map((bin) => ({ ...bin, x: Math.sqrt(bin.from * bin.to) }))} margin={{ top: 28, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="x" type="number" scale="log" domain={[10, 100000]} ticks={[10, 20, 40, 80, 160, 320, 640, 1250, 2500, 5000, 10000, 20000, 40000, 100000]} tick={axisTick} interval={0} angle={-35} height={48} textAnchor="end" axisLine={false} tickLine={false} tickFormatter={(value) => (Number(value) >= 1000 ? `£${Number(value) / 1000}k` : `£${value}`)} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={`${formatPounds(payload[0].payload.from)}–${formatPounds(payload[0].payload.to)}`} rows={[{ name: "Orders", value: Number(payload[0].value).toLocaleString("en-GB") }]} /> : null)} />
                  <Bar dataKey="orders" fill={GOLD} barSize={22} isAnimationActive={false} />
                  <ReferenceLine x={c1.median} stroke={NAVY} strokeWidth={1.5} label={{ value: `Median ${formatPounds(c1.median)}`, fill: NAVY, fontSize: 11, position: "top" }} />
                  <ReferenceLine x={c1.aov} stroke="#1A1A1A" strokeWidth={1.5} label={{ value: `Average ${formatPounds(c1.aov)}`, fill: "#1A1A1A", fontSize: 11, position: "top" }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[12px] text-taupe">A few very large machine orders drag the average up. The navy line is the median ({formatPounds(c1.median)}). The dark line is the average ({formatPounds(c1.aov)}). Both sit on the log scale at those amounts.</p>
          </Panel>
        </Chapter>

        <Chapter
          id="ch-2"
          title="Two buying patterns: frequent small consumables, and rare big machines"
          lede={`${whole(orderTotal ? c2.consumables.orders / orderTotal : 0)} of orders are consumables, averaging ${formatPounds(c2.consumables.aov)}. ${whole(orderTotal ? c2.machines.orders / orderTotal : 0)} are machine orders, averaging ${formatPounds(c2.machines.aov)}. That small share brings in ${whole(orderRevenue ? c2.machines.revenue / orderRevenue : 0)} of the money. They need separate strategies.`}
        >
          <div className="grid gap-3 md:grid-cols-2">
            <SideCard title="Consumables orders" tone={GOLD} side={c2.consumables} totalOrders={orderTotal} totalRevenue={orderRevenue} trend={c2.aovTrend.consumables} changes={story.compares.map((row) => ({ label: row.label, revenue: pctChange(c2.consumables.revenue, row.consumableRevenue), orders: pctChange(c2.consumables.orders, row.consumableOrders) }))} onClick={() => openFinding({
              title: "Consumables orders",
              summary: `${c2.consumables.orders.toLocaleString("en-GB")} orders with no machine on the invoice. They are ${orderTotal ? one(c2.consumables.orders / orderTotal) : "—"} of orders and ${orderRevenue ? one(c2.consumables.revenue / orderRevenue) : "—"} of revenue.`,
              kpis: [
                { label: "Orders", value: c2.consumables.orders.toLocaleString("en-GB"), note: orderTotal ? one(c2.consumables.orders / orderTotal) : "—" },
                { label: "Revenue", value: formatPounds(c2.consumables.revenue), note: orderRevenue ? one(c2.consumables.revenue / orderRevenue) : "—" },
                { label: "Average", value: formatPounds(c2.consumables.aov), note: "Sum ÷ count" },
                { label: "Middle order", value: formatPounds(c2.consumables.median), note: `${c2.consumables.customers.toLocaleString("en-GB")} customers` },
              ],
              bars: [{ title: "Average order, January–September", money: true, points: [{ label: "2024", value: c2.aovTrend.consumables[0] }, { label: "2025", value: c2.aovTrend.consumables[1] }, { label: "2026", value: c2.aovTrend.consumables[2] }] }],
            })} />
            <SideCard title="Machine orders" tone={NAVY} side={c2.machines} totalOrders={orderTotal} totalRevenue={orderRevenue} trend={c2.aovTrend.machines} changes={story.compares.map((row) => ({ label: row.label, revenue: pctChange(c2.machines.revenue, row.machineRevenue), orders: pctChange(c2.machines.orders, row.machineOrders) }))} onClick={() => openFinding({
              title: "Machine orders",
              summary: `${c2.machines.orders.toLocaleString("en-GB")} orders with at least one machine. They are ${orderTotal ? one(c2.machines.orders / orderTotal) : "—"} of orders and ${orderRevenue ? one(c2.machines.revenue / orderRevenue) : "—"} of revenue.`,
              kpis: [
                { label: "Orders", value: c2.machines.orders.toLocaleString("en-GB"), note: orderTotal ? one(c2.machines.orders / orderTotal) : "—" },
                { label: "Revenue", value: formatPounds(c2.machines.revenue), note: orderRevenue ? one(c2.machines.revenue / orderRevenue) : "—" },
                { label: "Average", value: formatPounds(c2.machines.aov), note: "Sum ÷ count" },
                { label: "Middle order", value: formatPounds(c2.machines.median), note: `${c2.machines.customers.toLocaleString("en-GB")} customers` },
              ],
              bars: [{ title: "Average order, January–September", money: true, points: [{ label: "2024", value: c2.aovTrend.machines[0] }, { label: "2025", value: c2.aovTrend.machines[1] }, { label: "2026", value: c2.aovTrend.machines[2] }] }],
            })} />
          </div>
          <p className="text-[12px] text-taupe">Other and service-only orders: {c2.otherOrders.toLocaleString("en-GB")}, {formatPounds(c2.otherRevenue)}. Left out of the two columns. Jan–Sep average order is shown for 2024, 2025 and 2026.</p>
          <Panel title="Small orders are the volume; machines are the money" onClick={() => openFinding({
            title: "Share of orders and share of revenue",
            summary: "Consumables are almost every order. Machines are most of the money.",
            kpis: [
              { label: "Consumables orders", value: orderTotal ? one(c2.consumables.orders / orderTotal) : "—", note: formatPounds(c2.consumables.revenue) },
              { label: "Machine orders", value: orderTotal ? one(c2.machines.orders / orderTotal) : "—", note: formatPounds(c2.machines.revenue) },
              { label: "Consumables revenue", value: orderRevenue ? one(c2.consumables.revenue / orderRevenue) : "—", note: `${c2.consumables.orders.toLocaleString("en-GB")} orders` },
              { label: "Machine revenue", value: orderRevenue ? one(c2.machines.revenue / orderRevenue) : "—", note: `${c2.machines.orders.toLocaleString("en-GB")} orders` },
            ],
            table: { title: "The split", headers: ["Type", "Orders", "Share of orders", "Revenue", "Share of revenue", "Average"], align: ["left", "right", "right", "right", "right", "right"], rows: typeRows() },
          })}>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={[
                    { name: "Orders", consumables: orderTotal ? (c2.consumables.orders / orderTotal) * 100 : 0, machines: orderTotal ? (c2.machines.orders / orderTotal) * 100 : 0 },
                    { name: "Revenue", consumables: orderRevenue ? (c2.consumables.revenue / orderRevenue) * 100 : 0, machines: orderRevenue ? (c2.machines.revenue / orderRevenue) * 100 : 0 },
                  ]}
                  margin={{ top: 8, right: 16, left: 16, bottom: 0 }}
                >
                  <XAxis type="number" domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} unit="%" />
                  <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={70} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={payload.map((item) => ({ name: String(item.name), value: `${Number(item.value).toFixed(1)}%`, color: item.color }))} /> : null)} />
                  <Legend />
                  <Bar dataKey="consumables" name="Consumables" stackId="share" fill={GOLD} isAnimationActive={false} />
                  <Bar dataKey="machines" name="Machines" stackId="share" fill={NAVY} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Price bands split the same way" aside={story.windowLabel} onClick={() => openFinding(bandExplorer({ category: "all", band: "all", type: "all", rank: "revenue", dir: "desc" }))}>
            <div className="h-72" onClick={(event) => event.stopPropagation()}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={c2.bands.map((band) => ({ label: band.label, orders: orderTotal ? (band.orders / orderTotal) * 100 : 0, revenue: orderRevenue ? (band.revenue / orderRevenue) * 100 : 0, count: band.orders, money: band.revenue }))} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="%" width={40} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.label)} rows={[{ name: "Orders", value: `${payload[0].payload.count.toLocaleString("en-GB")} (${Number(payload[0].payload.orders).toFixed(1)}%)` }, { name: "Revenue", value: `${formatPounds(payload[0].payload.money)} (${Number(payload[0].payload.revenue).toFixed(1)}%)` }]} /> : null)} />
                  <Legend />
                  <Bar dataKey="orders" name="% of orders" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(data, index) => { const label = String(data?.payload?.label ?? c2.bands[index]?.label ?? ""); if (label) openFinding(bandExplorer({ category: "all", band: label, type: "all", rank: "revenue", dir: "desc" })) }} />
                  <Bar dataKey="revenue" name="% of revenue" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(data, index) => { const label = String(data?.payload?.label ?? c2.bands[index]?.label ?? ""); if (label) openFinding(bandExplorer({ category: "all", band: label, type: "all", rank: "revenue", dir: "desc" })) }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[12px] text-taupe">
              {c2.machineUnder1000 === 0 ? "No order of £1,000 or less contains a machine. " : `${c2.machineUnder1000} orders of £1,000 or less contain a machine. `}
              {c2.bigWithoutMachine === 0 ? "Every order over £20,000 does." : `${c2.bigWithoutMachine} orders over £20,000 have no machine line.`}
              {" "}Product type is a better split than price band, so the rest of this tab uses product type.
            </p>
          </Panel>
        </Chapter>

        <Chapter
          id="ch-3"
          title={`${c3.to80.toLocaleString("en-GB")} products make 80% of consumables sales`}
          lede={`${c3.sold.toLocaleString("en-GB")} consumable products sold in the ${story.windowLabel}, out of ${c3.ever.toLocaleString("en-GB")} codes in the file. ${c3.to80.toLocaleString("en-GB")} of them (${c3.sold ? one(c3.to80 / c3.sold) : "—"}) bring in 80% of the revenue, and ${c3.longTail.toLocaleString("en-GB")} appeared on two orders or fewer.`}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label="Consumable products sold" value={c3.sold.toLocaleString("en-GB")} lines={raise(c3.sold, (row) => row.productsSold, [{ text: `${c3.ever.toLocaleString("en-GB")} codes in the file`, direction: "flat" }])} caption="Net sales above £0" onClick={() => openFinding({ title: "Consumable products sold", summary: `${c3.sold.toLocaleString("en-GB")} codes with net sales above £0 in the ${story.windowLabel}, out of ${c3.ever.toLocaleString("en-GB")} codes that have ever appeared.`, kpis: [{ label: "Sold", value: c3.sold.toLocaleString("en-GB"), note: story.windowLabel }, { label: "Ever in the file", value: c3.ever.toLocaleString("en-GB"), note: "Including ones with no sales now" }, { label: "Revenue", value: formatPounds(c3.total), note: "Consumables, finance out unless ticked" }, { label: "Long tail", value: c3.longTail.toLocaleString("en-GB"), note: "Two invoices or fewer" }], table: productTable("Largest products", c3.products.filter((row) => row.revenue > 0).slice(0, 40)) })} />
            <KpiCard label="Products making 80%" value={`${c3.to80.toLocaleString("en-GB")} · ${c3.sold ? one(c3.to80 / c3.sold) : "—"}`} lines={raise(c3.to80, (row) => row.productsTo80, [{ text: "Of products with sales", direction: "flat" }])} caption="80/20 holds" onClick={() => openFinding({ title: "Products that make 80%", summary: `${c3.to80.toLocaleString("en-GB")} products, ${c3.sold ? one(c3.to80 / c3.sold) : "—"} of those with sales, bring in 80% of consumables revenue.`, kpis: [{ label: "Products", value: c3.to80.toLocaleString("en-GB"), note: "Until cumulative revenue hits 80%" }, { label: "Share of the range", value: c3.sold ? one(c3.to80 / c3.sold) : "—", note: `${c3.sold.toLocaleString("en-GB")} products sold` }, { label: "Revenue covered", value: formatPounds(c3.products.slice(0, c3.to80).reduce((sum, row) => sum + row.revenue, 0)), note: "About 80% of the total" }, { label: "Total consumables", value: formatPounds(c3.total), note: story.windowLabel }], table: productTable("The products, largest first", c3.products.slice(0, c3.to80)) })} />
            <KpiCard label="Top 20 share" value={one(c3.top20Share)} lines={raise(c3.top20Share, (row) => row.productTop20, [{ text: formatPounds(c3.total), direction: "flat" }])} caption="Of consumables revenue" onClick={() => openFinding({ title: "Top 20 consumables", summary: `The 20 largest products are ${one(c3.top20Share)} of ${formatPounds(c3.total)}.`, kpis: [{ label: "Share", value: one(c3.top20Share), note: "Of consumables revenue" }, { label: "Their revenue", value: formatPounds(c3.products.slice(0, 20).reduce((sum, row) => sum + row.revenue, 0)), note: "Largest 20" }, { label: "All consumables", value: formatPounds(c3.total), note: story.windowLabel }, { label: "Products sold", value: c3.sold.toLocaleString("en-GB"), note: "Net above £0" }], table: productTable("Top 20", c3.products.slice(0, 20)) })} />
            <KpiCard label="Sold on 2 orders or fewer" value={c3.longTail.toLocaleString("en-GB")} lines={raise(c3.longTail, (row) => row.longTail, [{ text: "The long tail", direction: "flat" }])} caption="Distinct invoices" onClick={() => openFinding({ title: "The long tail", summary: `${c3.longTail.toLocaleString("en-GB")} products appeared on two invoices or fewer in the ${story.windowLabel}.`, kpis: [{ label: "Products", value: c3.longTail.toLocaleString("en-GB"), note: "Two invoices or fewer" }, { label: "Products sold", value: c3.sold.toLocaleString("en-GB"), note: "Net above £0" }, { label: "Their revenue", value: formatPounds(c3.products.filter((row) => row.invoices <= 2).reduce((sum, row) => sum + row.revenue, 0)), note: "Including credits" }, { label: "All consumables", value: formatPounds(c3.total), note: story.windowLabel }], table: productTable("Long-tail products with sales", c3.products.filter((row) => row.invoices <= 2 && row.revenue > 0).slice(0, 40)) })} />
          </div>
          <Panel title="80/20: the products that matter" aside="Gold reaches 80%, then the tail" onClick={() => openFinding({ title: "Products that make 80%", summary: `The line crosses 80% at ${c3.to80.toLocaleString("en-GB")} products.`, kpis: [{ label: "Products to 80%", value: c3.to80.toLocaleString("en-GB"), note: c3.sold ? one(c3.to80 / c3.sold) : "—" }, { label: "Revenue", value: formatPounds(c3.total), note: story.windowLabel }], table: productTable("The products, largest first", c3.products.slice(0, c3.to80)) })}>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={c3.pareto} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={false} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="money" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} width={58} />
                  <YAxis yAxisId="cum" orientation="right" domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} unit="%" width={40} />
                  <ReferenceLine yAxisId="cum" y={80} stroke={NAVY} strokeDasharray="3 3" />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={payload[0].payload.tail ? "Everyone else" : `Product ${payload[0].payload.label}`} rows={[{ name: "Revenue", value: formatPounds(payload[0].payload.revenue) }, { name: "Cumulative", value: `${Number(payload[0].payload.cum).toFixed(1)}%` }]} /> : null)} />
                  <Bar yAxisId="money" dataKey="revenue" isAnimationActive={false}>
                    {c3.pareto.map((point) => (
                      <Cell key={point.label} fill={point.tail ? GREY : GOLD} />
                    ))}
                  </Bar>
                  <Line yAxisId="cum" dataKey="cum" stroke={NAVY} dot={false} strokeWidth={2} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[12px] text-taupe">The line crosses 80% at {c3.to80.toLocaleString("en-GB")} products. The website catalogue size is not in this file. Compare the {c3.sold.toLocaleString("en-GB")} products sold with the WooCommerce export to see how much of the site never sells.</p>
          </Panel>
          <Panel title="What the core is made of" aside="Keyword match, approximate" onClick={() => openFinding({ title: "Consumables by category", summary: "Categories are a keyword on the product description. The first match wins.", table: { title: "Categories", headers: ["Category", "£", "Share"], align: ["left", "right", "right"], rows: c3.categories.map((row) => [row.name, formatPounds(row.revenue), one(row.share)]), onRow: (index) => { const category = c3.categories[index]; pushFinding({ title: category.name, summary: `${formatPounds(category.revenue)}, ${one(category.share)} of consumables.`, table: productTable(category.name, c3.products.filter((row) => row.category === category.name && row.revenue > 0).slice(0, 40)) }) } } })}>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={c3.categories.slice(0, 12)} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} />
                  <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={140} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Share", value: one(payload[0].payload.share) }, { name: "Revenue", value: formatPounds(payload[0].payload.revenue) }]} /> : null)} />
                  <Bar dataKey="share" fill={GOLD} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="All consumables" aside="First figure is January–September. Brackets are the full year. Change uses January–September." onClick={() => openFinding({ title: "All consumables", summary: `Ranked by ${productRank}. The first unit figure is January–September. The figure in brackets is the full year for 2024 and 2025. The percentage compares January–September 2026 with January–September 2024.`, table: productTable("All consumables", topProducts) })}>
            <div className="mb-3 flex flex-wrap gap-2">
              {([
                ["revenue", "Revenue"],
                ["units", "Units"],
                ["customers", "Customers"],
              ] as const).map(([key, label]) => (
                <button key={key} type="button" onClick={(event) => { event.stopPropagation(); setProductRank(key) }} className={`border px-3 py-1 text-[12px] ${productRank === key ? "border-[#968963] bg-[#F4F2EC] text-ink" : "border-line text-[#243044]"}`}>
                  Rank by {label}
                </button>
              ))}
            </div>
            <DataTable
              key={productRank}
              rows={topProducts}
              filename="creeds-consumables.csv"
              initialSort="rank"
              initialAscending
              searchText={(row) => `${row.name} ${row.code} ${row.category} ${row.trend} ${row.driver}`}
              columns={productColumns()}
              onRow={(row) => openFinding(productFinding(row))}
            />
            <p className="mt-3 text-[13px] leading-relaxed text-[#243044]">
              Best-selling by units is {c3.byUnits.name} ({Math.round(c3.byUnits.units).toLocaleString("en-GB")} units, {c3.byUnits.customers.toLocaleString("en-GB")} {c3.byUnits.customers === 1 ? "customer" : "customers"}). By reach, {c3.byReach.map((item) => `${item.name} (${item.customers.toLocaleString("en-GB")})`).join(" and ")}.
            </p>
          </Panel>
          <Panel title="Growing vs declining consumables" aside="Jan–Sep 2026 minus Jan–Sep 2024" onClick={() => openFinding({ title: "Growing and declining consumables", summary: "January–September 2026 revenue minus January–September 2024, for products where those two periods add up to at least £1,500.", table: productTable("Both ends", [...c3.growers, ...c3.decliners].map((item) => c3.products.find((row) => row.code === item.code)).filter((row): row is StoryProduct => Boolean(row))) })}>
            <div className="h-[420px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={[...c3.growers, ...c3.decliners].sort((a, b) => a.change - b.change)} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} horizontal={false} />
                  <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} />
                  <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={150} tickFormatter={(value) => short(String(value), 28)} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Change", value: formatPounds(payload[0].payload.change), color: payload[0].payload.change < 0 ? RED : GREEN }, { name: "Units 24 / 25 / 26", value: payload[0].payload.units.join(" / ") }, { name: "Driver", value: payload[0].payload.driver }]} /> : null)} />
                  <Bar dataKey="change" isAnimationActive={false} cursor="pointer" onClick={(data, _index, event) => { event.stopPropagation(); const row = c3.products.find((item) => item.code === data.payload.code); if (row) openFinding(productFinding(row)) }}>
                    {[...c3.growers, ...c3.decliners].sort((a, b) => a.change - b.change).map((row) => (
                      <Cell key={row.code} fill={row.change < 0 ? RED : GREEN} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Insight>{`Products do not decline on their own. Most of the big drops come from named accounts stopping. ${c4.bestName} is ${one(c4.bestShare)} of consumables revenue. Product trends are a customer-retention story.`}</Insight>
        </Chapter>

        <Chapter
          id="ch-4"
          title={`${c4.segments[0]?.customers.toLocaleString("en-GB") ?? "0"} core regulars bring in ${c4.total ? whole(c4.segments[0].revenue / c4.total) : "—"} of consumables sales`}
          lede={`${c4.customers.toLocaleString("en-GB")} customers bought consumables in the ${story.windowLabel}. ${c4.to80.toLocaleString("en-GB")} of them (${c4.customers ? one(c4.to80 / c4.customers) : "—"}) make 80% of the revenue. The engine is the core regulars: 6 or more invoices and £2,000 or more each.`}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label="Consumables customers" value={c4.customers.toLocaleString("en-GB")} lines={raise(c4.customers, (row) => row.custCount, [{ text: story.windowLabel, direction: "flat" }])} caption="Revenue above £0" onClick={() => openFinding({ title: "Consumables customers", summary: `${c4.customers.toLocaleString("en-GB")} customers with consumables revenue above £0 in the ${story.windowLabel}. ${c4.to80.toLocaleString("en-GB")} of them make 80% of the money.`, kpis: c4.segments.map((segment) => ({ label: segment.name, value: formatPounds(segment.revenue), note: `${segment.customers.toLocaleString("en-GB")} customers` })), table: { title: "Segments", headers: ["Segment", "Customers", "Revenue", "Middle order", "Gone quiet"], align: ["left", "right", "right", "right", "right"], rows: c4.segments.map((segment) => [segment.name, segment.customers.toLocaleString("en-GB"), formatPounds(segment.revenue), formatPounds(segment.medianAov), segment.quiet.toLocaleString("en-GB")]), onRow: (index) => pushFinding(segmentFinding(c4.segments[index].name)) } })} />
            <KpiCard label="Customers making 80%" value={`${c4.to80.toLocaleString("en-GB")} · ${c4.customers ? one(c4.to80 / c4.customers) : "—"}`} lines={raise(c4.to80, (row) => row.custTo80, [{ text: "Of customers", direction: "flat" }])} caption="Sorted by revenue" onClick={() => openFinding({ title: "Customers that make 80%", summary: `${c4.to80.toLocaleString("en-GB")} customers, ${c4.customers ? one(c4.to80 / c4.customers) : "—"} of the list, make 80% of consumables revenue.`, kpis: [{ label: "Customers", value: c4.to80.toLocaleString("en-GB"), note: "Largest first, until 80%" }, { label: "All customers", value: c4.customers.toLocaleString("en-GB"), note: story.windowLabel }, { label: "Their revenue", value: formatPounds(c4.roster.slice(0, c4.to80).reduce((sum, row) => sum + row.revenue, 0)), note: "About 80%" }, { label: "All consumables", value: formatPounds(c4.total), note: "Finance out unless ticked" }], table: { title: "Largest customers", headers: ["Customer", "£", "Invoices", "Segment"], align: ["left", "right", "right", "left"], rows: c4.roster.slice(0, c4.to80).map((row) => [row.name, formatPounds(row.revenue), row.orders.toLocaleString("en-GB"), row.segment]), onRow: (index) => pushFinding(customerFinding(c4.roster[index])) } })} />
            <KpiCard label="Top 20 share" value={one(c4.top20Share)} lines={raise(c4.top20Share, (row) => row.custTop20, [{ text: `Top 50 ${one(c4.top50Share)}`, direction: "flat" }])} caption="Of consumables revenue" onClick={() => openFinding({ title: "Top customers", summary: `The largest 20 are ${one(c4.top20Share)} of consumables. The largest 50 are ${one(c4.top50Share)}.`, kpis: [{ label: "Top 20", value: one(c4.top20Share), note: formatPounds(c4.roster.slice(0, 20).reduce((sum, row) => sum + row.revenue, 0)) }, { label: "Top 50", value: one(c4.top50Share), note: formatPounds(c4.roster.slice(0, 50).reduce((sum, row) => sum + row.revenue, 0)) }, { label: "All consumables", value: formatPounds(c4.total), note: `${c4.customers.toLocaleString("en-GB")} customers` }, { label: "Largest", value: c4.bestName, note: one(c4.bestShare) }], table: { title: "Top 50", headers: ["Customer", "£", "Invoices", "Segment"], align: ["left", "right", "right", "left"], rows: c4.roster.slice(0, 50).map((row) => [row.name, formatPounds(row.revenue), row.orders.toLocaleString("en-GB"), row.segment]), onRow: (index) => pushFinding(customerFinding(c4.roster[index])) } })} />
            <KpiCard label="One-invoice customers" value={`${c4.segments[3]?.customers.toLocaleString("en-GB") ?? "0"} · ${one(c4.oneShareCustomers)}`} lines={raise(c4.segments[3]?.customers ?? 0, (row) => row.oneCustomers, [{ text: `${one(c4.oneShareRevenue)} of revenue`, direction: "flat" }])} caption="Bought once" onClick={() => openFinding(segmentFinding("One-off"))} />
          </div>
          <Panel title="Who the customers are, by behaviour" onClick={() => openFinding({ title: "Customers by behaviour", summary: "Core regulars are 6 or more invoices and £2,000 or more. Regulars are 4 or more invoices and not already core. Click a segment for the names.", table: { title: "Segments", headers: ["Segment", "Customers", "Revenue", "Middle order", "Gone quiet"], align: ["left", "right", "right", "right", "right"], rows: c4.segments.map((segment) => [segment.name, segment.customers.toLocaleString("en-GB"), formatPounds(segment.revenue), formatPounds(segment.medianAov), segment.quiet.toLocaleString("en-GB")]), onRow: (index) => pushFinding(segmentFinding(c4.segments[index].name)) } })}>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={c4.segments.map((segment) => ({ name: segment.name, customers: c4.customers ? (segment.customers / c4.customers) * 100 : 0, revenue: c4.total ? (segment.revenue / c4.total) * 100 : 0, median: segment.medianAov, orders: segment.medianOrders }))} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="%" width={40} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Customers", value: `${Number(payload[0].payload.customers).toFixed(1)}%` }, { name: "Revenue", value: `${Number(payload[0].payload.revenue).toFixed(1)}%` }, { name: "Median order", value: formatPounds(payload[0].payload.median) }, { name: "Median invoices", value: String(payload[0].payload.orders) }]} /> : null)} />
                  <Legend />
                  <Bar dataKey="customers" name="% of customers" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(data, _index, event) => { event.stopPropagation(); openFinding(segmentFinding(String(data.payload.name))) }} />
                  <Bar dataKey="revenue" name="% of revenue" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(data, _index, event) => { event.stopPropagation(); openFinding(segmentFinding(String(data.payload.name))) }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-taupe">
                  <tr>
                    {["Segment", "Customers", "Revenue", "Median order", "Median invoices", "Gone quiet"].map((header) => (
                      <th key={header} className="px-2 py-1 font-medium">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c4.segments.map((segment) => (
                    <tr key={segment.name} className="cursor-pointer border-t border-line hover:bg-[#F4F2EC]" onClick={(event) => { event.stopPropagation(); openFinding(segmentFinding(segment.name)) }}>
                      <td className="px-2 py-1.5">{segment.name}</td>
                      <td className="px-2 py-1.5">{segment.customers.toLocaleString("en-GB")} · {c4.customers ? one(segment.customers / c4.customers) : "—"}</td>
                      <td className="px-2 py-1.5">{formatPounds(segment.revenue)} · {c4.total ? one(segment.revenue / c4.total) : "—"}</td>
                      <td className="px-2 py-1.5">{formatPounds(segment.medianAov)}</td>
                      <td className="px-2 py-1.5">{Number.isInteger(segment.medianOrders) ? segment.medianOrders.toLocaleString("en-GB") : segment.medianOrders.toFixed(1)}</td>
                      <td className="px-2 py-1.5">
                        <button type="button" className="underline decoration-[#D9CDB8] underline-offset-2" onClick={(event) => { event.stopPropagation(); openFinding(segmentFinding(segment.name)) }}>
                          {segment.quiet.toLocaleString("en-GB")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[12px] text-taupe">Core regulars are 6 or more invoices and £2,000 or more. Regulars are 4 or more invoices and not already core. Click a row for every customer in that group, then the ones who have gone quiet. Click a customer for the products they buy.</p>
          </Panel>
          <Panel title="Our best small-order customers and what they buy" aside="Click a name for the product list">
            <DataTable
              rows={c4.top}
              filename="creeds-best-customers.csv"
              initialSort="revenue"
              searchText={(row) => `${row.name} ${row.segment} ${row.topProducts} ${row.type}`}
              onRow={(row) => openCustomer(row)}
              columns={[
                { key: "rank", header: "Rank", sort: (row) => c4.top.indexOf(row) + 1, render: (row) => c4.top.indexOf(row) + 1 },
                { key: "name", header: "Customer", sort: (row) => row.name, render: (row) => (
                  <button type="button" className="text-left underline decoration-[#D9CDB8] underline-offset-2" onClick={() => openCustomer(row)}>
                    {row.name}
                    {row.multiSite && <span className="ml-2 text-[11px] uppercase tracking-wide text-taupe">Multi-site</span>}
                  </button>
                ) },
                { key: "segment", header: "Segment", sort: (row) => row.segment, render: (row) => row.segment },
                { key: "revenue", header: "£", align: "right", sort: (row) => row.revenue, render: (row) => formatPounds(row.revenue) },
                { key: "orders", header: "Invoices", align: "right", sort: (row) => row.orders, render: (row) => row.orders.toLocaleString("en-GB") },
                { key: "aov", header: "AOV", align: "right", sort: (row) => row.aov, render: (row) => formatPounds(row.aov) },
                { key: "activity", header: "Status", sort: (row) => row.activity, render: (row) => <span className={activityClass(row.activity)}>{activityText(row)}</span> },
                { key: "products", header: "Mainly buys", sort: (row) => row.topProducts, render: (row) => short(row.topProducts, 64) },
              ]}
            />
          </Panel>
          <Panel title="These customers buy these products" aside="Type is a keyword on the name. Click a cell for the products and the customers." onClick={() => openFinding({ title: "Customer types", summary: "The type is a keyword on the customer name. Each cell is that type's share of its own consumables spend. Click a cell for the products and the customers behind them.", table: { title: "Types", headers: ["Type", "Customers", "£", "Pattern"], align: ["left", "right", "right", "left"], wrapColumn: 3, rows: c4.types.map((row) => [row.type, row.customers.toLocaleString("en-GB"), formatPounds(row.revenue), row.pattern]), onRow: (index) => { const row = c4.types[index]; const people = c4.roster.filter((item) => item.type === row.type); pushFinding({ title: row.type, summary: row.pattern, table: { title: "Customers", headers: ["Customer", "£", "Invoices", "Segment"], align: ["left", "right", "right", "left"], rows: people.slice(0, 80).map((item) => [item.name, formatPounds(item.revenue), item.orders.toLocaleString("en-GB"), item.segment]), onRow: (rowIndex) => pushFinding(customerFinding(people[rowIndex])) } }) } } })}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-[12px]">
                <thead>
                  <tr>
                    <th className="px-2 py-1 text-left font-medium text-[#243044]">Type</th>
                    {c4.categories.map((category) => (
                      <th key={category} className="px-2 py-1 text-right font-medium text-taupe">{short(category, 18)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c4.heatmap.map((row) => (
                    <tr key={row.type} className="border-t border-line">
                      <th className="cursor-pointer px-2 py-1 text-left font-medium text-[#243044] hover:bg-[#F4F2EC]" onClick={(event) => { event.stopPropagation(); const people = c4.roster.filter((item) => item.type === row.type); const typed = c4.types.find((item) => item.type === row.type); openFinding({ title: row.type, summary: `${people.length.toLocaleString("en-GB")} customers tagged ${row.type}. ${typed?.pattern ?? ""}`, kpis: [{ label: "Customers", value: people.length.toLocaleString("en-GB"), note: "Keyword on the name" }, { label: "Revenue", value: formatPounds(people.reduce((sum, item) => sum + item.revenue, 0)), note: "Consumables" }], table: { title: "Customers", headers: ["Customer", "£", "Invoices", "Segment"], align: ["left", "right", "right", "left"], rows: people.slice(0, 80).map((item) => [item.name, formatPounds(item.revenue), item.orders.toLocaleString("en-GB"), item.segment]), onRow: (index) => pushFinding(customerFinding(people[index])) } }) }}>{row.type}</th>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.category}
                          className="cursor-pointer px-2 py-1 text-right hover:outline hover:outline-1 hover:outline-[#685F41]"
                          style={{ backgroundColor: `rgba(139, 126, 87, ${Math.min(0.85, cell.share)})` }}
                          onClick={(event) => {
                            event.stopPropagation()
                            const people = c4.roster.filter((item) => item.type === row.type)
                            const categoryByCode = new Map(c3.products.map((product) => [product.code, product.category]))
                            openFinding(cellFinding(
                              `${row.type} · ${cell.category}`,
                              `${one(cell.share)} of ${row.type} consumables spend is ${cell.category.toLowerCase()}.`,
                              people,
                              (item) => (categoryByCode.get(item.code) ?? "Other") === cell.category,
                            ))
                          }}
                        >
                          {cell.share ? `${Math.round(cell.share * 100)}%` : ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 space-y-1 text-[13px] text-[#243044]">
              {c4.types.map((row) => (
                <p key={row.type}>{row.type}: {row.customers.toLocaleString("en-GB")} customers, {formatCompact(row.revenue)}. {row.pattern}</p>
              ))}
            </div>
          </Panel>
          <Panel title="The same customers, split by product price" aside="List price. A consumable is under £1,000." onClick={() => openFinding({
            title: "Consumables by list price",
            summary: "Each product sits in a band by its list price, the same price that decides it is a consumable. The chart above is each customer type's share of its own spend. Click a cell for the products.",
            table: {
              title: "Price bands",
              headers: ["Band", "£", "Share", "Products"],
              align: ["left", "right", "right", "right"],
              rows: c4.priceSummary.map((row) => [row.band, formatPounds(row.revenue), one(row.share), row.products.toLocaleString("en-GB")]),
            },
          })}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-[12px]">
                <thead>
                  <tr>
                    <th className="px-2 py-1 text-left font-medium text-[#243044]">Type</th>
                    {c4.priceBands.map((band) => (
                      <th key={band} className="px-2 py-1 text-right font-medium text-taupe">{band}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c4.priceHeatmap.map((row) => (
                    <tr key={row.type} className="border-t border-line">
                      <th className="cursor-pointer px-2 py-1 text-left font-medium text-[#243044] hover:bg-[#F4F2EC]" onClick={(event) => { event.stopPropagation(); const people = c4.roster.filter((item) => item.type === row.type); const typed = c4.types.find((item) => item.type === row.type); openFinding({ title: row.type, summary: `${people.length.toLocaleString("en-GB")} customers tagged ${row.type}. ${typed?.pattern ?? ""}`, kpis: [{ label: "Customers", value: people.length.toLocaleString("en-GB"), note: "Keyword on the name" }, { label: "Revenue", value: formatPounds(people.reduce((sum, item) => sum + item.revenue, 0)), note: "Consumables" }], table: { title: "Customers", headers: ["Customer", "£", "Invoices", "Segment"], align: ["left", "right", "right", "left"], rows: people.slice(0, 80).map((item) => [item.name, formatPounds(item.revenue), item.orders.toLocaleString("en-GB"), item.segment]), onRow: (index) => pushFinding(customerFinding(people[index])) } }) }}>{row.type}</th>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.band}
                          className="cursor-pointer px-2 py-1 text-right hover:outline hover:outline-1 hover:outline-[#685F41]"
                          style={{ backgroundColor: `rgba(139, 126, 87, ${Math.min(0.85, cell.share)})` }}
                          onClick={(event) => {
                            event.stopPropagation()
                            const people = c4.roster.filter((item) => item.type === row.type)
                            openFinding(cellFinding(
                              `${row.type} · ${cell.band}`,
                              `${one(cell.share)} of ${row.type} consumables spend is on products listed at ${cell.band}.`,
                              people,
                              (item) => item.band === cell.band,
                              40,
                            ))
                          }}
                        >
                          {cell.share ? `${Math.round(cell.share * 100)}%` : ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 space-y-1 text-[13px] text-[#243044]">
              {c4.priceSummary.map((row) => (
                <p key={row.band}>{row.band}: {formatCompact(row.revenue)}, {one(row.share)} of consumables, {row.products.toLocaleString("en-GB")} products.</p>
              ))}
            </div>
          </Panel>
          <Insight>The best customer is a craft or wholesale bakery reordering proving baskets, rack covers, trays and piping bags. That profile is who to look for in new-customer marketing.</Insight>
        </Chapter>

        <Chapter
          id="ch-5"
          title={`${formatCompact(lost)} a year has walked away from customers who used to be good`}
          lede={`${c5.good.toLocaleString("en-GB")} customers were good in Oct 2024 – Sep 2025 (£1,000 or more, or 4 or more invoices), worth ${formatPounds(c5.goodRevenue)}. In the following 12 months ${c5.churned.length.toLocaleString("en-GB")} stopped completely and ${c5.halved.length.toLocaleString("en-GB")} more than halved their spend.`}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label="Good customers, prior 12 months" value={c5.good.toLocaleString("en-GB")} lines={[{ text: formatPounds(c5.goodRevenue), direction: "flat" }]} caption="£1,000 or 4 invoices" onClick={() => openFinding({ title: "Good customers", summary: `${c5.good.toLocaleString("en-GB")} customers spent £1,000 or more, or placed 4 or more invoices, in Oct 2024 – Sep 2025. Together that was ${formatPounds(c5.goodRevenue)}.`, kpis: [{ label: "Good customers", value: c5.good.toLocaleString("en-GB"), note: "Prior 12 months" }, { label: "Their spend", value: formatPounds(c5.goodRevenue), note: "Consumables" }, { label: "Held or grew", value: c5.held.toLocaleString("en-GB"), note: formatPounds(c5.heldRevenue) }, { label: "Stopped or halved", value: (c5.churned.length + c5.halved.length).toLocaleString("en-GB"), note: formatPounds(lost) }] })} />
            <KpiCard tone="red" label="Churned completely" value={c5.churned.length.toLocaleString("en-GB")} lines={[{ text: formatPounds(c5.churnedRevenue), direction: "down", good: "down" }]} caption="Nothing in the latest 12 months" onClick={() => openFinding({ title: "Customers who stopped", summary: `${c5.churned.length.toLocaleString("en-GB")} good customers bought nothing in Oct 2025 – Sep 2026. They had spent ${formatPounds(c5.churnedRevenue)} the year before.`, table: { title: "Largest first", headers: ["Customer", "Prior 12m", "Invoices", "Last order", "Bought"], align: ["left", "right", "right", "left", "left"], wrapColumn: 4, rows: c5.churned.map((row) => [row.name, formatPounds(row.prior), row.priorOrders.toLocaleString("en-GB"), row.lastDate, row.bought]), onRow: (index) => pushFinding(winFinding(c5.churned[index], "stopped")) } })} />
            <KpiCard tone="red" label="More than halved" value={c5.halved.length.toLocaleString("en-GB")} lines={[{ text: formatPounds(c5.halvedLoss), direction: "down", good: "down" }]} caption="Latest under half of prior" onClick={() => openFinding({ title: "Customers who more than halved", summary: `${c5.halved.length.toLocaleString("en-GB")} good customers still buy, but the latest 12 months are under half of the prior 12. The drop is ${formatPounds(c5.halvedLoss)}.`, table: { title: "Largest drop first", headers: ["Customer", "Prior", "Latest", "Drop", "Bought"], align: ["left", "right", "right", "right", "left"], wrapColumn: 4, rows: c5.halved.map((row) => [row.name, formatPounds(row.prior), formatPounds(row.latest), formatPounds(row.prior - row.latest), row.bought]), onRow: (index) => pushFinding(winFinding(c5.halved[index], "halved")) } })} />
            <KpiCard tone="red" label="Re-engagement pot" value={formatCompact(lost)} lines={[{ text: "A year, already known", direction: "down", good: "down" }]} caption="Stopped plus the drop" onClick={() => openFinding({ title: "Re-engagement pot", summary: `${formatPounds(c5.churnedRevenue)} from customers who stopped, plus ${formatPounds(c5.halvedLoss)} of spend that more than halved. Together ${formatPounds(lost)} a year from people who already knew Creeds.`, kpis: [{ label: "Stopped", value: formatPounds(c5.churnedRevenue), note: `${c5.churned.length.toLocaleString("en-GB")} customers` }, { label: "Halved, the drop", value: formatPounds(c5.halvedLoss), note: `${c5.halved.length.toLocaleString("en-GB")} customers` }, { label: "Together", value: formatPounds(lost), note: "A year" }, { label: "A third of it", value: formatCompact(lost / 3), note: "If a third came back" }] })} />
          </div>
          <Panel title="Where the good customers went" onClick={() => openFinding({ title: "Where the good customers went", summary: `${c5.good.toLocaleString("en-GB")} good customers in the prior 12 months. ${c5.held.toLocaleString("en-GB")} held or grew, ${c5.eased.toLocaleString("en-GB")} eased off, ${c5.halved.length.toLocaleString("en-GB")} more than halved, and ${c5.churned.length.toLocaleString("en-GB")} stopped.`, kpis: [{ label: "Held or grew", value: c5.held.toLocaleString("en-GB"), note: formatPounds(c5.heldRevenue) }, { label: "Eased", value: c5.eased.toLocaleString("en-GB"), note: formatPounds(c5.easedRevenue) }, { label: "More than halved", value: c5.halved.length.toLocaleString("en-GB"), note: formatPounds(c5.halvedLoss) }, { label: "Stopped", value: c5.churned.length.toLocaleString("en-GB"), note: formatPounds(c5.churnedRevenue) }] })}>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={[
                  { name: "Good customers", value: c5.good, money: c5.goodRevenue, fill: NAVY },
                  { name: "Same level or higher", value: c5.held, money: c5.heldRevenue, fill: GREEN },
                  { name: "Spending less, not halved", value: c5.eased, money: c5.easedRevenue, fill: GOLD },
                  { name: "More than halved", value: c5.halved.length, money: c5.halvedLoss, fill: RED },
                  { name: "Stopped", value: c5.churned.length, money: c5.churnedRevenue, fill: RED },
                ]} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={160} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Customers", value: Number(payload[0].payload.value).toLocaleString("en-GB") }, { name: "£", value: formatPounds(payload[0].payload.money) }]} /> : null)} />
                  <Bar dataKey="value" isAnimationActive={false}>
                    {[NAVY, GREEN, GOLD, RED, RED].map((fill, index) => (
                      <Cell key={fill + index} fill={fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Win-back list: good customers who stopped" onClick={() => openFinding({ title: "Customers who stopped", summary: `${c5.churned.length.toLocaleString("en-GB")} good customers, ${formatPounds(c5.churnedRevenue)} in the prior 12 months.`, table: { title: "Largest first", headers: ["Customer", "Prior 12m", "Invoices", "Last order"], align: ["left", "right", "right", "left"], rows: c5.churned.map((row) => [row.name, formatPounds(row.prior), row.priorOrders.toLocaleString("en-GB"), row.lastDate]), onRow: (index) => pushFinding(winFinding(c5.churned[index], "stopped")) } })}>
            <WinTable rows={c5.churned} filename="creeds-win-back.csv" mode="stopped" onOpen={(row) => openFinding(winFinding(row, "stopped"))} />
          </Panel>
          <Panel title="Still buying, but much less" onClick={() => openFinding({ title: "Still buying, but much less", summary: `${c5.halved.length.toLocaleString("en-GB")} customers, a drop of ${formatPounds(c5.halvedLoss)}.`, table: { title: "Largest drop first", headers: ["Customer", "Prior", "Latest", "Drop"], align: ["left", "right", "right", "right"], rows: c5.halved.map((row) => [row.name, formatPounds(row.prior), formatPounds(row.latest), formatPounds(row.prior - row.latest)]), onRow: (index) => pushFinding(winFinding(c5.halved[index], "halved")) } })}>
            <WinTable rows={c5.halved} filename="creeds-halved.csv" mode="halved" onOpen={(row) => openFinding(winFinding(row, "halved"))} />
          </Panel>
          <Insight>{`These customers already know Creeds and have a buying rhythm. Win back a third of the ${formatCompact(lost)} and that is about ${formatCompact(lost / 3)} a year, with no acquisition cost.`}</Insight>
        </Chapter>

        <Chapter
          id="ch-6"
          title="Ovens and mixers are the bulk of big orders, and machine buyers become better sundries customers"
          lede={`${c6.orders.toLocaleString("en-GB")} orders of £20,000 or more, worth ${formatPounds(c6.revenue)} (${formatPounds(c6.aov)} each), from ${c6.customers.toLocaleString("en-GB")} customers. Ovens and mixers are ${whole(c6.ovenMixerShare)} of that value. Of ${c6.cohort.toLocaleString("en-GB")} machine buyers with a year to follow up, ${c6.cohort ? whole(c6.orderedAgain / c6.cohort) : "—"} ordered again and ${c6.cohort ? whole(c6.boughtConsumables / c6.cohort) : "—"} bought consumables afterwards.`}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label="Big orders, whole period" value={`${c6.orders.toLocaleString("en-GB")} · ${formatCompact(c6.revenue)}`} lines={[{ text: `${formatPounds(c6.aov)} each`, direction: "flat" }]} caption={`${c6.customers.toLocaleString("en-GB")} customers`} onClick={() => openFinding({ title: "Big orders", summary: `${c6.orders.toLocaleString("en-GB")} invoices of £20,000 or more, from January 2024 to September 2026. ${formatPounds(c6.revenue)}, ${formatPounds(c6.aov)} each, from ${c6.customers.toLocaleString("en-GB")} customers.`, kpis: [{ label: "Orders", value: c6.orders.toLocaleString("en-GB"), note: "£20,000 or more" }, { label: "Value", value: formatPounds(c6.revenue), note: "Whole file" }, { label: "Average", value: formatPounds(c6.aov), note: "Value ÷ orders" }, { label: "Customers", value: c6.customers.toLocaleString("en-GB"), note: `${c6.coreAmongBig.toLocaleString("en-GB")} are core regulars` }], table: { title: "By machine type", headers: ["Type", "Orders", "£", "Share"], align: ["left", "right", "right", "right"], rows: c6.types.map((row) => [row.type, row.orders.toLocaleString("en-GB"), formatPounds(row.revenue), c6.revenue ? one(row.revenue / c6.revenue) : "—"]) } })} />
            <KpiCard label="Ovens + mixers" value={whole(c6.ovenMixerShare)} lines={[{ text: "Of big-order value", direction: "flat" }]} caption="By the main machine line" onClick={() => openFinding({ title: "Ovens and mixers", summary: `Ovens and mixers are ${whole(c6.ovenMixerShare)} of big-order value. The type comes from the highest-value machine line on the invoice.`, table: { title: "Every type", headers: ["Type", "Orders", "£", "Share"], align: ["left", "right", "right", "right"], rows: c6.types.map((row) => [row.type, row.orders.toLocaleString("en-GB"), formatPounds(row.revenue), c6.revenue ? one(row.revenue / c6.revenue) : "—"]) } })} />
            <KpiCard label="Ordered again" value={c6.cohort ? whole(c6.orderedAgain / c6.cohort) : "—"} lines={[{ text: `${c6.boughtConsumables.toLocaleString("en-GB")} bought consumables`, direction: "flat" }]} caption={`${c6.becameRegular.toLocaleString("en-GB")} placed 3 or more`} onClick={() => openFinding({ title: "What happens after a machine", summary: `${c6.cohort.toLocaleString("en-GB")} customers bought a machine by 30 September 2025 and had a year to come back. Finance-only accounts are left out.`, kpis: [{ label: "Machine buyers", value: c6.cohort.toLocaleString("en-GB"), note: "First machine by 30 Sep 2025" }, { label: "Ordered again", value: c6.cohort ? whole(c6.orderedAgain / c6.cohort) : "—", note: `${c6.orderedAgain.toLocaleString("en-GB")} customers` }, { label: "Bought consumables", value: c6.cohort ? whole(c6.boughtConsumables / c6.cohort) : "—", note: `${c6.boughtConsumables.toLocaleString("en-GB")} customers` }, { label: "Another machine", value: c6.cohort ? whole(c6.boughtAnother / c6.cohort) : "—", note: `${c6.boughtAnother.toLocaleString("en-GB")} customers` }] })} />
            <KpiCard label="Sundries after a machine" value={`${formatPounds(c6.medianBuyers)} vs ${formatPounds(c6.medianOthers)}`} lines={[{ text: `${multiple.toFixed(1)}× the other customers`, direction: "flat" }]} caption={`Median invoices ${c6.medianOrdersBuyers} vs ${c6.medianOrdersOthers}`} onClick={() => openFinding({ title: "Sundries after a machine", summary: `Among customers with consumables spend, the middle machine buyer spent ${formatPounds(c6.medianBuyers)} in the ${story.windowLabel}. The middle customer who never bought a machine spent ${formatPounds(c6.medianOthers)}. That is ${multiple.toFixed(1)}×.`, kpis: [{ label: "Machine buyers", value: formatPounds(c6.medianBuyers), note: `Median, ${c6.medianOrdersBuyers} invoices` }, { label: "Everyone else", value: formatPounds(c6.medianOthers), note: `Median, ${c6.medianOrdersOthers} invoices` }, { label: "Multiple", value: `${multiple.toFixed(1)}×`, note: "Machine buyers vs the rest" }, { label: "Never bought consumables", value: c6.noConsumables.toLocaleString("en-GB"), note: "Of the big-order customers" }] })} />
          </div>
          <Panel title="Big-order value by machine type" aside="Jan 2024 – Sep 2026" onClick={() => openFinding({ title: "Big orders by machine type", summary: "The type is the highest-value machine line on the invoice.", table: { title: "Types", headers: ["Type", "Orders", "£", "Share"], align: ["left", "right", "right", "right"], rows: c6.types.map((row) => [row.type, row.orders.toLocaleString("en-GB"), formatPounds(row.revenue), c6.revenue ? one(row.revenue / c6.revenue) : "—"]) } })}>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={c6.types} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} />
                  <YAxis type="category" dataKey="type" tick={axisTick} axisLine={false} tickLine={false} width={150} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.type)} rows={[{ name: "Value", value: formatPounds(payload[0].payload.revenue) }, { name: "Orders", value: String(payload[0].payload.orders) }, { name: "Share", value: formatShare(c6.revenue ? payload[0].payload.revenue / c6.revenue : null) }]} /> : null)} />
                  <Bar dataKey="revenue" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(data, _index, event) => { event.stopPropagation(); const row = c6.types.find((item) => item.type === data.payload.type); if (!row) return; openFinding({ title: row.type, summary: `${row.orders.toLocaleString("en-GB")} big orders, ${formatPounds(row.revenue)}, ${c6.revenue ? one(row.revenue / c6.revenue) : "—"} of big-order value.`, kpis: [{ label: "Orders", value: row.orders.toLocaleString("en-GB"), note: "£20,000 or more" }, { label: "Value", value: formatPounds(row.revenue), note: c6.revenue ? one(row.revenue / c6.revenue) : "—" }, { label: "Average", value: formatPounds(row.orders ? row.revenue / row.orders : 0), note: "Value ÷ orders" }, { label: "All big orders", value: formatPounds(c6.revenue), note: `${c6.orders.toLocaleString("en-GB")} orders` }] }) }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Growing vs declining machine types" aside="Jan–Sep, all machine lines" onClick={() => openFinding({ title: "Machine types, January–September", summary: "All machine lines, not only the £20,000 orders. Growing means each year is higher and 2026 is more than 10% above 2024.", table: { title: "Types", headers: ["Type", "2024", "2025", "2026", "Trend"], align: ["left", "right", "right", "right", "left"], rows: c6.trends.map((row) => [row.type, formatPounds(row.years[0]), formatPounds(row.years[1]), formatPounds(row.years[2]), row.trend]) } })}>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={c6.trends.map((row) => ({ ...row, y2024: row.years[0], y2025: row.years[1], y2026: row.years[2] }))} margin={{ top: 16, right: 8, left: 0, bottom: 24 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="type" tick={axisTick} interval={0} angle={-25} height={60} textAnchor="end" axisLine={false} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} width={58} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={`${payload[0].payload.type} · ${payload[0].payload.trend}`} rows={[{ name: "2024", value: formatPounds(payload[0].payload.years[0]) }, { name: "2025", value: formatPounds(payload[0].payload.years[1]) }, { name: "2026", value: formatPounds(payload[0].payload.years[2]) }]} /> : null)} />
                  <Legend />
                  <Bar dataKey="y2024" name="2024" fill={GREY} isAnimationActive={false} />
                  <Bar dataKey="y2025" name="2025" fill={GOLD} isAnimationActive={false} />
                  <Bar dataKey="y2026" name="2026" fill={NAVY} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#243044]">{c6.trends.map((row) => `${row.type} ${row.trend}`).join(" · ")}</p>
          </Panel>
          <Panel title="Top machine models" aside={`${c6.modelsTo80.toLocaleString("en-GB")} of ${c6.modelCount.toLocaleString("en-GB")} codes make 80%`} onClick={() => openFinding({ title: "Top machine models", summary: `${c6.modelsTo80.toLocaleString("en-GB")} of ${c6.modelCount.toLocaleString("en-GB")} machine codes with sales make 80% of machine revenue.`, table: { title: "Largest first", headers: ["Model", "Code", "£", "Units", "Invoices"], align: ["left", "left", "right", "right", "right"], rows: c6.models.map((row) => [row.name, row.code, formatPounds(row.revenue), Math.round(row.units).toLocaleString("en-GB"), row.invoices.toLocaleString("en-GB")]) } })}>
            <DataTable
              rows={c6.models}
              filename="creeds-machine-models.csv"
              initialSort="revenue"
              searchText={(row) => `${row.name} ${row.code}`}
              onRow={(row) => openFinding({ title: row.name, summary: `${row.code}. ${formatPounds(row.revenue)} across ${Math.round(row.units).toLocaleString("en-GB")} units on ${row.invoices.toLocaleString("en-GB")} invoices. The count is units, not invoices.`, kpis: [{ label: "Revenue", value: formatPounds(row.revenue), note: "Jan 2024 – Sep 2026" }, { label: "Units", value: Math.round(row.units).toLocaleString("en-GB"), note: "Quantity, credits included" }, { label: "Invoices", value: row.invoices.toLocaleString("en-GB"), note: "Distinct invoices" }, { label: "Codes to 80%", value: `${c6.modelsTo80.toLocaleString("en-GB")} of ${c6.modelCount.toLocaleString("en-GB")}`, note: "Machine codes with sales" }] })}
              columns={[
                { key: "name", header: "Model", sort: (row) => row.name, render: (row) => row.name },
                { key: "code", header: "Code", sort: (row) => row.code, render: (row) => row.code },
                { key: "revenue", header: "Revenue", align: "right", sort: (row) => row.revenue, render: (row) => formatPounds(row.revenue) },
                { key: "units", header: "Units", align: "right", sort: (row) => row.units, render: (row) => Math.round(row.units).toLocaleString("en-GB") },
              ]}
            />
          </Panel>
          <Panel title="What happens after a machine sale" aside={`${c6.cohort.toLocaleString("en-GB")} buyers, first machine by 30 Sep 2025`} onClick={() => openFinding({ title: "After the machine", summary: `${c6.cohort.toLocaleString("en-GB")} buyers whose first machine was on or before 30 September 2025. A later order has to be strictly after that date.`, kpis: [{ label: "Ordered again", value: c6.cohort ? whole(c6.orderedAgain / c6.cohort) : "—", note: `${c6.orderedAgain.toLocaleString("en-GB")} of ${c6.cohort.toLocaleString("en-GB")}` }, { label: "Bought consumables", value: c6.cohort ? whole(c6.boughtConsumables / c6.cohort) : "—", note: `${c6.boughtConsumables.toLocaleString("en-GB")} customers` }, { label: "3 or more invoices", value: c6.cohort ? whole(c6.becameRegular / c6.cohort) : "—", note: `${c6.becameRegular.toLocaleString("en-GB")} customers` }, { label: "Another machine", value: c6.cohort ? whole(c6.boughtAnother / c6.cohort) : "—", note: `${c6.boughtAnother.toLocaleString("en-GB")} customers` }] })}>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={[
                  { name: "Machine buyers", value: c6.cohort },
                  { name: "Ordered again", value: c6.orderedAgain },
                  { name: "Bought consumables", value: c6.boughtConsumables },
                  { name: "3+ consumables invoices", value: c6.becameRegular },
                  { name: "Bought another machine", value: c6.boughtAnother },
                ]} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                  <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={160} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Customers", value: `${Number(payload[0].value).toLocaleString("en-GB")} · ${c6.cohort ? one(Number(payload[0].value) / c6.cohort) : "—"}` }]} /> : null)} />
                  <Bar dataKey="value" fill={NAVY} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Big-order customers: did they become best customers?" onClick={() => openFinding({ title: "Big-order customers", summary: `${c6.coreAmongBig.toLocaleString("en-GB")} of ${c6.customers.toLocaleString("en-GB")} are core regulars. ${c6.noConsumables.toLocaleString("en-GB")} bought no consumables in the ${story.windowLabel}.`, table: { title: "Customers", headers: ["Customer", "Big orders", "Consumables", "Segment", "Type"], align: ["left", "right", "right", "left", "left"], rows: c6.bigCustomers.map((row) => [row.name, formatPounds(row.revenue), formatPounds(row.consumables), row.churned ? `${row.segment} · now churned` : row.segment, row.type]), onRow: (index) => pushFinding(bigCustomerFinding(c6.bigCustomers[index])) }})}>
            <DataTable
              rows={c6.bigCustomers}
              filename="creeds-big-order-customers.csv"
              initialSort="revenue"
              searchText={(row) => `${row.name} ${row.segment} ${row.type}`}
              onRow={(row) => openFinding(bigCustomerFinding(row))}
              columns={[
                { key: "name", header: "Customer", sort: (row) => row.name, render: (row) => row.name },
                { key: "revenue", header: "Big orders", align: "right", sort: (row) => row.revenue, render: (row) => `${formatPounds(row.revenue)} (${row.orders})` },
                { key: "first", header: "First big order", sort: (row) => row.firstDate, render: (row) => row.firstDate },
                { key: "consumables", header: "Consumables", align: "right", sort: (row) => row.consumables, render: (row) => formatPounds(row.consumables) },
                { key: "segment", header: "Segment", sort: (row) => row.segment, render: (row) => row.churned ? `${row.segment} · now churned` : row.segment },
                { key: "type", header: "Type", sort: (row) => row.type, render: (row) => row.type },
              ]}
            />
          </Panel>
          <Panel
            title="Cross-sell: products bought together"
            aside={`${crossSell.pairs.length.toLocaleString("en-GB")} pairs. Ranked by customers who bought both.`}
            onClick={() => {
              const common = crossSell.pairs.reduce<typeof crossSell.pairs[number] | undefined>((best, row) => (!best || row.both > best.both ? row : best), undefined)
              openFinding({
                title: "Cross-sell: products bought together",
                summary: "Each row is two products bought by the same customer. Bought both is how many customers bought the pair. Not yet is how many bought the first product and have not bought the offer. Also buy % is bought both divided by everyone who bought the first product. Opportunity £ is those remaining customers times what the others usually spend on the offer.",
                kpis: [
                  { label: "Pairs", value: crossSell.pairs.length.toLocaleString("en-GB"), note: "Ranked by bought both" },
                  { label: "Most common", value: common ? common.both.toLocaleString("en-GB") : "—", note: common ? common.offer : "No pair cleared the bar" },
                  { label: "Not yet", value: common ? common.notYet.toLocaleString("en-GB") : "—", note: common ? `Buy ${common.anchor} only` : "" },
                  { label: "Opportunity", value: common ? formatPounds(common.opportunity) : "—", note: common ? `${formatPounds(common.usual)} usual spend` : "" },
                ],
              })
            }}
          >
            <p className="mb-3 text-[13px] leading-relaxed text-[#243044]">They buy is the product a customer already has. Offer is the product those customers also buy. Bought both is how many customers bought the pair. Not yet is how many have not bought the offer. Also buy % is that pair as a share of everyone who bought the first product. Opportunity £ is the customers who have not bought it, times what the others usually spend.</p>
            <DataTable
              rows={crossSell.pairs}
              filename="creeds-cross-sell.csv"
              initialSort="both"
              searchText={(row) => `${row.anchor} ${row.anchorCode} ${row.offer} ${row.offerCode} ${row.anchorKind} ${row.offerKind} ${row.anchorCategory} ${row.offerCategory}`}
              onRow={(row) => {
                const lists = crossSell.people(row.anchorCode, row.offerCode)
                const bothRows = lists.both.slice(0, 80)
                const missingRows = lists.missing.slice(0, 80)
                openFinding({
                  title: row.offer,
                  summary: `${row.both.toLocaleString("en-GB")} customers bought ${row.anchor} and also bought this. ${row.notYet.toLocaleString("en-GB")} bought ${row.anchor} and have not. That is ${one(row.attach)} of the ${row.anchorCustomers.toLocaleString("en-GB")} customers who buy the first product. Opportunity ${formatPounds(row.opportunity)} if each of them spent the usual ${formatPounds(row.usual)}.`,
                  kpis: [
                    { label: "Bought both", value: row.both.toLocaleString("en-GB"), note: "Same customer" },
                    { label: "Also buy", value: one(row.attach), note: `${row.anchorCustomers.toLocaleString("en-GB")} bought the first product` },
                    { label: "Not yet", value: row.notYet.toLocaleString("en-GB"), note: "Have not bought the offer" },
                    { label: "Opportunity", value: formatPounds(row.opportunity), note: `${formatPounds(row.usual)} usual spend` },
                  ],
                  tables: [
                    {
                      title: `Bought both${lists.both.length > bothRows.length ? `, largest offer spend first, ${bothRows.length} of ${lists.both.length}` : ", largest offer spend first"}`,
                      headers: ["Customer", "They buy £", "Offer £", "When"],
                      align: ["left", "right", "right", "left"],
                      rows: bothRows.map((person) => [person.name, formatPounds(person.anchorNet), formatPounds(person.offerNet), person.when]),
                      onRow: (index) => {
                        const known = c4.roster.find((item) => item.account === bothRows[index].account)
                        if (known) pushFinding(customerFinding(known))
                      },
                    },
                    {
                      title: `Not yet${lists.missing.length > missingRows.length ? `, largest spend on the first product, ${missingRows.length} of ${lists.missing.length}` : ", largest spend on the first product"}`,
                      headers: ["Customer", "They already spend", "Offer"],
                      align: ["left", "right", "left"],
                      rows: missingRows.map((person) => [person.name, formatPounds(person.anchorNet), row.offer]),
                      onRow: (index) => {
                        const known = c4.roster.find((item) => item.account === missingRows[index].account)
                        if (known) pushFinding(customerFinding(known))
                      },
                    },
                  ],
                })
              }}
              columns={[
                { key: "anchor", header: "They buy", sort: (row) => row.anchor, render: (row) => <span className="block max-w-[280px]">{row.anchor}</span> },
                { key: "anchorCategory", header: "Their category", sort: (row) => row.anchorCategory, render: (row) => row.anchorCategory },
                { key: "offer", header: "Offer", sort: (row) => row.offer, render: (row) => <span className="block max-w-[280px]">{row.offer}</span> },
                { key: "offerCategory", header: "Offer category", sort: (row) => row.offerCategory, render: (row) => row.offerCategory },
                { key: "both", header: "Bought both", align: "right", sort: (row) => row.both, render: (row) => row.both.toLocaleString("en-GB") },
                { key: "notYet", header: "Not yet", align: "right", sort: (row) => row.notYet, render: (row) => row.notYet.toLocaleString("en-GB") },
                { key: "attach", header: "Also buy %", align: "right", sort: (row) => row.attach, render: (row) => one(row.attach) },
                { key: "opportunity", header: "Opportunity £", align: "right", sort: (row) => row.opportunity, render: (row) => formatPounds(row.opportunity) },
              ]}
            />
          </Panel>
          <Insight>{`${c6.coreAmongBig.toLocaleString("en-GB")} of ${c6.customers.toLocaleString("en-GB")} big-order customers are core regulars. ${c6.noConsumables.toLocaleString("en-GB")} bought no consumables in the ${story.windowLabel}, mostly finance companies and trade resellers. A bakery that buys a machine usually spends more on sundries afterwards (${multiple.toFixed(1)}× the median). The exceptions buy for someone else, so the end bakery never becomes a Creeds customer.`}</Insight>
        </Chapter>

        <Chapter id="ch-7" title="Two businesses, three moves." lede="Small orders are the steady base that is leaking. Big orders are the growth that can feed it.">
          <div className="grid gap-3 lg:grid-cols-3">
            <PlanCard
              title="Win back the customers we lost"
              who={`${c5.churned.length.toLocaleString("en-GB")} churned good customers and ${c5.halved.length.toLocaleString("en-GB")} who more than halved.`}
              why={`${formatCompact(lost)} a year from people who already knew Creeds. A third of that is about ${formatCompact(lost / 3)}.`}
              how="Call the list above, largest first. Offer the products already on their row. Time the reminder to the gap between their own orders."
              onClick={() => openFinding({ title: "Win back the customers we lost", summary: `${formatPounds(lost)} a year from ${c5.churned.length.toLocaleString("en-GB")} who stopped and ${c5.halved.length.toLocaleString("en-GB")} who more than halved.`, kpis: [{ label: "Stopped", value: formatPounds(c5.churnedRevenue), note: `${c5.churned.length.toLocaleString("en-GB")} customers` }, { label: "The drop", value: formatPounds(c5.halvedLoss), note: `${c5.halved.length.toLocaleString("en-GB")} customers` }, { label: "A third", value: formatCompact(lost / 3), note: "If a third came back" }], table: { title: "Largest accounts to call", headers: ["Customer", "Prior 12m", "Latest 12m", "Last order"], align: ["left", "right", "right", "left"], rows: [...c5.churned, ...c5.halved].sort((a, b) => b.prior - a.prior).slice(0, 40).map((row) => [row.name, formatPounds(row.prior), formatPounds(row.latest), row.lastDate]) } })}
            />
            <PlanCard
              title="Find more customers like the best ones"
              who={`Craft or wholesale bakeries. ${c4.segments[0]?.customers.toLocaleString("en-GB") ?? "0"} core regulars, buying the ${c3.to80.toLocaleString("en-GB")} products that make 80% of consumables.`}
              why={`Those regulars are ${c4.total ? whole(c4.segments[0].revenue / c4.total) : "—"} of consumables revenue. ${one(c4.oneShareCustomers)} of consumables customers ordered only once.`}
              how={`Lead the site and the ads with those ${c3.to80.toLocaleString("en-GB")} products, and ask a one-off buyer for a second order within 30 days. Watch ${c4.bestName} (${one(c4.bestShare)} of consumables) and the falling staples in the product list.`}
              onClick={() => openFinding(segmentFinding("Core regulars"))}
            />
            <PlanCard
              title="Sell the machine as the start of the account"
              who={`Ovens and mixers, ${whole(c6.ovenMixerShare)} of big-order value. Dividers and provers are the types moving up.`}
              why={`Machine buyers' median sundries spend is ${formatPounds(c6.medianBuyers)} against ${formatPounds(c6.medianOthers)}. ${whole(neverConsumables)} of the follow-up cohort never bought consumables afterwards.`}
              how="Put a sundries starter pack and a spares plan on every machine quote. Record the end bakery on reseller and finance-funded deals so they can be marketed to."
              onClick={() => openFinding({ title: "Sell the machine as the start of the account", summary: `Machine buyers' middle sundries spend is ${formatPounds(c6.medianBuyers)}, against ${formatPounds(c6.medianOthers)} for everyone else. ${whole(neverConsumables)} of the follow-up cohort never bought consumables afterwards.`, kpis: [{ label: "Ovens + mixers", value: whole(c6.ovenMixerShare), note: "Of big-order value" }, { label: "Median sundries", value: formatPounds(c6.medianBuyers), note: `vs ${formatPounds(c6.medianOthers)}` }, { label: "Bought consumables after", value: c6.cohort ? whole(c6.boughtConsumables / c6.cohort) : "—", note: `${c6.boughtConsumables.toLocaleString("en-GB")} of ${c6.cohort.toLocaleString("en-GB")}` }, { label: "Never did", value: whole(neverConsumables), note: "Of the follow-up cohort" }] })}
            />
          </div>
          <p className="font-serif text-[22px] leading-snug text-ink">Protect the base, then use the machines to grow it.</p>
        </Chapter>
      </div>
    </div>
  )
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <label className="text-[11px] uppercase tracking-[0.08em] text-taupe">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block min-w-[12.5rem] border border-line bg-paper px-2 py-1 text-[13px] normal-case tracking-normal text-ink">
        {options.map(([option, text]) => (
          <option key={option} value={option}>{text}</option>
        ))}
      </select>
    </label>
  )
}

function SideCard({ title, tone, side, totalOrders, totalRevenue, trend, changes = [], onClick }: { title: string; tone: string; side: { orders: number; revenue: number; aov: number; median: number; customers: number }; totalOrders: number; totalRevenue: number; trend: number[]; changes?: { label: string; revenue: number | null; orders: number | null }[]; onClick?: () => void }) {
  const rows: [string, string][] = [
    ["Orders", `${side.orders.toLocaleString("en-GB")} (${totalOrders ? one(side.orders / totalOrders) : "—"})`],
    ["Revenue", `${formatPounds(side.revenue)} (${totalRevenue ? one(side.revenue / totalRevenue) : "—"})`],
    ...changes.map((change) => [`vs ${change.label}`, `${signed(change.revenue)} revenue · ${signed(change.orders)} orders`] as [string, string]),
    ["Average order", formatPounds(side.aov)],
    ["Median order", formatPounds(side.median)],
    ["Customers", side.customers.toLocaleString("en-GB")],
    ["Jan–Sep average", trend.map((value) => formatPounds(value)).join(" / ")],
  ]
  return (
    <article onClick={onClick} className={`border border-line border-t-[3px] bg-paper px-4 py-3 ${onClick ? "cursor-pointer hover:bg-[#F4F2EC]" : ""}`} style={{ borderTopColor: tone }}>
      <h3 className="font-serif text-[20px] text-ink">{title}</h3>
      <dl className="mt-2 space-y-1 text-[13px]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-taupe">{label}</dt>
            <dd className="text-right text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

function productColumns() {
  return [
    { key: "rank", header: "Rank", sort: (row: StoryProduct & { rank: number }) => row.rank, render: (row: StoryProduct & { rank: number }) => row.rank },
    { key: "code", header: "Code", sort: (row: StoryProduct & { rank: number }) => row.code, render: (row: StoryProduct & { rank: number }) => row.code },
    { key: "name", header: "Product", sort: (row: StoryProduct & { rank: number }) => row.name, render: (row: StoryProduct & { rank: number }) => row.name },
    { key: "category", header: "Category", sort: (row: StoryProduct & { rank: number }) => row.category, render: (row: StoryProduct & { rank: number }) => row.category },
    { key: "revenue", header: "Revenue", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => row.revenue, render: (row: StoryProduct & { rank: number }) => formatPounds(row.revenue) },
    { key: "customers", header: "Customers", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => row.customers, render: (row: StoryProduct & { rank: number }) => row.customers.toLocaleString("en-GB") },
    { key: "u24", header: "Units 2024", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => row.units[0], csv: (row: StoryProduct & { rank: number }) => `${row.units[0]} (${row.fullUnits[0]})`, render: (row: StoryProduct & { rank: number }) => `${row.units[0].toLocaleString("en-GB")} (${row.fullUnits[0].toLocaleString("en-GB")})` },
    { key: "u25", header: "Units 2025", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => row.units[1], csv: (row: StoryProduct & { rank: number }) => `${row.units[1]} (${row.fullUnits[1]})`, render: (row: StoryProduct & { rank: number }) => `${row.units[1].toLocaleString("en-GB")} (${row.fullUnits[1].toLocaleString("en-GB")})` },
    { key: "u26", header: "Units 2026", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => row.units[2], render: (row: StoryProduct & { rank: number }) => row.units[2].toLocaleString("en-GB") },
    { key: "change", header: "Change", align: "right" as const, sort: (row: StoryProduct & { rank: number }) => unitChange(row.units) ?? Number.NEGATIVE_INFINITY, render: (row: StoryProduct & { rank: number }) => {
      const change = unitChange(row.units)
      const text = change == null ? "—" : Number.isFinite(change) ? formatSignedNumber(change) : "New"
      const tone = change == null || !Number.isFinite(change) || change === 0 ? "text-taupe" : change > 0 ? "text-up" : "text-down"
      return <span className={tone}>{text}{row.singleCustomer ? " · 1 customer" : ""}</span>
    } },
    { key: "driver", header: "Driver", sort: (row: StoryProduct & { rank: number }) => row.driver, render: (row: StoryProduct & { rank: number }) => short(row.driver, 48) },
  ]
}

function WinTable({ rows, filename, mode, onOpen }: { rows: WinRow[]; filename: string; mode: "stopped" | "halved"; onOpen?: (row: WinRow) => void }) {
  return (
    <DataTable
      rows={rows}
      filename={filename}
      initialSort="prior"
      searchText={(row) => `${row.name} ${row.bought}`}
      onRow={onOpen ? (row) => onOpen(row) : undefined}
      columns={[
        { key: "name", header: "Customer", sort: (row) => row.name, render: (row) => row.name },
        { key: "prior", header: "Prior 12m", align: "right", sort: (row) => row.prior, render: (row) => formatPounds(row.prior) },
        ...(mode === "halved"
          ? [
              { key: "latest", header: "Latest 12m", align: "right" as const, sort: (row: WinRow) => row.latest, render: (row: WinRow) => formatPounds(row.latest) },
              { key: "change", header: "Change", align: "right" as const, sort: (row: WinRow) => row.latest - row.prior, render: (row: WinRow) => formatPounds(row.latest - row.prior) },
              { key: "left", header: "Still spending", align: "right" as const, sort: (row: WinRow) => (row.prior ? row.latest / row.prior : 0), render: (row: WinRow) => one(row.prior ? row.latest / row.prior : 0) },
              { key: "orders", header: "Invoices", align: "right" as const, sort: (row: WinRow) => row.priorOrders, render: (row: WinRow) => `${row.priorOrders} → ${row.latestOrders}` },
              { key: "bought", header: "What they bought", sort: (row: WinRow) => row.bought, render: (row: WinRow) => short(row.bought, 56) },
            ]
          : [
              { key: "orders", header: "Prior invoices", align: "right" as const, sort: (row: WinRow) => row.priorOrders, render: (row: WinRow) => row.priorOrders.toLocaleString("en-GB") },
              { key: "last", header: "Last order", sort: (row: WinRow) => row.lastDate, render: (row: WinRow) => row.lastDate },
              { key: "quiet", header: "Days quiet", align: "right" as const, sort: (row: WinRow) => daysQuiet(row.lastDate), render: (row: WinRow) => daysQuiet(row.lastDate).toLocaleString("en-GB") },
              { key: "bought", header: "What they bought", sort: (row: WinRow) => row.bought, render: (row: WinRow) => short(row.bought, 56) },
            ]),
      ]}
    />
  )
}

function PlanCard({ title, who, why, how, onClick }: { title: string; who: string; why: string; how: string; onClick?: () => void }) {
  return (
    <article onClick={onClick} className={`flex flex-col gap-3 border border-line bg-paper px-4 py-4 ${onClick ? "cursor-pointer hover:bg-[#F4F2EC]" : ""}`}>
      <h3 className="font-serif text-[22px] leading-snug text-ink">{title}</h3>
      <p className="text-[13px] leading-relaxed text-[#243044]"><span className="font-medium">Who. </span>{who}</p>
      <p className="text-[13px] leading-relaxed text-[#243044]"><span className="font-medium">Why. </span>{why}</p>
      <p className="text-[13px] leading-relaxed text-[#243044]"><span className="font-medium">How. </span>{how}</p>
    </article>
  )
}
