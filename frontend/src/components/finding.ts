import { inFocusPeriod, orderedAgain, type BigInvoiceRow, type BridgeCustomer, type BridgeProduct, type BridgeStepId, type DashboardModel, type LapsedRow, type MachineBuyer, type ProductRow } from "../data/sales"
import { formatCompact, formatPounds, formatRate, formatShare, pctChange } from "../lib/money"
import { GOLD, NAVY, signed } from "./widgets"

export type FindingKpi = { label: string; value: string; note: string; onClick?: () => void }
export type FindingBars = { title: string; points: { label: string; value: number; color?: string }[]; money?: boolean; interval?: 0 | "preserveStartEnd" }
export type FindingLines = { title: string; points: { label: string; a: number; b?: number }[]; aName: string; bName?: string; kind?: "money" | "percent" | "number" }
export type FindingTable = { title: string; headers: string[]; rows: string[][]; wrapColumn?: number; align?: ("left" | "right")[]; onRow?: (index: number) => void; sort?: { column: number; descending: boolean; onSort: (column: number) => void } }
export type Finding = {
  title: string
  summary: string
  kpis?: FindingKpi[]
  bars?: FindingBars[]
  lines?: FindingLines[]
  tables?: FindingTable[]
  table?: FindingTable
  choices?: { value: string; options: { id: string; label: string }[]; onPick: (id: string) => void }
  selectors?: { label: string; value: string; options: { id: string; label: string }[]; onPick: (id: string) => void }[]
  range?: { label: string; from: string; to: string; options: { id: string; label: string }[]; presets: { id: string; label: string; from: string; to: string }[]; onChange: (from: string, to: string) => void }
}

function orderedAgainLabel(row: BigInvoiceRow): string {
  const state = orderedAgain(row)
  if (state === "yes") return "Yes"
  if (state === "no") return "No"
  if (state === "soon") return "Too soon"
  return "—"
}

function formatUnits(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return rounded.toLocaleString("en-GB", { maximumFractionDigits: 1 })
}

function yearOf(model: DashboardModel, year: number) {
  return model.years.find((item) => item.year === year)
}

function matchedMonths(model: DashboardModel): string {
  return model.throughMonth >= 12 ? "January–December" : "January–September"
}

function shareOf(total: number, part: number): string {
  return formatShare(total ? part / total : null)
}

export function ordersFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const previous = model.baseYear
  const source = model.overall ? null : current
  return {
    title: "Orders and average order value",
    summary: `An order is an invoice whose lines add up to more than zero. Credit notes are not orders. Average order value is net sales divided by that count. Everyday orders are the same invoices under £20,000. The years below are ${matchedMonths(model)} on both sides.`,
    kpis: model.overall
      ? [
          { label: "Orders", value: model.period.orders.toLocaleString("en-GB"), note: model.span },
          { label: "Average order", value: formatPounds(model.period.aov), note: "Net sales ÷ orders" },
          { label: "Everyday orders", value: model.period.everydayOrders.toLocaleString("en-GB"), note: "Invoices under £20k" },
          { label: "Everyday average", value: formatPounds(model.period.everydayAov), note: "Those invoices only" },
        ]
      : [
          { label: `${current.year} orders`, value: current.orders.toLocaleString("en-GB"), note: model.monthsLabel },
          { label: `vs ${previous.year}`, value: signed(pctChange(current.orders, previous.orders)), note: `${previous.orders.toLocaleString("en-GB")} orders` },
          { label: "Average order", value: formatPounds(current.aov), note: `${signed(pctChange(current.aov, previous.aov))} vs ${previous.year}` },
          { label: "Everyday average", value: formatPounds(current.everydayAov), note: `${current.everydayOrders.toLocaleString("en-GB")} invoices under £20k` },
        ],
    table: {
      title: `${matchedMonths(model)}, matched`,
      headers: ["Year", "Net sales", "Orders", "Average order", "Everyday orders", "Everyday average"],
      align: ["left", "right", "right", "right", "right", "right"],
      rows: model.years.map((year) => [
        String(year.year),
        formatPounds(year.total),
        year.orders.toLocaleString("en-GB"),
        formatPounds(year.aov),
        year.everydayOrders.toLocaleString("en-GB"),
        formatPounds(year.everydayAov),
      ]),
    },
    bars: source
      ? [{ title: `Orders, ${matchedMonths(model)}`, money: false, points: model.years.map((year) => ({ label: String(year.year), value: year.orders, color: year.year === current.year ? GOLD : NAVY })) }]
      : undefined,
  }
}

export function netSalesFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const previous = model.baseYear
  return {
    title: model.overall ? `Net sales, ${model.span}` : `Net sales, ${model.monthsLabel} ${current.year}`,
    summary: model.overall ? "Every invoice from January 2024 through September 2026, including October–December." : "Headline sales, including invoices of £20,000 or more.",
    kpis: model.overall
      ? [
          { label: "Whole period", value: formatPounds(model.period.total), note: model.span },
          { label: "Run-rate", value: formatPounds(model.period.runRate), note: "Invoices under £20k" },
          { label: "Big invoices", value: formatPounds(model.period.big), note: `${model.period.bigCount} big invoices` },
          { label: "Jan–Sep 2026", value: formatPounds(current.total), note: "Latest nine months" },
        ]
      : [
          { label: `${current.year} net sales`, value: formatPounds(current.total), note: model.monthsLabel },
          { label: `vs ${previous.year}`, value: signed(pctChange(current.total, previous.total)), note: formatPounds(previous.total) },
          { label: "Run-rate", value: formatPounds(current.runRate), note: "Invoices under £20k" },
          { label: "Big invoices", value: formatPounds(current.big), note: `${current.bigCount} big invoices` },
        ],
    bars: [{ title: `${model.monthsLabel} net sales`, money: true, points: model.years.map((year) => ({ label: String(year.year), value: year.total })) }],
    table: {
      title: "What sits inside the headline",
      headers: ["Year", "Net sales", "Orders", "Average order", "Run-rate", "Big share"],
      rows: model.years.map((year) => [String(year.year), formatPounds(year.total), year.orders.toLocaleString("en-GB"), formatPounds(year.aov), formatPounds(year.runRate), shareOf(year.total, year.big)]),
    },
  }
}

