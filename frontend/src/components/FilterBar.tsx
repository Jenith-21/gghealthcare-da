import { useEffect, useState } from "react"
import { formatWindow, previousWindow, type DateWindow } from "../lib/whq-data"

export type DatePreset = "all" | "y1" | "y2" | "both" | "custom"
export type AppTab = "overview" | "membership" | "retreats" | "customers"

const TABS: AppTab[] = ["overview", "membership", "retreats", "customers"]

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "y1", label: "Nov 2024 – Oct 2025" },
  { id: "y2", label: "Nov 2025 – Oct 2026" },
  { id: "both", label: "Nov 2024 – Oct 2026" },
]

export function windowForPreset(preset: DatePreset, custom: DateWindow): DateWindow | null {
  if (preset === "all") return null
  if (preset === "y1") return { start: "2024-11-01", end: "2025-10-31" }
  if (preset === "y2") return { start: "2025-11-01", end: "2026-10-31" }
  if (preset === "both") return { start: "2024-11-01", end: "2026-10-31" }
  if (custom.start && custom.end && custom.start > custom.end) return { start: custom.end, end: custom.start }
  if (!custom.start && !custom.end) return null
  return custom
}

function readParams(): URLSearchParams {
  return new URLSearchParams(window.location.search)
}

export function useDateFilter() {
  const [params, setParams] = useState(readParams)

  useEffect(() => {
    const onPop = () => setParams(readParams())
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const write = (next: URLSearchParams) => {
    const query = next.toString()
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
    setParams(new URLSearchParams(next))
  }

  const rawPreset = params.get("range") as DatePreset | null
  const preset: DatePreset = rawPreset && (PRESETS.some((item) => item.id === rawPreset) || rawPreset === "custom") ? rawPreset : "y2"
  const custom = { start: params.get("from"), end: params.get("to") }
  const activePreset = preset
  const dateWindow = windowForPreset(activePreset, custom)
  const compare = dateWindow != null && params.get("compare") !== "0"
  const rawTab = params.get("tab")
  const tab: AppTab = TABS.includes(rawTab as AppTab) ? (rawTab as AppTab) : "overview"

  const selectPreset = (next: DatePreset) => {
    const paramsNext = new URLSearchParams(params)
    paramsNext.set("range", next)
    if (next !== "custom") {
      paramsNext.delete("from")
      paramsNext.delete("to")
    }
    write(paramsNext)
  }

  const setCustom = (start: string, end: string) => {
    const paramsNext = new URLSearchParams(params)
    paramsNext.set("range", "custom")
    if (start) paramsNext.set("from", start)
    else paramsNext.delete("from")
    if (end) paramsNext.set("to", end)
    else paramsNext.delete("to")
    write(paramsNext)
  }

  const setCompare = (on: boolean) => {
    const paramsNext = new URLSearchParams(params)
    paramsNext.set("compare", on ? "1" : "0")
    write(paramsNext)
  }

  const selectTab = (next: AppTab) => {
    const paramsNext = new URLSearchParams(params)
    paramsNext.set("tab", next)
    write(paramsNext)
  }

  const reset = () => {
    const paramsNext = new URLSearchParams()
    const currentTab = params.get("tab")
    if (currentTab) paramsNext.set("tab", currentTab)
    write(paramsNext)
  }

  return { preset: activePreset, window: dateWindow, compare, custom, selectPreset, setCustom, setCompare, reset, filtered: dateWindow != null, rangeLabel: formatWindow(dateWindow), tab, selectTab }
}

export function FilterBar({
  preset,
  custom,
  compare,
  filtered,
  rangeLabel,
  dateWindow,
  onPreset,
  onCustom,
  onCompare,
  onReset,
}: {
  preset: DatePreset
  custom: DateWindow
  compare: boolean
  filtered: boolean
  rangeLabel: string
  dateWindow: DateWindow | null
  onPreset: (preset: DatePreset) => void
  onCustom: (start: string, end: string) => void
  onCompare: (on: boolean) => void
  onReset: () => void
}) {
  return (
    <div className="border-b border-line bg-cream px-4 py-3 lg:px-10">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPreset(item.id)}
            className={`border px-2.5 py-1 text-[12px] ${preset === item.id ? "border-[#8B7E57] bg-paper text-ink" : "border-line bg-transparent text-[#243044]"}`}
          >
            {item.label}
          </button>
        ))}
        <label className="flex items-center gap-1 text-[12px] text-[#243044]">
          <span>From</span>
          <input type="date" value={custom.start ?? ""} onChange={(event) => onCustom(event.target.value, custom.end ?? "")} className="border border-line bg-paper px-1.5 py-1 text-[12px]" />
        </label>
        <label className="flex items-center gap-1 text-[12px] text-[#243044]">
          <span>To</span>
          <input type="date" value={custom.end ?? ""} onChange={(event) => onCustom(custom.start ?? "", event.target.value)} className="border border-line bg-paper px-1.5 py-1 text-[12px]" />
        </label>
        <label className={`flex items-center gap-1.5 text-[12px] ${filtered ? "text-[#243044]" : "text-taupe"}`} title={filtered ? "Shows up and down arrows against the previous period of the same length" : "Choose a date range first"}>
          <input type="checkbox" checked={compare} onChange={(event) => onCompare(event.target.checked)} disabled={!filtered} />
          Compare with previous period
        </label>
        <button type="button" onClick={onReset} className="border border-line px-2.5 py-1 text-[12px] text-[#243044]">
          Reset
        </button>
      </div>
      {filtered ? (
        <p className="mt-2 text-[12px] text-taupe">
          Filtered: {rangeLabel}. Date filter applies to shop and retreat orders, new sign-ups, and the membership tiles. Other membership figures stay all-time.
          {compare && previousWindow(dateWindow) ? ` Compared with ${formatWindow(previousWindow(dateWindow))}. Arrows are on shop revenue, retreats, membership tiles, and new sign-ups.` : " Comparison is off."}
        </p>
      ) : (
        <p className="mt-2 text-[12px] text-taupe">Choose a date range to compare it with the previous period. Arrows then appear on shop revenue, retreats, membership tiles, and new sign-ups.</p>
      )}
    </div>
  )
}

export function MultiSelect({ label, options, selected, onChange }: { label: string; options: string[]; selected: string[]; onChange: (selected: string[]) => void }) {
  const summary = selected.length === 0 ? "All" : `${selected.length} selected`
  const toggle = (option: string) => {
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option])
  }
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none border border-line bg-paper px-2.5 py-1 text-[12px] text-[#243044]">
        {label}: {summary}
      </summary>
      <div className="absolute z-20 mt-1 max-h-64 w-64 overflow-auto border border-line bg-paper p-2 shadow-sm">
        {options.map((option) => (
          <label key={option} className="flex items-start gap-2 py-1 text-[12px] text-[#243044]">
            <input type="checkbox" checked={selected.includes(option)} onChange={() => toggle(option)} className="mt-0.5" />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </details>
  )
}

export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="border border-line px-2.5 py-1 text-[12px] text-[#243044]">
      Reset
    </button>
  )
}
