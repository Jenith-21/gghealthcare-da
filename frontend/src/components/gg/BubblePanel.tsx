import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatCount, formatExactMoney, formatPct } from "../../lib/gg/format"
import { roundTo } from "../../lib/gg/prepare"
import { NO_NEXT, NO_PREVIOUS, topChange, type BubbleDetail } from "../../lib/gg/story"
import { GRID, KpiCard, NAVY, axisTick } from "../widgets"
import { GgTip, monthLabel } from "./bits"

function wasLine(was: string | null, detail: string) {
  if (!was) return detail
  return (
    <>
      <span className="block">was {was}</span>
      {detail}
    </>
  )
}

function arrow(current: number, previous: number | null, kind: "percent" | "points") {
  if (previous == null) return []
  return [{ ...topChange(current, previous, kind), good: "up" as const }]
}

function MiniTable({ headers, rows, leading = 1 }: { headers: string[]; rows: { cells: string[]; mute?: boolean }[]; leading?: number }) {
  return (
    <div className="overflow-auto border border-line">
      <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
        <thead className="bg-[#F4F2EC]">
          <tr>
            {headers.map((header, index) => (
              <th key={header} className={`whitespace-nowrap px-3 py-2 font-medium text-[#243044] ${index < leading ? "text-left" : "text-right"}`}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={`${row.cells[0]}-${rowIndex}`} className="border-t border-line bg-paper">
              {row.cells.map((cell, index) => (
                <td key={`${rowIndex}-${index}`} className={`px-3 py-2 ${row.mute ? "text-taupe" : "text-ink"} ${index < leading ? "" : "text-right tabular-nums"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function BubblePanel({ detail, onClose }: { detail: BubbleDetail; onClose: () => void }) {
  const cameNow = roundTo(detail.cameBack, 1)
  const cameThen = detail.previousCameBack == null ? null : roundTo(detail.previousCameBack, 1)
  const tiles = [
    {
      label: "Visits",
      value: formatCount(detail.visits),
      lines: arrow(detail.visits, detail.previousVisits, "percent"),
      caption: wasLine(formatCount(detail.previousVisits), "In this period"),
    },
    {
      label: "Patients",
      value: formatCount(detail.patients),
      lines: arrow(detail.patients, detail.previousPatients, "percent"),
      caption: wasLine(formatCount(detail.previousPatients), "Seen for this treatment"),
    },
    {
      label: "Revenue",
      value: formatExactMoney(detail.revenue),
      lines: arrow(Math.round(detail.revenue), Math.round(detail.previousRevenue), "percent"),
      caption: wasLine(formatExactMoney(detail.previousRevenue), "Invoices in this period"),
    },
    {
      label: "Avg bill per visit",
      value: detail.bill,
      lines: detail.average == null || detail.previousAverage == null ? [] : arrow(Math.round(detail.average), Math.round(detail.previousAverage), "percent"),
      caption: wasLine(detail.previousBill, "Self-pay and insured in the brackets"),
    },
    {
      label: "% came back",
      value: formatPct(detail.cameBack),
      lines: cameThen == null ? [] : arrow(cameNow, cameThen, "points"),
      caption: wasLine(cameThen == null ? null : formatPct(cameThen), "Patients with any other visit"),
    },
    {
      label: "Fee page price",
      value: detail.fee == null ? "—" : formatExactMoney(detail.fee),
      lines: detail.fee == null || detail.previousVisits === 0 ? [] : arrow(detail.fee, detail.fee, "percent"),
      caption: wasLine(detail.fee == null || detail.previousVisits === 0 ? null : formatExactMoney(detail.fee), "On the fee page"),
    },
  ]
  return (
    <section id="bubble-detail" className="border border-line bg-[#FDFCF8] px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-[22px] leading-tight text-ink">{detail.type}</h3>
          {detail.quadrant ? <p className="mt-2 inline-block border border-line px-2 py-0.5 text-[11px] uppercase tracking-[0.12em] text-[#968963]">{detail.quadrant}</p> : null}
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="border border-line px-2 py-1 text-[16px] leading-none text-[#243044]">×</button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {tiles.map((tile) => <KpiCard key={tile.label} label={tile.label} value={tile.value} lines={tile.lines} caption={tile.caption} />)}
      </div>
      <div className="mt-5 space-y-5">
        <div>
          <h4 className="mb-2 text-[13px] font-medium text-ink">Who paid</h4>
          <MiniTable
            headers={["Payer", "Visits", "Revenue", "Typical bill (median)", "% billed at list fee"]}
            rows={detail.payers.map((row) => ({
              cells: [
                row.payer,
                formatCount(row.visits),
                formatExactMoney(row.revenue),
                row.median == null ? "—" : formatExactMoney(row.median),
                row.atList == null ? "—" : formatPct(row.atList),
              ],
            }))}
          />
        </div>
        <div>
          <h4 className="mb-2 text-[13px] font-medium text-ink">What these patients had next</h4>
          <MiniTable
            headers={["Next treatment", "Patients", "% of this treatment's patients"]}
            rows={detail.next.map((row) => ({
              mute: row.treatment === NO_NEXT,
              cells: [row.treatment, formatCount(row.patients), formatPct(row.share)],
            }))}
          />
        </div>
        <div>
          <h4 className="mb-2 text-[13px] font-medium text-ink">What they had before</h4>
          <MiniTable
            headers={["Previous treatment", "Patients", "% of this treatment's patients"]}
            rows={detail.before.map((row) => ({
              mute: row.treatment === NO_PREVIOUS,
              cells: [row.treatment, formatCount(row.patients), formatPct(row.share)],
            }))}
          />
        </div>
        <div>
          <h4 className="mb-2 text-[13px] font-medium text-ink">Visits per month</h4>
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detail.months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="month" tick={axisTick} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
                <Tooltip content={(props) => <GgTip active={props.active} label={monthLabel(String(props.label ?? ""))} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                <Bar dataKey="visits" name="Visits" fill={NAVY} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h4 className="mb-2 text-[13px] font-medium text-ink">By clinician and site</h4>
          <MiniTable
            headers={["Clinician", "Site", "Visits", "Revenue"]}
            leading={2}
            rows={detail.places.map((row) => ({ cells: [row.clinician, row.site, formatCount(row.visits), formatExactMoney(row.revenue)] }))}
          />
        </div>
      </div>
    </section>
  )
}