export function runRateFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const previous = model.baseYear
  const base = model.year2024
  return {
    title: model.overall ? `Run-rate, ${model.span}` : "Run-rate sales",
    summary: "Everyday sales after invoices of £20,000 or more are taken out.",
    kpis: model.overall
      ? [
          { label: "Whole period", value: formatPounds(model.period.runRate), note: model.span },
          { label: "Jan–Sep 2026", value: formatPounds(current.runRate), note: formatPounds(current.total) + " headline" },
          { label: "Jan–Sep 2025", value: formatPounds(yearOf(model, 2025)?.runRate ?? 0), note: formatPounds(yearOf(model, 2025)?.total ?? 0) + " headline" },
          { label: "Jan–Sep 2024", value: formatPounds(base.runRate), note: formatPounds(base.total) + " headline" },
        ]
      : [
          { label: `${current.year} run-rate`, value: formatPounds(current.runRate), note: model.monthsLabel },
          { label: `vs ${previous.year}`, value: signed(pctChange(current.runRate, previous.runRate)), note: formatPounds(previous.runRate) },
          { label: "vs 2024", value: signed(pctChange(current.runRate, base.runRate)), note: formatPounds(base.runRate) },
          { label: "Share of headline", value: shareOf(current.total, current.runRate), note: "The rest is big deals" },
        ],
    bars: [{ title: "Run-rate by year", money: true, points: model.years.map((year) => ({ label: String(year.year), value: year.runRate })) }],
    lines: [{ title: "Run-rate against the headline", aName: "Run-rate", bName: "Headline", points: model.years.map((year) => ({ label: String(year.year), a: year.runRate, b: year.total })) }],
  }
}

export function rollingFinding(model: DashboardModel): Finding {
  return {
    title: "Sundries, rolling 12 months",
    summary: "The repeat base, with finance houses left out. The peak is the highest 12-month window.",
    kpis: [
      { label: "Latest", value: formatPounds(model.endRolling), note: "12 months to Sep 2026" },
      { label: "Peak", value: formatPounds(model.peakRolling), note: model.peakLabel },
      { label: "Vs peak", value: signed(pctChange(model.endRolling, model.peakRolling)), note: "Negative is a smaller base" },
      { label: "Prior window", value: formatPounds(model.prior12), note: "Oct 2024 – Sep 2025" },
    ],
    lines: [{ title: "Rolling 12-month sundries", aName: "Sundries", points: model.rolling.map((point) => ({ label: point.label, a: point.value })) }],
    table: {
      title: "Recent windows",
      headers: ["Window ending", "Sundries", "Vs peak"],
      rows: model.rolling.slice(-8).map((point) => [point.label, formatPounds(point.value), point.vsPeak == null ? "—" : `${point.vsPeak.toFixed(1)}%`]),
    },
  }
}

export function activeCustomersFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const previous = model.baseYear
  return {
    title: model.overall ? `Active sundries customers, ${model.span}` : "Active sundries customers",
    summary: model.overall ? "Distinct accounts that bought sundries at any point from January 2024 through September 2026. Finance houses are excluded." : `Distinct accounts buying sundries in ${matchedMonths(model)}. Finance houses are excluded.`,
    kpis: model.overall
      ? [
          { label: "Whole period", value: model.period.customers.toLocaleString("en-GB"), note: model.span },
          { label: "Jan–Sep 2026", value: current.customers.toLocaleString("en-GB"), note: "Latest nine months" },
          { label: "Jan–Sep 2025", value: (yearOf(model, 2025)?.customers ?? 0).toLocaleString("en-GB"), note: "Same months" },
          { label: "Jan–Sep 2024", value: model.year2024.customers.toLocaleString("en-GB"), note: "Same months" },
        ]
      : [
          { label: String(current.year), value: current.customers.toLocaleString("en-GB"), note: model.monthsLabel },
          { label: `vs ${previous.year}`, value: signed(pctChange(current.customers, previous.customers)), note: previous.customers.toLocaleString("en-GB") },
          { label: "Orders per customer", value: current.ordersPerCustomer.toFixed(2), note: `${previous.year} ${previous.ordersPerCustomer.toFixed(2)}` },
          { label: "Spend per customer", value: formatPounds(current.spendPerCustomer), note: `${previous.year} ${formatPounds(previous.spendPerCustomer)}` },
        ],
    bars: [{ title: "Active customers", points: model.activeCustomers.map((row) => ({ label: String(row.year), value: row.customers })) }],
    table: {
      title: "Customers, orders and spend",
      headers: ["Year", "Customers", "Orders each", "Spend each", "Sundries"],
      rows: model.years.map((year) => [String(year.year), year.customers.toLocaleString("en-GB"), year.ordersPerCustomer.toFixed(2), formatPounds(year.spendPerCustomer), formatPounds(year.consumables)]),
    },
  }
}

export function lapsedListFinding(model: DashboardModel): Finding {
  const top = model.lapsed.slice(0, 12)
  return {
    title: "Lapsed regulars",
    summary: "Accounts with a buying rhythm that have gone quiet. Value is sundries over the last 24 months, divided by two.",
    kpis: [
      { label: "Accounts", value: model.lapsed.length.toLocaleString("en-GB"), note: "Still on the list" },
      { label: "Value a year", value: formatCompact(model.lapsedValue), note: "If they bought as before" },
      { label: "Largest", value: formatCompact(top[0]?.valuePerYear ?? 0), note: top[0]?.name ?? "—" },
      { label: "Median silence", value: `${top.length ? top[Math.floor(top.length / 2)].silentDays : 0} days`, note: "Among the largest names" },
    ],
    bars: [{ title: "Largest quiet accounts", money: true, points: top.slice(0, 8).map((row) => ({ label: row.name.split(" ").slice(0, 2).join(" "), value: row.valuePerYear })) }],
    table: {
      title: "Who to call first",
      headers: ["Customer", "Last order", "Days silent", "Orders", "Value / year"],
      rows: top.map((row) => [row.name, row.lastDate, String(row.silentDays), String(row.orders), formatPounds(row.valuePerYear)]),
    },
  }
}

