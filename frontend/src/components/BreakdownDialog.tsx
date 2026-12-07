import { useContext, useEffect, useState, createContext, type ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatCount, formatDecimal, formatMoney, formatPct } from "../lib/whq-data"
import { type Breakdown, type BreakdownRow, type CellKind } from "../lib/whq-breakdown"
import { DataTable, GOLD, GRID, axisTick } from "./widgets"

const OpenContext = createContext<((view: Breakdown) => void) | null>(null)

export function useOpenBreakdown(): (view: Breakdown) => void {
  return useContext(OpenContext) ?? (() => {})
}

export function chartRow<T extends object>(event: unknown): T | null {
  if (!event || typeof event !== "object") return null
  const record = event as { payload?: T }
  if (record.payload && typeof record.payload === "object") return record.payload
  return null
}

export function BreakdownProvider({ resetKey, children }: { resetKey: string; children: ReactNode }) {
  const [stack, setStack] = useState<Breakdown[]>([])
  useEffect(() => setStack([]), [resetKey])
  return (
    <OpenContext.Provider value={(view) => setStack([view])}>
      {children}
      {stack.length > 0 ? <BreakdownDialog stack={stack} setStack={setStack} /> : null}
    </OpenContext.Provider>
  )
}

function BreakdownTable({
  rows,
  columns,
  sortKey,
  sortAscending,
  filename,
  tableKey,
  onRow,
}: {
  rows: BreakdownRow[]
  columns: { key: keyof BreakdownRow; header: string; kind: CellKind }[]
  sortKey: keyof BreakdownRow
  sortAscending: boolean
  filename: string
  tableKey: string
  onRow?: (label: string) => void
}) {
  return (
    <DataTable
      key={tableKey}
      rows={rows}
      filename={filename}
      searchText={(row) => columns.map((column) => formatCell(row[column.key], column.kind)).join(" ")}
      initialSort={sortKey}
      initialAscending={sortAscending}
      onRow={onRow ? (row) => onRow(row.label) : undefined}
      columns={columns.map((column) => ({
        key: column.key,
        header: column.header,
        align: column.kind === "text" ? ("left" as const) : ("right" as const),
        sort: (row: BreakdownRow) => {
          if (column.key === "label" && row.order != null) return row.order
          const value = row[column.key]
          if (typeof value === "number") return value
          if (value == null) return column.kind === "text" ? "" : -1
          return String(value)
        },
        csv: (row: BreakdownRow) => {
          const value = row[column.key]
          return value == null ? "" : value
        },
        render: (row: BreakdownRow) => formatCell(row[column.key], column.kind),
      }))}
    />
  )
}

function formatCell(value: string | number | null | undefined, kind: CellKind): string {
  if (kind === "text") return value == null || value === "" ? "—" : String(value)
  if (typeof value !== "number" || Number.isNaN(value)) return "—"
  if (kind === "money") return formatMoney(value)
  if (kind === "count") return formatCount(value)
  if (kind === "pct") return formatPct(value)
  return formatDecimal(value)
}

function BreakdownDialog({ stack, setStack }: { stack: Breakdown[]; setStack: (stack: Breakdown[]) => void }) {
  const view = stack[stack.length - 1]
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setStack(stack.length > 1 ? stack.slice(0, -1) : [])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [setStack, stack])

  const openRow = (label: string) => {
    const next = view.drill?.(label)
    if (next) setStack([...stack, next])
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6" onClick={() => setStack([])}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="breakdown-title"
        className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-5xl flex-col border border-line bg-paper shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            {stack.length > 1 ? (
              <button type="button" className="mb-2 text-[12px] text-[#243044] underline decoration-[#968963] underline-offset-2" onClick={() => setStack(stack.slice(0, -1))}>
                Back
              </button>
            ) : null}
            <h2 id="breakdown-title" className="font-serif text-[26px] leading-tight text-ink">
              {view.title}
            </h2>
            <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-taupe">{view.note}</p>
          </div>
          <button type="button" className="shrink-0 border border-line px-3 py-1.5 text-[12px] text-[#243044]" onClick={() => setStack([])}>
            Close
          </button>
        </header>
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {view.kpis.map((item) => (
              <article key={item.label} className="border border-line border-t-[3px] border-t-[#968963] bg-paper px-3 py-3">
                <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#243044]">{item.label}</p>
                <p className="mt-2 font-serif text-[22px] leading-none text-[#1A2332]">{item.value}</p>
                <p className="mt-2 text-[12px] leading-snug text-taupe">{item.caption}</p>
              </article>
            ))}
          </div>
          {view.chart ? (
            <div style={{ height: Math.max(180, view.chart.length * 32 + 36) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.chart} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 16 }}>
                  <CartesianGrid stroke={GRID} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => (view.chartKind === "money" ? formatMoney(Number(value)) : formatCount(Number(value)))}
                    label={{ value: view.chartUnit, position: "insideBottom", offset: -12, fill: "#9A8B73", fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={view.chartLabelWidth ?? 168}
                    tick={{ ...axisTick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => {
                      const text = String(value)
                      const limit = (view.chartLabelWidth ?? 168) > 200 ? 40 : 26
                      return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
                    }}
                  />
                  <Tooltip
                    content={(props) => {
                      const row = (props.payload?.[0] as { payload?: { label: string; value: number } } | undefined)?.payload
                      if (!props.active || !row) return null
                      return (
                        <div className="border border-line bg-paper px-3 py-2 text-[12px] text-ink">
                          <p className="font-medium">{row.label}</p>
                          <p>{view.chartKind === "money" ? formatMoney(row.value) : formatCount(row.value)}</p>
                        </div>
                      )
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill={GOLD}
                    barSize={16}
                    isAnimationActive={false}
                    cursor={view.drill ? "pointer" : undefined}
                    onClick={(item) => {
                      const row = chartRow<{ label: string }>(item)
                      if (row) openRow(row.label)
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : null}
          {view.pattern?.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {view.pattern.map((item) => (
                <div key={item.label} className="border border-line px-3 py-2">
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-taupe">{item.label}</p>
                  <p className="mt-1 text-[13px] leading-snug text-ink">{item.value}</p>
                </div>
              ))}
            </div>
          ) : null}
          {view.drill ? <p className="text-[12px] text-taupe">Click a row for the next split.</p> : null}
          {view.extra ? <h3 className="font-serif text-[18px] text-ink">Products</h3> : null}
          <BreakdownTable
            tableKey={stack.map((item) => item.title).join(" > ")}
            rows={view.rows}
            columns={view.columns}
            sortKey={view.sortKey}
            sortAscending={view.sortAscending}
            filename={view.filename}
            onRow={view.drill ? openRow : undefined}
          />
          {view.extra ? (
            <>
              <h3 className="font-serif text-[18px] text-ink">{view.extra.title}</h3>
              <BreakdownTable
                tableKey={`${stack.map((item) => item.title).join(" > ")} · ${view.extra.title}`}
                rows={view.extra.rows}
                columns={view.extra.columns}
                sortKey={view.extra.sortKey}
                sortAscending={view.extra.sortAscending}
                filename={view.extra.filename}
                onRow={view.drill ? openRow : undefined}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
