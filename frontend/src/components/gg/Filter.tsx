import { comparisonCaption } from "../../lib/gg/analytics"
import { lastMonths, type Dataset, type Range } from "../../lib/gg/prepare"

const FIXED = [
  { id: "y1", label: "Dec 2024 – Nov 2025", range: { start: "2024-12-01", end: "2025-11-30" } },
  { id: "y2", label: "Dec 2025 – Nov 2026", range: { start: "2025-12-01", end: "2026-11-30" } },
]

export function GgFilter({ dataset, range, onChange, extra = [], caption, sites = [], site = null, onSite }: { dataset: Dataset | null; range: Range | null; onChange: (range: Range) => void; extra?: { id: string; label: string; range: Range }[]; caption?: string; sites?: string[]; site?: string | null; onSite?: (site: string | null) => void }) {
  const presets = dataset
    ? [
        { id: "12", label: "Last 12 months", range: lastMonths(dataset.maxDate, 12) },
        ...FIXED,
        ...extra,
        { id: "6", label: "Last 6 months", range: lastMonths(dataset.maxDate, 6) },
        { id: "3", label: "Last 3 months", range: lastMonths(dataset.maxDate, 3) },
        { id: "all", label: "All data", range: { start: dataset.minDate, end: dataset.maxDate } },
      ]
    : []
  const baseCaption = caption ?? (dataset && range ? comparisonCaption(dataset.visits, range).text : "Loading the clinic export…")
  const captionText = site ? `${site}. ${baseCaption}` : baseCaption
  const siteClass = (active: boolean) => `border px-2.5 py-1 text-[12px] ${active ? "border-[#8B7E57] bg-paper text-ink" : "border-line bg-transparent text-[#243044]"}`
  return (
    <div className="border-b border-line bg-cream px-4 py-3 lg:px-10">
      {sites.length ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-taupe">Clinic</span>
          <button type="button" onClick={() => onSite?.(null)} className={siteClass(!site)}>All sites</button>
          {sites.map((name) => (
            <button key={name} type="button" onClick={() => onSite?.(name)} className={siteClass(site === name)}>{name}</button>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => {
          const active = range?.start === preset.range.start && range?.end === preset.range.end
          return (
            <button key={preset.id} type="button" onClick={() => onChange(preset.range)} className={`border px-2.5 py-1 text-[12px] ${active ? "border-[#8B7E57] bg-paper text-ink" : "border-line bg-transparent text-[#243044]"}`}>
              {preset.label}
            </button>
          )
        })}
        <label className="flex items-center gap-1 text-[12px] text-[#243044]">
          <span>From</span>
          <input type="date" value={range?.start ?? ""} onChange={(event) => range && onChange({ start: event.target.value, end: range.end })} className="border border-line bg-paper px-1.5 py-1 text-[12px]" />
        </label>
        <label className="flex items-center gap-1 text-[12px] text-[#243044]">
          <span>To</span>
          <input type="date" value={range?.end ?? ""} onChange={(event) => range && onChange({ start: range.start, end: event.target.value })} className="border border-line bg-paper px-1.5 py-1 text-[12px]" />
        </label>
      </div>
      <p className="mt-2 text-[12px] text-taupe">{captionText}</p>
    </div>
  )
}