export function lapsedRowFinding(model: DashboardModel, row: LapsedRow): Finding {
  const rank = model.lapsed.findIndex((item) => item.accountRef === row.accountRef) + 1
  return {
    title: row.name,
    summary: `${row.accountRef} has a regular order pattern and has been silent longer than usual.${row.usuallyBuys ? ` They usually buy ${row.usuallyBuys}.` : ""}`,
    kpis: [
      { label: "Value a year", value: formatPounds(row.valuePerYear), note: `Rank ${rank} of ${model.lapsed.length}` },
      { label: "Orders on file", value: String(row.orders), note: "Sundries order dates" },
      { label: "Days silent", value: String(row.silentDays), note: `Usual gap ${row.gapDays} days` },
      { label: "Overdue", value: `${row.overdue.toFixed(1)}×`, note: "Silence ÷ usual gap" },
    ],
    bars: [{ title: "Silence against the usual gap", points: [{ label: "Usual gap", value: row.gapDays }, { label: "Days silent", value: row.silentDays }] }],
    tables: [
      {
        title: `All ${row.products.length} products, with how often they reordered`,
        headers: ["Product", "Units", "Orders", "Units at once", "Revenue", "Usual interval", "Last ordered"],
        wrapColumn: 0,
        align: ["left", "right", "right", "right", "right", "right", "right"],
        rows: row.products.map((product) => [
          product.name,
          formatUnits(product.units),
          String(product.orders),
          formatUnits(product.unitsAtOnce),
          formatPounds(product.revenue),
          product.intervalDays == null ? "Once" : `${product.intervalDays} days`,
          product.lastDate,
        ]),
      },
      {
        title: `${row.history.length} previous orders, newest first`,
        headers: ["Date", "Ordered", "Amount"],
        wrapColumn: 1,
        align: ["left", "left", "right"],
        rows: row.history.map((order) => [order.date, order.items || "—", formatPounds(order.net)]),
      },
    ],
  }
}

export function attachFinding(model: DashboardModel): Finding {
  const missed = model.attach.buyers - model.attach.hits
  return {
    title: "Machine buyers who reorder sundries",
    summary: "A buyer is attached when sundries are ordered in the 12 months after the first machine.",
    kpis: [
      { label: "Attach rate", value: formatRate(model.attach.rate), note: `${model.attach.hits} of ${model.attach.buyers}` },
      { label: "Not attached", value: missed.toLocaleString("en-GB"), note: "No sundries in the next year" },
      { label: "Spend if attached", value: formatPounds(model.attach.averageSpend), note: "Average, next 12 months" },
      { label: "Upside at 75%", value: formatCompact(model.attach.upsideAt75), note: `${model.attach.perYear.toFixed(0)} buyers a year` },
    ],
    bars: [
      {
        title: "Buyers and those who came back",
        points: [
          { label: "Machine buyers", value: model.attach.buyers },
          { label: "Ordered sundries", value: model.attach.hits },
        ],
      },
    ],
    table: {
      title: "Largest machines with no sundries follow-up",
      headers: ["Customer", "Machine", "Machine £", "Days since"],
      rows: model.buyers
        .filter((buyer) => !buyer.attached)
        .sort((a, b) => b.machineNet - a.machineNet)
        .slice(0, 12)
        .map((buyer) => [buyer.name, buyer.machine, formatPounds(buyer.machineNet), String(buyer.daysSince)]),
    },
  }
}

export function yearBarFinding(model: DashboardModel, year: number): Finding {
  const point = model.chartYears.find((item) => item.year === year) ?? yearOf(model, year)
  if (!point) return bigDealsFinding(model)
  const prior = model.chartYears.find((item) => item.year === year - 1)
  const invoices = model.bigInvoices
    .filter((row) => Number(row.date.slice(0, 4)) === year)
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
  const span = year >= 2026 ? `January–September ${year}` : `Full year ${year}`
  return {
    title: span,
    summary: `This is the ${year} bar only. Gold is everyday sales, invoices under £20,000. Dark blue, stacked on top, is ${point.bigCount} invoices of £20,000 or more.`,
    kpis: [
      { label: "The whole bar", value: formatPounds(point.total), note: "Gold plus dark blue" },
      { label: "Gold · run-rate", value: formatPounds(point.runRate), note: prior ? `${signed(pctChange(point.runRate, prior.runRate))} vs ${prior.year}` : "Invoices under £20k" },
      { label: "Dark blue · big invoices", value: formatPounds(point.big), note: `${point.bigCount} invoices` },
      { label: "Big share of this bar", value: shareOf(point.total, point.big), note: prior ? `${prior.year} was ${shareOf(prior.total, prior.big)}` : "Of the headline" },
    ],
    bars: [
      {
        title: `What the ${year} bar is made of`,
        money: true,
        points: [
          { label: "Run-rate", value: point.runRate, color: GOLD },
          { label: "Big invoices", value: point.big, color: NAVY },
        ],
      },
      {
        title: "The same bar in the other years",
        money: true,
        points: model.chartYears.map((item) => ({ label: item.year >= 2026 ? `${item.year} to Sep` : String(item.year), value: item.total, color: item.year === year ? NAVY : GOLD })),
      },
    ],
    table: {
      title: invoices.length ? `The ${invoices.length} invoices in the dark blue part of ${year}` : `No invoice of £20,000 or more in ${year}`,
      headers: ["Date", "Customer", "Main item", "Invoice £", "Came back"],
      rows: invoices.map((row) => [row.date, row.customer, row.mainItem || "—", formatPounds(row.net), orderedAgainLabel(row)]),
    },
  }
}

