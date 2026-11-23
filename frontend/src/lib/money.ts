/** Half-up to the nearest pound, then £ and thousands separators. */
export function formatPounds(value: number): string {
  const rounded = Math.round(value)
  const sign = rounded < 0 ? "-" : ""
  return `${sign}£${Math.abs(rounded).toLocaleString("en-GB")}`
}

/** £1.38m / £185k for axes and short labels. */
export function formatCompact(value: number): string {
  const sign = value < 0 ? "-" : ""
  const amount = Math.abs(value)
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000
    const digits = millions >= 10 ? 1 : 2
    return `${sign}£${millions.toFixed(digits)}m`
  }
  if (amount >= 10_000) return `${sign}£${Math.round(amount / 1_000)}k`
  return formatPounds(value)
}

/** Bar labels: £1.10m or £185k. */
export function formatChartLabel(value: number): string {
  const sign = value < 0 ? "-" : ""
  const amount = Math.abs(value)
  if (amount >= 1_000_000) return `${sign}£${(amount / 1_000_000).toFixed(2)}m`
  if (amount >= 1000) return `${sign}£${Math.round(amount / 1000)}k`
  return formatPounds(value)
}

export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

export function formatSignedPct(current: number, previous: number, digits = 1): string | null {
  const pct = pctChange(current, previous)
  if (pct == null) return null
  return formatSignedNumber(pct, digits)
}

export function formatSignedNumber(value: number, digits = 1): string {
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  const sign = rounded > 0 ? "+" : ""
  return `${sign}${rounded.toFixed(digits)}%`
}

/** 2024 and 2025 have all 12 months. 2026 stops at September. */
export function chartYearLabel(year: number): string {
  return year >= 2026 ? `${year} to Sep` : String(year)
}

export function formatShare(value: number | null, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return `${(value * 100).toFixed(digits)}%`
}

export function formatRate(value: number | null): string {
  if (value == null || Number.isNaN(value)) return "—"
  return `${(value * 100).toFixed(1)}%`
}

export function titleCaseName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b([a-z])/g, (letter) => letter.toUpperCase())
    .replace(/\bT\/A\b/g, "t/a")
}

/** Latest invoice name, with trailing # * - removed, then title case. */
export function displayCustomer(value: string): string {
  const cleaned = value.replace(/[\s#*\-]+$/g, "").replace(/\s+/g, " ").trim()
  return titleCaseName(cleaned)
}

export function displayProduct(value: string): string {
  const cleaned = value.replace(/\s+/g, " ").trim()
  if (!cleaned) return "—"
  return titleCaseName(cleaned)
}
