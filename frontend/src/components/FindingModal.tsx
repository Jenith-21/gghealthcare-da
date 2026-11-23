import { useEffect } from "react"
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useSales } from "../data/SalesContext"
import { formatChartLabel, formatPounds } from "../lib/money"
import type { FindingBars, FindingTable } from "./finding"
import { ChartTip, GOLD, GRID, NAVY, RED, axisTick } from "./widgets"

export function FindingModal() {
  const { finding, closeFinding } = useSales()

  useEffect(() => {
    if (!finding) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFinding()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [finding, closeFinding])

  if (!finding) return null
  const blocks = [
    ...(finding.bars ?? []).map((chart) => ({ kind: "bars" as const, chart })),
    ...(finding.lines ?? []).map((chart) => ({ kind: "lines" as const, chart })),
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1A2332]/40 px-4 py-8" onClick={closeFinding}>
      <div className="w-full max-w-5xl border border-line bg-cream shadow-[0_16px_40px_rgba(26,26,26,0.18)]" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="finding-title">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id="finding-title" className="font-serif text-[26px] leading-tight text-ink">
              {finding.title}
            </h2>
            <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-[#243044]">{finding.summary}</p>
          </div>
          <button type="button" onClick={closeFinding} className="grid h-9 w-9 shrink-0 place-items-center border border-line bg-paper text-[#243044]" aria-label="Close">
            ×
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">
          {finding.range && (
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-taupe">{finding.range.label}</p>
              <div className="flex flex-wrap gap-2">
                {finding.range.presets.map((preset) => {
                  const active = finding.range?.from === preset.from && finding.range?.to === preset.to
                  return (
                    <button key={preset.id} type="button" onClick={() => finding.range?.onChange(preset.from, preset.to)} className={`border px-3 py-1 text-[12px] ${active ? "border-[#968963] bg-[#F4F2EC] text-ink" : "border-line text-[#243044]"}`}>
                      {preset.label}
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-[#243044]">
                <label className="flex items-center gap-2">
                  From
                  <select value={finding.range.from} onChange={(event) => finding.range?.onChange(event.target.value, finding.range.to)} className="border border-line bg-paper px-2 py-1">
                    {finding.range.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  To
                  <select value={finding.range.to} onChange={(event) => finding.range?.onChange(finding.range.from, event.target.value)} className="border border-line bg-paper px-2 py-1">
                    {finding.range.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </label>
              </div>
            </div>
          )}
          {finding.selectors?.map((group) => (
            <div key={group.label}>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-taupe">{group.label}</p>
              <div className="flex flex-wrap gap-2">
                {group.options.map((option) => (
                  <button key={option.id} type="button" onClick={() => group.onPick(option.id)} className={`border px-3 py-1 text-[12px] ${group.value === option.id ? "border-[#968963] bg-[#F4F2EC] text-ink" : "border-line text-[#243044]"}`}>
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {(finding.kpis?.length ?? 0) > 0 && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {finding.kpis?.map((item) => (
              <article key={item.label} onClick={item.onClick} className={`border border-line border-t-[3px] border-t-[#8B7E57] bg-paper px-3 py-3 ${item.onClick ? "cursor-pointer hover:bg-[#F4F2EC]" : ""}`}>
                <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#243044]">{item.label}</p>
                <p className="mt-2 font-serif text-[22px] leading-none text-[#1A2332]">{item.value}</p>
                <p className="mt-2 text-[12px] text-taupe">{item.note}</p>
              </article>
            ))}
          </div>}
          {blocks.length > 0 && (
            <div className={`grid grid-cols-1 gap-4 ${blocks.length > 1 ? "lg:grid-cols-2" : ""}`}>
              {blocks.map((block) =>
                block.kind === "bars" ? (
                  <MiniBars key={block.chart.title} chart={block.chart} />
                ) : (
                  <article key={block.chart.title} className="border border-line bg-paper px-3 py-3">
                    <p className="mb-2 text-[13px] text-[#243044]">{block.chart.title}</p>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={block.chart.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid stroke={GRID} vertical={false} />
                          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={48} />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null
                              const point = payload[0].payload as { label: string; a: number; b?: number }
                              const format = (value: number) => (block.chart.kind === "percent" ? `${value.toFixed(1)}%` : block.chart.kind === "number" ? value.toFixed(1) : formatPounds(value))
                              const rows = [{ name: block.chart.aName, value: format(point.a), color: NAVY }]
                              if (block.chart.bName && point.b != null) rows.push({ name: block.chart.bName, value: format(point.b), color: GOLD })
                              return <ChartTip label={point.label} rows={rows} />
                            }}
                          />
                          <Line dataKey="a" name={block.chart.aName} stroke={NAVY} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                          {block.chart.bName && <Line dataKey="b" name={block.chart.bName} stroke={GOLD} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />}
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </article>
                ),
              )}
            </div>
          )}
          {finding.choices && (
            <div className="flex flex-wrap gap-2">
              {finding.choices.options.map((option) => (
                <button key={option.id} type="button" onClick={() => finding.choices?.onPick(option.id)} className={`border px-3 py-1 text-[12px] ${finding.choices?.value === option.id ? "border-[#968963] bg-[#F4F2EC] text-ink" : "border-line text-[#243044]"}`}>
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {[...(finding.tables ?? []), ...(finding.table ? [finding.table] : [])].map((table) => (
            <FindingTableView key={table.title} table={table} />
          ))}
        </div>
      </div>
    </div>
  )
}

function FindingTableView({ table }: { table: FindingTable }) {
  const fitted = table.align != null || table.wrapColumn != null
  const wrapAt = table.wrapColumn ?? 0
  const cellClass = (index: number) => {
    if (!fitted) return "px-3 py-2 align-top text-ink"
    const right = table.align?.[index] === "right"
    if (index === wrapAt) return "px-3 py-2 text-left align-top break-words text-ink"
    return `w-px whitespace-nowrap px-3 py-2 align-top tabular-nums text-ink ${right ? "text-right" : "text-left"}`
  }
  return (
    <article className="border border-line bg-paper">
      <p className="border-b border-line px-3 py-2 text-[13px] text-[#243044]">{table.title}</p>
      <div className="max-h-96 overflow-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead className="sticky top-0 bg-[#F4F2EC]">
            <tr>
              {table.headers.map((header, index) => {
                const active = table.sort?.column === index
                const label = active ? `${header} ${table.sort?.descending ? "↓" : "↑"}` : header
                return (
                  <th key={header} className={`font-medium text-[#243044] ${cellClass(index)}`}>
                    {table.sort && index > 0 ? (
                      <button type="button" className="font-medium text-[#243044]" onClick={() => table.sort?.onSort(index)}>
                        {label}
                      </button>
                    ) : label}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className={`border-t border-line ${table.onRow ? "cursor-pointer hover:bg-[#F4F2EC]" : ""}`} onClick={() => table.onRow?.(index)}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className={cellClass(cellIndex)}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  )
}

function MiniBars({ chart }: { chart: FindingBars }) {
  return (
    <article className="border border-line bg-paper px-3 py-3">
      <p className="mb-2 text-[13px] text-[#243044]">{chart.title}</p>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chart.points} margin={{ top: 8, right: 8, left: 0, bottom: chart.points.length > 6 ? 24 : 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={chart.interval ?? (chart.points.length > 8 ? "preserveStartEnd" : 0)} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={52} tickFormatter={(value) => (chart.money ? formatChartLabel(Number(value)) : String(value))} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const point = payload[0].payload as FindingBars["points"][number]
                return <ChartTip label={point.label} rows={[{ name: chart.money ? "Amount" : "Value", value: chart.money ? formatPounds(point.value) : point.value.toLocaleString("en-GB") }]} />
              }}
            />
            <Bar dataKey="value" isAnimationActive={false}>
              {chart.points.map((point, index) => (
                <Cell key={`${point.label}-${index}`} fill={point.value < 0 ? RED : point.color ?? GOLD} />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </article>
  )
}