export function bigDealsFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const rows = model.bigInvoices.filter((row) => inFocusPeriod(row.date, model.focus, model.overall, model.throughMonth)).sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
  const periodLabel = model.overall ? model.span : `${model.monthsLabel} ${current.year}`
  return {
    title: model.overall ? `Big invoices, ${model.span}` : "Big invoices and the run-rate",
    summary: `Invoices of £20,000 or more in ${periodLabel}.`,
    kpis: model.overall
      ? [
          { label: "Whole period", value: formatPounds(model.period.total), note: model.span },
          { label: "Run-rate", value: formatPounds(model.period.runRate), note: "Under £20k" },
          { label: "Big invoices", value: formatPounds(model.period.big), note: `${model.period.bigCount} big invoices` },
          { label: "Big share", value: shareOf(model.period.total, model.period.big), note: "Of the whole register" },
        ]
      : [
          { label: `${current.year} headline`, value: formatPounds(current.total), note: model.monthsLabel },
          { label: "Run-rate", value: formatPounds(current.runRate), note: "Under £20k" },
          { label: "Big invoices", value: formatPounds(current.big), note: `${current.bigCount} big invoices` },
          { label: "Big share", value: shareOf(current.total, current.big), note: `2025 ${shareOf(yearOf(model, 2025)?.total ?? 0, yearOf(model, 2025)?.big ?? 0)}` },
        ],
    bars: [{ title: periodLabel, money: true, points: rows.map((row) => ({ label: row.customer.split(" ").slice(0, 3).join(" "), value: row.net })) }],
    table: {
      title: `${rows.length} invoices · ${periodLabel}`,
      headers: ["Date", "Customer", "Main item", "Invoice £", "Came back"],
      rows: rows.map((row) => [row.date, row.customer, row.mainItem || "—", formatPounds(row.net), orderedAgainLabel(row)]),
    },
  }
}

export function monthlyPeaksFinding(model: DashboardModel): Finding {
  const peak = [...model.monthly].sort((a, b) => b.runRate + b.big - (a.runRate + a.big))[0]
  return {
    title: "Monthly sales",
    summary: "Each month split into everyday sales and invoices of £20,000 or more.",
    kpis: [
      { label: "Busiest month", value: peak?.label ?? "—", note: peak ? formatPounds(peak.runRate + peak.big) : "" },
      { label: "Of which big deals", value: peak ? formatPounds(peak.big) : "—", note: peak?.bigDetail || "No £20k invoice" },
      { label: `${model.focus} run-rate`, value: formatPounds(model.focusYear.runRate), note: model.monthsLabel },
      { label: "Big deals", value: String(model.focusYear.bigCount), note: formatPounds(model.focusYear.big) },
    ],
    lines: [{ title: "Under £20k and the 3-month average", aName: "Under £20k", bName: "3-month average", points: model.monthly.map((month) => ({ label: month.label, a: month.runRate, b: month.average ?? undefined })) }],
    table: {
      title: "Every month",
      headers: ["Month", "Under £20k", "£20k and over", "Total"],
      rows: model.monthly.map((month) => [month.label, formatPounds(month.runRate), formatPounds(month.big), formatPounds(month.runRate + month.big)]),
    },
  }
}

export function customerChangeFinding(model: DashboardModel): Finding {
  const gains = model.customerChange.filter((row) => row.kind === "gain")
  const falls = model.customerChange.filter((row) => row.kind === "fall")
  return {
    title: "Customer change",
    summary: `${model.monthsLabel} ${model.focus} against ${model.monthsLabel} ${model.base}. Named rows are the largest gains and falls.`,
    kpis: [
      { label: "Largest gain", value: formatCompact(gains[0]?.change ?? 0), note: gains[0]?.name ?? "—" },
      { label: "Largest fall", value: formatCompact(falls[0]?.change ?? 0), note: falls[0]?.name ?? "—" },
      { label: "Named gains", value: String(gains.length), note: formatPounds(gains.reduce((sum, row) => sum + row.change, 0)) },
      { label: "Named falls", value: String(falls.length), note: formatPounds(falls.reduce((sum, row) => sum + row.change, 0)) },
    ],
    bars: [{ title: "Change by customer", money: true, points: model.customerChange.filter((row) => row.kind !== "other").map((row) => ({ label: row.name.split(" ").slice(0, 2).join(" "), value: row.change })) }],
    table: {
      title: "Before, after, and the change",
      headers: ["Customer", model.base.toString(), model.focus.toString(), "Change"],
      rows: model.customerChange.map((row) => [row.name, formatPounds(row.before), formatPounds(row.after), formatPounds(row.change)]),
    },
  }
}

export function quarterFinding(model: DashboardModel): Finding {
  const q4_24 = model.quarters.find((row) => row.label === "2024 Q4")
  const q4_25 = model.quarters.find((row) => row.label === "2025 Q4")
  return {
    title: "Quarterly sales",
    summary: "Q4 is highlighted because it cannot be assumed from the first nine months.",
    kpis: [
      { label: "Q4 2024", value: formatCompact(q4_24?.total ?? 0), note: `Big ${formatPounds(q4_24?.big ?? 0)}` },
      { label: "Q4 2025", value: formatCompact(q4_25?.total ?? 0), note: `Big ${formatPounds(q4_25?.big ?? 0)}` },
      { label: "Q4 gap", value: formatCompact(model.q4Gap), note: "2024 minus 2025" },
      { label: "Quarters shown", value: String(model.quarters.length), note: "2026 Q4 is not in yet" },
    ],
    bars: [{ title: "Quarter totals", money: true, points: model.quarters.map((row) => ({ label: row.label, value: row.total })) }],
    table: {
      title: "Every quarter",
      headers: ["Quarter", "Under £20k", "Big invoices", "Total"],
      rows: model.quarters.map((row) => [row.label, formatPounds(row.runRate), formatPounds(row.big), formatPounds(row.total)]),
    },
  }
}

