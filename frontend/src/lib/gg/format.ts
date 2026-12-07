import { formatPounds } from "../money"
import { roundTo } from "./prepare"

export function formatTileMoney(value: number): string {
  const sign = value < 0 ? "-" : ""
  const amount = Math.abs(value)
  if (amount >= 1_000_000) return `${sign}£${(amount / 1_000_000).toFixed(2)}M`
  if (amount >= 10_000) return `${sign}£${Math.round(amount / 1_000)}k`
  if (amount >= 1_000) return `${sign}£${Math.round(amount).toLocaleString("en-GB")}`
  return `${sign}£${roundTo(amount, 1).toFixed(1)}`
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-GB")
}

export function formatPct(value: number, digits = 1): string {
  return `${roundTo(value, digits).toFixed(digits)}%`
}

export function formatSignedPct(value: number): string {
  const rounded = roundTo(value, 1)
  if (rounded === 0) return "0.0%"
  const sign = rounded > 0 ? "+" : "−"
  return `${sign}${Math.abs(rounded).toFixed(1)}%`
}

export function formatExactMoney(value: number): string {
  return formatPounds(value)
}

/** "4 Jun 2025" */
export function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number)
  const name = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]
  return `${day} ${name} ${year}`
}

/** "£640.50" */
export function formatPence(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}£${Math.abs(value).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export const BILL_NOTE = "Excludes visits with no invoice or no charge."

/** "660 → 640" */
export function countArrow(previous: number, current: number): string {
  return `${formatCount(previous)} → ${formatCount(current)}`
}

/** "£448,112 → £523,705" */
export function moneyArrow(previous: number, current: number): string {
  return `${formatExactMoney(previous)} → ${formatExactMoney(current)}`
}

/** "−3.0%", "new" when the comparison is zero, "—" when both are zero. */
export function changePctLabel(previous: number, current: number): string {
  if (previous === 0 && current === 0) return "—"
  if (previous === 0) return "new"
  return formatSignedPct(((current - previous) / previous) * 100)
}

/** £818 (£720 / £948). A payer with no visits is an em dash. */
export function billPerVisit(visits: number, revenue: number, selfPay: number | null, insured: number | null): string {
  if (!visits) return "—"
  const money = (value: number | null) => value == null || !Number.isFinite(value) ? "—" : formatExactMoney(value)
  return `${formatExactMoney(revenue / visits)} (${money(selfPay)} / ${money(insured)})`
}

export function formatOneDecimal(value: number): string {
  return roundTo(value, 1).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export { formatPounds }
