import type { ReactNode } from "react"
import { ChartTip, deltaFrom } from "../widgets"
import { HISTORY_NOTE, type Metric } from "../../lib/gg/analytics"
import { formatSignedPct } from "../../lib/gg/format"

export function fromBar<T>(data: { payload?: T }, event: { stopPropagation: () => void }, open: (row: T) => void) {
  event.stopPropagation()
  if (data.payload) open(data.payload)
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const name = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][monthNumber - 1] ?? month
  return `${name} ${String(year).slice(2)}`
}

export function PanelBody({ ready, empty, height, children, emptyText = "No visits in this date range." }: { ready: boolean; empty: boolean; height: number; children: ReactNode; emptyText?: string }) {
  if (!ready) return <p className="py-8 text-[13px] text-taupe">Loading…</p>
  if (empty) return <p className="py-8 text-[13px] text-taupe">{emptyText}</p>
  return <div style={{ height }}>{children}</div>
}

export function GgTip({
  active,
  label,
  payload,
  format,
  note,
}: {
  active?: boolean
  label?: string | number
  payload?: { name?: string; value?: number | string; color?: string }[]
  format: (value: number) => string
  note?: string
}) {
  if (!active || !payload?.length) return null
  const rows = payload
    .filter((item) => item.value != null && Number.isFinite(Number(item.value)))
    .map((item) => ({ name: String(item.name ?? "Value"), value: format(Number(item.value)), color: item.color }))
  if (!rows.length) return null
  return <ChartTip label={label == null ? "" : String(label)} rows={rows} note={note} />
}

export function changeLine(metric: Metric, good: "up" | "down" | "neutral" = "up") {
  if (metric.pct == null || !Number.isFinite(metric.pct)) return { text: HISTORY_NOTE, direction: "flat" as const }
  return { text: formatSignedPct(metric.pct), direction: deltaFrom(metric.pct), good: good === "neutral" ? undefined : good, neutral: good === "neutral" }
}

export function previousCaption(metric: Metric, format: (value: number) => string): string {
  if (!Number.isFinite(metric.current) || metric.previous == null) return HISTORY_NOTE
  return `Previous period ${format(metric.previous)}`
}

export function showNumber(value: number | null, format: (value: number) => string): string {
  return value == null || !Number.isFinite(value) ? HISTORY_NOTE : format(value)
}

/** A price-list row with no visits has nothing to compare. Other gaps keep the history note. */
export function paidOrDash(visits: number, value: number | null, format: (value: number) => string): string {
  if (visits === 0) return "—"
  return showNumber(value, format)
}