export function concentrationFinding(model: DashboardModel): Finding {
  const current = model.focusYear
  const base = model.year2024
  return {
    title: "Customer concentration",
    summary: model.throughMonth >= 12 ? "January–December of 2024 and 2025, on the chart and on the cards." : "The chart is the full year for 2024 and 2025. 2026 is January–September. The cards stay on the same nine months so the comparison is like for like.",
    kpis: [
      { label: `${current.year} largest`, value: formatShare(current.top1Share), note: current.top1Name },
      { label: `${current.year} top 10`, value: formatShare(current.top10Share), note: model.monthsLabel },
      { label: "2024 largest", value: formatShare(base.top1Share), note: base.top1Name },
      { label: "2024 top 10", value: formatShare(base.top10Share), note: model.monthsLabel },
    ],
    lines: [{ title: "Share of sales", aName: "Largest", bName: "Top 10", kind: "percent", points: model.chartYears.map((year) => ({ label: year.year >= 2026 ? `${year.year} to Sep` : String(year.year), a: (year.top1Share ?? 0) * 100, b: (year.top10Share ?? 0) * 100 })) }],
    table: {
      title: "By year",
      headers: ["Year", "Largest customer", "Their share", "Top 10 share"],
      rows: model.chartYears.map((year) => [year.year >= 2026 ? `${year.year} to Sep` : String(year.year), year.top1Name, formatShare(year.top1Share), formatShare(year.top10Share)]),
    },
  }
}

export function bigInvoiceRowFinding(model: DashboardModel, row: BigInvoiceRow): Finding {
  const same = model.bigInvoices.filter((item) => item.accountRef === row.accountRef)
  return {
    title: row.customer,
    summary: `Invoice ${row.invoiceNumber} on ${row.date}. A big invoice is one whose lines sum to £20,000 or more.`,
    kpis: [
      { label: "Invoice", value: formatPounds(row.net), note: row.invoiceNumber },
      { label: "Date", value: row.date, note: row.net < 0 ? "Cancellation" : row.finance ? "Finance-funded" : "Direct" },
      { label: "Ordered again", value: orderedAgainLabel(row), note: "Within a year of this invoice" },
      { label: "Invoices since", value: row.ordersNextYear == null ? "—" : String(row.ordersNextYear), note: "Later invoices from this account" },
    ],
    bars: [{ title: "This account's big invoices", money: true, points: same.map((item) => ({ label: item.date, value: item.net })) }],
    tables: [
      {
        title: "Big invoices only",
        headers: ["Date", "Invoice", "Main item", "£"],
        align: ["left", "left", "left", "right"],
        wrapColumn: 2,
        rows: same.map((item) => [item.date, item.invoiceNumber, item.mainItem || "—", formatPounds(item.net)]),
      },
      {
        title: "Products bought, most first",
        headers: ["Rank", "Product", "Units bought", "Invoices", "£"],
        align: ["right", "left", "right", "right", "right"],
        wrapColumn: 1,
        rows: (model.accountProducts.get(row.accountRef) ?? []).map((item) => [
          String(item.rank),
          item.name,
          formatUnits(item.units),
          String(item.invoices),
          formatPounds(item.net),
        ]),
      },
    ],
  }
}

function bridgeGroup(model: DashboardModel, id: BridgeStepId): BridgeCustomer[] {
  const picked = model.bridgeCustomers.filter((row) => {
    if (id === "prior") return row.prior > 0
    if (id === "latest") return row.latest > 0
    if (id === "lost") return row.prior > 0 && row.latest <= 0
    if (id === "down") return row.prior > 0 && row.latest > 0 && row.latest < row.prior
    if (id === "up") return row.prior > 0 && row.latest > 0 && row.latest >= row.prior
    if (id === "new") return row.prior <= 0 && row.latest > 0
    return row.prior <= 0 && row.latest <= 0
  })
  return picked.sort((a, b) => (id === "down" ? a.delta - b.delta : (id === "latest" || id === "new" ? b.latest - a.latest : id === "up" ? b.delta - a.delta : b.prior - a.prior)))
}

function productTable(title: string, products: BridgeProduct[], total: number): FindingTable {
  const valueRank = new Map([...products].sort((a, b) => b.net - a.net || b.units - a.units).map((item, index) => [item, index + 1]))
  const rows = [...products].sort((a, b) => b.units - a.units || b.net - a.net)
  return {
    title,
    headers: ["Units rank", "Product", "Units", "£", "Value rank", "Invoices", "Share", "Last bought"],
    align: ["right", "left", "right", "right", "right", "right", "right", "left"],
    wrapColumn: 1,
    rows: rows.map((item, index) => [
      String(index + 1),
      item.name,
      formatUnits(item.units),
      formatPounds(item.net),
      String(valueRank.get(item) ?? "—"),
      String(item.invoices),
      formatShare(total ? item.net / total : null),
      item.lastDate,
    ]),
  }
}

export function bridgeSegmentFinding(model: DashboardModel, id: BridgeStepId, openCustomer: (accountRef: string) => void): Finding {
  const step = model.bridge.find((item) => item.id === id)
  const rows = bridgeGroup(model, id)
  return {
    title: step?.name ?? "Customers",
    summary: `${model.bridgePriorLabel} compared with ${model.bridgeLatestLabel}. Sundries only, finance houses excluded. Click a customer for what they bought in ${model.bridgePriorLabel}.`,
    kpis: [
      { label: "Customers", value: rows.length.toLocaleString("en-GB"), note: step?.name ?? "" },
      { label: model.bridgePriorLabel, value: formatPounds(rows.reduce((total, row) => total + row.prior, 0)), note: "Invoice value" },
      { label: model.bridgeLatestLabel, value: formatPounds(rows.reduce((total, row) => total + row.latest, 0)), note: "Invoice value" },
      { label: "Change", value: formatPounds(rows.reduce((total, row) => total + row.delta, 0)), note: "Later minus earlier" },
    ],
    tables: [
      {
        title: "Customers in this bar",
        headers: ["Customer", model.bridgePriorLabel, model.bridgeLatestLabel, "Change", "Invoices earlier", "Invoices later", "Units earlier", "Units later"],
        align: ["left", "right", "right", "right", "right", "right", "right", "right"],
        wrapColumn: 0,
        onRow: (index) => openCustomer(rows[index].accountRef),
        rows: rows.map((row) => [row.name, formatPounds(row.prior), formatPounds(row.latest), formatPounds(row.delta), String(row.priorInvoices), String(row.latestInvoices), formatUnits(row.priorUnits), formatUnits(row.latestUnits)]),
      },
    ],
  }
}

