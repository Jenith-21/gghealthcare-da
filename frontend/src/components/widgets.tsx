import { useEffect, useMemo, useState, type ReactNode } from "react"
import { formatSignedNumber } from "../lib/money"

export const GOLD = "#8B7E57"
export const GOLD_DEEP = "#685F41"
export const NAVY = "#243044"
export const NAVY_DEEP = "#1A2332"
export const RED = "#B4453A"
export const GREEN = "#3E7C4A"
export const GREY = "#C4B8A5"
export const GRID = "#E7E0D4"

export const tipStyle = {
  border: "1px solid #D9CDB8",
  borderRadius: 4,
  background: "#FDFCF8",
  fontSize: 12,
  color: "#1A1A1A",
}

export const axisTick = { fontSize: 11, fill: "#9A8B73" }

export function Panel({
  title,
  aside,
  badge,
  children,
  className = "",
  onClick,
}: {
  title: string
  aside?: string
  badge?: string
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <article onClick={onClick} className={`border border-line bg-paper px-4 py-4 sm:px-5 ${onClick ? "cursor-pointer" : ""} ${className}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-[20px] leading-snug text-ink sm:text-[22px]">{title}</h2>
        <div className="flex items-center gap-2">
          {onClick ? (
            <button type="button" className="border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-[#243044] hover:border-[#968963]" onClick={(event) => { event.stopPropagation(); onClick() }}>
              Breakdown
            </button>
          ) : null}
          {badge ? <span className="rounded-sm border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-taupe">{badge}</span> : null}
          {aside && <p className="text-[12px] text-taupe">{aside}</p>}
        </div>
      </div>
      {children}
    </article>
  )
}

export function Chapter({ step, title, lede, children, id }: { step?: string; title: string; lede?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 space-y-3">
      <div className="max-w-3xl">
        {step ? <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#968963]">{step}</p> : null}
        <h2 className={`${step ? "mt-1 " : ""}font-serif text-[26px] leading-tight text-ink`}>{title}</h2>
        {lede && <p className="mt-2 text-[15px] leading-relaxed text-[#243044]">{lede}</p>}
      </div>
      {children}
    </section>
  )
}

export function KpiCard({
  label,
  value,
  lines,
  caption,
  tone = "gold",
  badge,
  hint,
  onCaption,
  onClick,
}: {
  label: string
  value: string
  lines: { text: string; direction: "up" | "down" | "flat"; good?: "up" | "down"; neutral?: boolean }[]
  caption: ReactNode
  tone?: "gold" | "red"
  badge?: string
  hint?: string
  onCaption?: () => void
  onClick?: () => void
}) {
  const border = tone === "red" ? "border-t-[#B4453A]" : "border-t-[#968963]"
  const mark = badge ?? (onClick ? "Details" : undefined)
  return (
    <article
      onClick={onClick ? (event) => { event.stopPropagation(); onClick() } : undefined}
      onKeyDown={onClick ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick() } } : undefined}
      tabIndex={onClick ? 0 : undefined}
      role={onClick ? "button" : undefined}
      className={`flex min-h-[148px] flex-col border border-line border-t-[3px] bg-paper px-3 pb-3 pt-3 ${border} ${onClick ? "cursor-pointer" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p title={hint} className="text-[10px] font-medium uppercase leading-snug tracking-[0.08em] text-[#243044]">{label}</p>
        {mark ? <span className="shrink-0 rounded-sm border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-taupe">{mark}</span> : null}
      </div>
      <p className="mt-3 font-serif text-[20px] leading-none text-[#1A2332] xl:text-[22px]">{value}</p>
      <div className="mt-2 space-y-0.5">
        {lines.map((line) => (
          <p key={line.text} className={`text-[11px] leading-snug ${deltaClass(line.direction, line.good ?? "up", line.neutral)}`}>
            <span aria-hidden>{line.direction === "flat" ? "–" : line.direction === "up" ? "▲" : "▼"} </span>
            {line.text}
          </p>
        ))}
      </div>
      {onCaption ? (
        <button type="button" className="mt-auto pt-3 text-left text-[12px] leading-snug text-[#243044] underline decoration-[#968963] underline-offset-2" onClick={(event) => { event.stopPropagation(); onCaption() }}>
          {caption}
        </button>
      ) : (
        <p className="mt-auto pt-3 text-[12px] leading-snug text-taupe">{caption}</p>
      )}
    </article>
  )
}

export function deltaFrom(value: number | null, good: "up" | "down" = "up"): "up" | "down" | "flat" {
  if (value == null || Math.abs(value) < 0.05) return "flat"
  return value > 0 ? "up" : "down"
}

export function deltaClass(direction: "up" | "down" | "flat", good: "up" | "down" = "up", neutral = false): string {
  if (neutral || direction === "flat") return "text-taupe"
  const positive = direction === "up"
  const favourable = good === "up" ? positive : !positive
  return favourable ? "text-up" : "text-down"
}

export function signed(value: number | null, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—"
  return formatSignedNumber(value, digits)
}

export function Note({ soWhat, dataNote }: { soWhat: string; dataNote: string }) {
  return (
    <footer className="space-y-3">
      <div className="border border-line bg-paper px-5 py-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#968963]">So what</p>
        <p className="mt-2 text-[14px] leading-relaxed text-ink">{soWhat}</p>
      </div>
      <p className="px-1 text-[12px] leading-relaxed text-taupe">
        <span className="font-medium text-[#243044]">Data note. </span>
        {dataNote}
      </p>
    </footer>
  )
}

export function ChartTip({
  label,
  rows,
  note,
}: {
  label: string
  rows: { name: string; value: string; color?: string }[]
  note?: string
}) {
  return (
    <div style={tipStyle} className="px-3 py-2">
      <p className="mb-1 font-medium">{label}</p>
      {rows.map((row) => (
        <p key={row.name} style={{ color: row.color ?? "#1A1A1A" }}>
          {row.name}: {row.value}
        </p>
      ))}
      {note ? <p className="mt-1 text-[#9A8B73]">{note}</p> : null}
    </div>
  )
}

type Column<T> = {
  key: string
  header: string
  align?: "left" | "right"
  sort: (row: T) => string | number
  render: (row: T) => ReactNode
  csv?: (row: T) => string | number
}

export function DataTable<T>({
  rows,
  columns,
  searchText,
  filename,
  search,
  onSearch,
  showSearch,
  emptyLabel = "No visits in this date range.",
  initialSort,
  initialAscending = false,
  onRow,
  rowMuted,
  rowClass,
  pinned,
  onVisible,
}: {
  rows: T[]
  columns: Column<T>[]
  searchText: (row: T) => string
  filename: string
  search?: string
  onSearch?: (value: string) => void
  showSearch?: boolean
  emptyLabel?: string
  initialSort?: string
  initialAscending?: boolean
  onRow?: (row: T) => void
  rowMuted?: (row: T) => boolean
  rowClass?: (row: T) => string
  pinned?: T
  onVisible?: (rows: T[]) => void
}) {
  const [internalSearch, setInternalSearch] = useState("")
  const [sortKey, setSortKey] = useState(initialSort ?? columns[0]?.key ?? "")
  const [ascending, setAscending] = useState(initialAscending)
  const query = search ?? internalSearch
  const setQuery = onSearch ?? setInternalSearch
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = needle ? rows.filter((row) => searchText(row).toLowerCase().includes(needle)) : rows
    const column = columns.find((item) => item.key === sortKey) ?? columns[0]
    return [...filtered].sort((a, b) => {
      const left = column.sort(a)
      const right = column.sort(b)
      const compared = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))
      return ascending ? compared : -compared
    })
  }, [rows, query, sortKey, ascending, columns, searchText])

  useEffect(() => { onVisible?.(visible) }, [visible, onVisible])

  const exportCsv = () => {
    const header = columns.map((column) => column.header)
    const exported = pinned && rows.length > 0 ? [...visible, pinned] : visible
    const body = exported.map((row) => columns.map((column) => csvCell(column.csv ? column.csv(row) : column.sort(row))))
    const csv = [header, ...body].map((line) => line.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div onClick={(event) => event.stopPropagation()}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {(showSearch ?? rows.length > 20) ? (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            className="w-full max-w-xs border border-line bg-paper px-3 py-2 text-[13px] outline-none focus:border-[#968963] sm:w-64"
          />
        ) : (
          <span />
        )}
        <button type="button" onClick={exportCsv} className="border border-line px-3 py-2 text-[12px] text-[#243044] hover:border-[#968963]">
          Export CSV
        </button>
      </div>
      <div className="max-h-[520px] overflow-auto border border-line">
        <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-[#F4F2EC]">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={`whitespace-nowrap px-3 py-2 font-medium text-[#243044] ${column.align === "right" ? "text-right" : "text-left"}`}>
                  <button
                    type="button"
                    className="underline decoration-[#D9CDB8] underline-offset-2"
                    onClick={() => {
                      if (sortKey === column.key) setAscending((value) => !value)
                      else {
                        setSortKey(column.key)
                        setAscending(false)
                      }
                    }}
                  >
                    {column.header}
                    {sortKey === column.key ? (ascending ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, index) => {
              const muted = rowMuted?.(row) ?? false
              return (
              <tr key={index} role={onRow ? "button" : undefined} tabIndex={onRow ? 0 : undefined} className={`border-t border-line bg-paper ${muted ? "text-taupe" : ""} ${onRow ? "cursor-pointer hover:bg-[#F4F2EC]" : ""} ${rowClass?.(row) ?? ""}`} onClick={onRow ? () => onRow(row) : undefined} onKeyDown={onRow ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onRow(row) } } : undefined}>
                {columns.map((column) => (
                  <td key={column.key} className={`px-3 py-2 align-top ${muted ? "text-taupe" : "text-ink"} ${column.align === "right" ? "text-right tabular-nums" : ""}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
              )
            })}
            {!visible.length && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-6 text-center text-taupe">
                  {rows.length === 0 ? emptyLabel : "No rows match."}
                </td>
              </tr>
            )}
          </tbody>
          {pinned && rows.length > 0 ? (
            <tfoot>
              <tr className="font-medium">
                {columns.map((column) => (
                  <td key={column.key} className={`sticky bottom-0 border-t-2 border-line bg-[#F4F2EC] px-3 py-2 align-top text-ink ${column.align === "right" ? "text-right tabular-nums" : ""}`}>
                    {column.render(pinned)}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      <p className="mt-2 text-[12px] text-taupe">{visible.length.toLocaleString("en-GB")} rows</p>
    </div>
  )
}

function csvCell(value: string | number): string {
  const text = String(value ?? "")
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