export function bridgeCustomerFinding(model: DashboardModel, accountRef: string): Finding {
  const customer = model.bridgeCustomers.find((row) => row.accountRef === accountRef)
  const prior = model.bridgePriorProducts.get(accountRef) ?? []
  const latest = model.bridgeLatestProducts.get(accountRef) ?? []
  const name = customer?.name ?? accountRef
  return {
    title: name,
    summary: `${model.bridgePriorLabel}: ${formatPounds(customer?.prior ?? 0)}. ${model.bridgeLatestLabel}: ${formatPounds(customer?.latest ?? 0)}. Products are ranked by units, with a separate rank by value.`,
    kpis: [
      { label: model.bridgePriorLabel, value: formatPounds(customer?.prior ?? 0), note: `${customer?.priorInvoices ?? 0} invoices` },
      { label: model.bridgeLatestLabel, value: formatPounds(customer?.latest ?? 0), note: `${customer?.latestInvoices ?? 0} invoices` },
      { label: "Change", value: formatPounds(customer?.delta ?? 0), note: "Later minus earlier" },
      { label: "Units earlier", value: formatUnits(customer?.priorUnits ?? 0), note: `${formatUnits(customer?.latestUnits ?? 0)} later` },
    ],
    tables: [
      productTable(`Bought in ${model.bridgePriorLabel}`, prior, customer?.prior ?? 0),
      productTable(`Bought in ${model.bridgeLatestLabel}`, latest, customer?.latest ?? 0),
    ],
  }
}

export function bridgeFinding(model: DashboardModel): Finding {
  return {
    title: "Customer bridge",
    summary: `Sundries, finance houses excluded. ${model.bridgePriorLabel} against ${model.bridgeLatestLabel}.`,
    kpis: [
      { label: model.bridgePriorLabel, value: formatPounds(model.prior12), note: "Starting point" },
      { label: "Lost", value: formatPounds(model.lostValue), note: `${model.lostCustomers.toLocaleString("en-GB")} customers` },
      { label: "Won", value: formatPounds(model.wonValue), note: `${model.wonCustomers.toLocaleString("en-GB")} customers` },
      { label: model.bridgeLatestLabel, value: formatPounds(model.latest12), note: signed(pctChange(model.latest12, model.prior12)) },
    ],
    bars: [{ title: "Pounds at each step", money: true, points: model.bridge.map((step) => ({ label: step.name, value: step.kind === "total" ? step.delta : step.delta })) }],
    table: {
      title: "The bridge",
      headers: ["Step", "Customers", "£"],
      rows: model.bridge.map((step) => [step.name, step.customers.toLocaleString("en-GB"), formatPounds(step.kind === "total" ? step.delta : step.delta)]),
    },
  }
}

export function basketFinding(model: DashboardModel): Finding {
  return {
    title: "Fewer customers, same basket",
    summary: `Orders and spend per sundries customer, ${matchedMonths(model)} of each year. Finance houses are excluded.`,
    kpis: [
      { label: `${model.focus} customers`, value: model.focusYear.customers.toLocaleString("en-GB"), note: model.monthsLabel },
      { label: "Orders each", value: model.focusYear.ordersPerCustomer.toFixed(2), note: `2024 ${model.year2024.ordersPerCustomer.toFixed(2)}` },
      { label: "Spend each", value: formatPounds(model.focusYear.spendPerCustomer), note: `2024 ${formatPounds(model.year2024.spendPerCustomer)}` },
      { label: "Sundries", value: formatPounds(model.focusYear.consumables), note: signed(pctChange(model.focusYear.consumables, model.year2024.consumables)) + " vs 2024" },
    ],
    bars: [{ title: "Spend per customer", money: true, points: model.years.map((year) => ({ label: `${model.monthsLabel} ${year.year}`, value: year.spendPerCustomer })) }],
    table: {
      title: "The basket did not shrink",
      headers: ["Year", "Customers", "Orders each", "Spend each"],
      rows: model.years.map((year) => [`${model.monthsLabel} ${year.year}`, year.customers.toLocaleString("en-GB"), year.ordersPerCustomer.toFixed(2), formatPounds(year.spendPerCustomer)]),
    },
  }
}

export function newCustomersFinding(model: DashboardModel): Finding {
  const first = model.newCustomers[0]
  const last = model.newCustomers[model.newCustomers.length - 1]
  return {
    title: "New-customer intake",
    summary: "First positive sundries order, by quarter, from 2024 Q3. Finance houses are excluded.",
    kpis: [
      { label: "First quarter shown", value: String(first?.count ?? 0), note: first?.label ?? "—" },
      { label: "Latest quarter", value: String(last?.count ?? 0), note: last?.label ?? "—" },
      { label: "Quarters", value: String(model.newCustomers.length), note: "From 2024 Q3" },
      { label: "Won, last 12 months", value: model.wonCustomers.toLocaleString("en-GB"), note: formatPounds(model.wonValue) },
    ],
    bars: [{ title: "New customers by quarter", points: model.newCustomers.map((row) => ({ label: row.label, value: row.count })) }],
    table: {
      title: "Intake",
      headers: ["Quarter", "New customers"],
      rows: model.newCustomers.map((row) => [row.label, row.count.toLocaleString("en-GB")]),
    },
  }
}

export function priceIndexFinding(model: DashboardModel): Finding {
  const focus = model.priceIndex.find((point) => point.year === model.focus)
  const base = model.priceIndex.find((point) => point.year === model.base)
  return {
    title: "Price indexes",
    summary: `Top sundries sold in each year shown. ${matchedMonths(model)} only, so the months match. ${model.monthsLabel} ${model.base} is 100. List is the median unit price. Realised is net divided by quantity.`,
    kpis: [
      { label: `List, ${model.focus}`, value: focus?.list?.toFixed(1) ?? "—", note: `${model.monthsLabel} ${model.base} = 100` },
      { label: `Realised, ${model.focus}`, value: focus?.realised?.toFixed(1) ?? "—", note: "Net ÷ quantity" },
      { label: `List, ${model.base}`, value: base?.list?.toFixed(1) ?? "—", note: "Baseline" },
      { label: `Within 1% of ${model.base}`, value: formatShare(model.listUnchangedShare), note: `List price, ${model.monthsLabel} ${model.focus}` },
    ],
    table: {
      title: `Index by year, ${matchedMonths(model)}`,
      headers: ["Year", "List", "Realised", "Discount"],
      rows: model.priceIndex.map((point) => {
        const discount = model.discounts.find((item) => item.year === point.year)
        return [`${model.monthsLabel} ${point.year}`, point.list?.toFixed(1) ?? "—", point.realised?.toFixed(1) ?? "—", formatRate(discount?.rate ?? null)]
      }),
    },
  }
}

export function priceVolumeFinding(model: DashboardModel): Finding {
  const risky = model.products.filter((row) => (row.listChange ?? 0) > 0.05 && (row.unitsChange ?? 0) < -0.2).sort((a, b) => (a.unitsChange ?? 0) - (b.unitsChange ?? 0))
  const top = [...model.products].sort((a, b) => b.revenue - a.revenue).slice(0, 10)
  return {
    title: "Price against volume",
    summary: `Each point is a sundries product sold in ${model.monthsLabel} ${model.base} and ${model.monthsLabel} ${model.focus}. Red is a list rise above 5% with units down more than 20%.`,
    kpis: [
      { label: "Products", value: String(model.products.length), note: "Sold in each year shown" },
      { label: "Volume at risk", value: String(risky.length), note: "Price up, units down hard" },
      { label: "Largest risk", value: risky[0] ? `${((risky[0].unitsChange ?? 0) * 100).toFixed(0)}%` : "—", note: risky[0]?.description ?? "None" },
      { label: "Their revenue", value: formatCompact(risky.reduce((sum, row) => sum + row.revenue, 0)), note: "Across the risk set" },
    ],
    bars: [{ title: "Unit change, largest products", points: top.map((row) => ({ label: row.code, value: (row.unitsChange ?? 0) * 100 })) }],
    table: {
      title: "Where volume fell hardest",
      headers: ["Code", "Description", "List change", "Units change", "Revenue"],
      rows: [...model.products]
        .sort((a, b) => (a.unitsChange ?? 0) - (b.unitsChange ?? 0))
        .slice(0, 12)
        .map((row) => [row.code, row.description, pct(row.listChange), pct(row.unitsChange), formatPounds(row.revenue)]),
    },
  }
}

export function productRowFinding(model: DashboardModel, row: ProductRow): Finding {
  const years = model.priceIndex.map((point) => point.year)
  return {
    title: row.description,
    summary: `${row.code}. ${row.kind}. ${matchedMonths(model)} of each year. List price is the median unit price. Realised price is net divided by quantity. Change is ${model.focus} against ${model.base}.`,
    kpis: [
      { label: "Revenue", value: formatPounds(row.revenue), note: "In this view" },
      { label: "List change", value: pct(row.listChange), note: `${model.monthsLabel} ${model.focus} vs ${model.base}` },
      { label: "Realised change", value: pct(row.realisedChange), note: "Net ÷ quantity" },
      { label: "Units change", value: pct(row.unitsChange), note: `${Math.round(row.units[model.base] ?? 0).toLocaleString("en-GB")} → ${Math.round(row.units[model.focus] ?? 0).toLocaleString("en-GB")}` },
    ],
    bars: [{ title: `Units, ${model.monthsLabel}`, points: years.map((year) => ({ label: String(year), value: row.units[year] ?? 0 })) }],
    table: {
      title: "Price and units by year",
      headers: ["Year", "List £", "Realised £", "Units"],
      rows: years.map((year) => [`${model.monthsLabel} ${year}`, moneyOrDash(row.list[year]), moneyOrDash(row.realised[year]), Math.round(row.units[year] ?? 0).toLocaleString("en-GB")]),
    },
  }
}

export function discountFinding(model: DashboardModel): Finding {
  return {
    title: "Discount off list",
    summary: `${matchedMonths(model)} of each year in the period. One minus net amount divided by quantity times unit price, on sundries with a positive quantity.`,
    kpis: model.discounts.map((item) => ({ label: String(item.year), value: formatRate(item.rate), note: model.monthsLabel })).concat(
      model.discounts.length < 4 ? [{ label: "Products", value: String(model.products.length), note: "In the price set" }] : [],
    ).slice(0, 4),
    bars: [{ title: "Discount rate", points: model.discounts.map((item) => ({ label: String(item.year), value: (item.rate ?? 0) * 100 })) }],
    table: {
      title: "By year",
      headers: ["Year", "Discount"],
      rows: model.discounts.map((item) => [String(item.year), formatRate(item.rate)]),
    },
  }
}

export function buyerRowFinding(model: DashboardModel, row: MachineBuyer): Finding {
  return {
    title: row.name,
    summary: row.attached
      ? "This buyer ordered sundries within a year of the machine."
      : `This buyer has not ordered sundries since the machine. The list is what other buyers of ${row.companionScope === "type" ? "this type of machine" : "the same machine"} ordered in that year, ranked by units.`,
    kpis: [
      { label: "Machine", value: formatPounds(row.machineNet), note: row.machine },
      { label: "First machine", value: row.firstDate, note: `${row.daysSince} days ago` },
      { label: "Sundries after", value: formatPounds(row.spendAfter), note: row.attached ? "Within 12 months" : "None in the window" },
      { label: "Most bought with it", value: row.companion ? formatUnits(row.companionUnits) : "—", note: row.companion || "No companion yet" },
    ],
    bars: [{ title: "This machine against a typical sundries follow-up", money: true, points: [{ label: "Machine", value: row.machineNet }, { label: "Sundries after", value: row.spendAfter }, { label: "Typical follow-up", value: model.attach.averageSpend }] }],
    tables: [
      {
        title: "This buyer",
        headers: ["Field", "Value"],
        rows: [
          ["Account", row.accountRef],
          ["Machine", row.machine],
          ["Date", row.firstDate],
          ["Machine £", formatPounds(row.machineNet)],
          ["Days since", String(row.daysSince)],
        ],
      },
      {
        title: row.companions.length ? (row.companionScope === "type" ? "Sundries bought with this type of machine, most units first" : "Sundries bought with this machine, most units first") : "No sundries have been bought with this machine",
        headers: ["Units rank", "Product", "Units", "Invoices", "£"],
        align: ["right", "left", "right", "right", "right"],
        wrapColumn: 1,
        rows: row.companions.map((item, index) => [String(index + 1), item.name, formatUnits(item.units), String(item.invoices), formatPounds(item.net)]),
      },
    ],
  }
}

export function financeFinding(model: DashboardModel): Finding {
  const full2024 = model.financeFull.find((item) => item.year === 2024)?.full ?? 0
  return {
    title: "Finance-house sales",
    summary: "If any invoice on an account is a finance house, the whole account is treated as one. The end bakery is not on the invoice.",
    kpis: [
      { label: `${model.monthsLabel} ${model.focus}`, value: formatPounds(model.focusYear.finance), note: model.throughMonth >= 12 ? "All 12 months" : "Year to date" },
      { label: "2024 full year", value: formatPounds(full2024), note: "All 12 months" },
      { label: "2025 full year", value: formatPounds(model.financeFull.find((item) => item.year === 2025)?.full ?? 0), note: "All 12 months" },
      { label: model.throughMonth >= 12 ? `Jan–Dec ${model.base}` : "2026 full year so far", value: model.throughMonth >= 12 ? formatPounds(model.baseYear.finance) : formatPounds(model.financeFull.find((item) => item.year === 2026)?.full ?? 0), note: model.throughMonth >= 12 ? "All 12 months" : "Nine months only" },
    ],
    bars: [{ title: model.throughMonth >= 12 ? "January–December finance sales" : "Full-year finance sales", money: true, points: model.financeFull.map((row) => ({ label: String(row.year), value: row.full })) }],
    table: {
      title: model.throughMonth >= 12 ? "January–December" : "Full year and January–September",
      headers: ["Year", "Full year", model.throughMonth >= 12 ? "Jan–Dec" : "Jan–Sep"],
      rows: model.financeFull.map((row) => [String(row.year), formatPounds(row.full), formatPounds(row.ytd)]),
    },
  }
}

export function equipmentMixFinding(model: DashboardModel): Finding {
  const latest = model.equipmentMix.filter((item) => item.year === model.focus).sort((a, b) => b.value - a.value)
  const total = latest.reduce((sum, item) => sum + item.value, 0)
  return {
    title: "Equipment mix",
    summary: "Types come from keywords in the description. There is no category field, so this is approximate.",
    kpis: [
      { label: model.focus >= 2026 ? `${model.focus} to Sep` : `Full year ${model.focus}`, value: formatPounds(model.equipmentMix.filter((item) => item.year === model.focus).reduce((sum, item) => sum + item.value, 0)), note: "All equipment in the year" },
      { label: "Largest type", value: formatCompact(latest[0]?.value ?? 0), note: latest[0]?.category ?? "—" },
      { label: "Its share", value: shareOf(total, latest[0]?.value ?? 0), note: "Of this year's equipment" },
      { label: "Types", value: String(model.equipmentCategories.length), note: "Keyword groups" },
    ],
    bars: [{ title: model.focus >= 2026 ? `${model.focus} to September` : `Full year ${model.focus}`, money: true, points: latest.map((item) => ({ label: item.category, value: item.value })) }],
    table: {
      title: "By year",
      headers: ["Type", "2024", "2025", "2026"],
      rows: model.equipmentCategories.map((category) => [
        category,
        formatPounds(model.equipmentMix.find((item) => item.year === 2024 && item.category === category)?.value ?? 0),
        formatPounds(model.equipmentMix.find((item) => item.year === 2025 && item.category === category)?.value ?? 0),
        formatPounds(model.equipmentMix.find((item) => item.year === 2026 && item.category === category)?.value ?? 0),
      ]),
    },
  }
}

export function supplierFinding(model: DashboardModel): Finding {
  const top = model.suppliers[0]
  return {
    title: "Supplier share of equipment",
    summary: "Brand keywords in the description, January 2024 to September 2026. Names that do not match a brand stay in Other.",
    kpis: [
      { label: "Largest named share", value: formatShare(top?.share ?? null), note: top?.name ?? "—" },
      { label: "Their sales", value: formatPounds(top?.value ?? 0), note: "Whole window" },
      { label: "Suppliers shown", value: String(model.suppliers.length), note: "Including Other" },
      { label: "Other", value: formatShare(model.suppliers.find((item) => item.name === "Other")?.share ?? null), note: "No brand keyword" },
    ],
    bars: [{ title: "Share of equipment sales", points: model.suppliers.map((item) => ({ label: item.name, value: item.share * 100 })) }],
    table: {
      title: "Brands",
      headers: ["Supplier", "Sales", "Share"],
      rows: model.suppliers.map((item) => [item.name, formatPounds(item.value), formatShare(item.share)]),
    },
  }
}

export function creditFinding(model: DashboardModel): Finding {
  return {
    title: "Credit notes",
    summary: "Negative net divided by positive net. Most of this is cancelled or re-billed machines, not faulty sundries.",
    kpis: model.years.slice(0, 3).map((year) => ({ label: String(year.year), value: formatRate(year.creditRate), note: year.year === 2026 ? "Nine months" : "Full year" })).concat([
      { label: "Focus year", value: formatRate(model.focusYear.creditRate), note: "Credits ÷ positive sales" },
    ]).slice(0, 4),
    bars: [{ title: "Credit notes as % of sales", points: model.years.map((year) => ({ label: String(year.year), value: year.creditRate * 100 })) }],
    table: {
      title: "By year",
      headers: ["Year", "Credit rate"],
      rows: model.years.map((year) => [String(year.year), formatRate(year.creditRate)]),
    },
  }
}

function pct(value: number | null): string {
  if (value == null) return "—"
  const points = value * 100
  const sign = points > 0 ? "+" : ""
  return `${sign}${points.toFixed(1)}%`
}

function moneyOrDash(value: number | null | undefined): string {
  return value == null ? "—" : formatPounds(value)
}
