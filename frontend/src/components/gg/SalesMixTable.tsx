import { useState } from "react"
import { BILL_NOTE, billPerVisit, changePctLabel, countArrow, formatCount, formatExactMoney, formatPct, moneyArrow } from "../../lib/gg/format"
import type { MixSection, PriceRow } from "../../lib/gg/story"

function tone(previous: number, current: number): string {
  const label = changePctLabel(previous, current)
  if (label === "—" || label === "0.0%") return "text-taupe"
  if (label === "new" || label.startsWith("+")) return "text-up"
  return "text-down"
}

function payerTip(row: PriceRow): string {
  return `Self-pay visits ${formatCount(row.selfPayVisits)}. Insured visits ${formatCount(row.insuredVisits)}.`
}

function cells(row: PriceRow, muted: boolean) {
  const ink = muted ? "text-taupe" : "text-ink"
  const pct = (previous: number, current: number) => muted ? "text-taupe" : tone(previous, current)
  return (
    <>
      <td className={`px-3 py-2 ${ink}`} title={payerTip(row)}>{row.label}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${ink}`}>{countArrow(row.visitsPrev, row.visits)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${pct(row.visitsPrev, row.visits)}`}>{changePctLabel(row.visitsPrev, row.visits)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${ink}`}>{moneyArrow(row.revPrev, row.revenue)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${pct(row.revPrev, row.revenue)}`}>{changePctLabel(row.revPrev, row.revenue)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${ink}`}>{formatPct(row.share)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${ink}`} title={BILL_NOTE}>{billPerVisit(row.billVisits, row.billRevenue, row.billSelfPay, row.billInsured)}</td>
      <td className={`px-3 py-2 text-right tabular-nums ${ink}`}>{row.listPrice == null ? "—" : formatExactMoney(row.listPrice)}</td>
    </>
  )
}

const headers = ["Treatment", "Visits (comparison → current)", "Visits chg %", "Revenue (comparison → current)", "Revenue chg %", "Share of revenue", "Avg bill per visit (self-pay / insured)", "Fee"]

export function SalesMixTable({ sections }: { sections: MixSection[] }) {
  const [closed, setClosed] = useState<string[]>([])
  const toggle = (section: string) => setClosed((current) => current.includes(section) ? current.filter((name) => name !== section) : [...current, section])
  return (
    <div className="max-h-[520px] overflow-auto border border-line">
      <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
        <thead className="sticky top-0 z-10 bg-[#F4F2EC]">
          <tr>
            {headers.map((header, index) => (
              <th key={header} className={`whitespace-nowrap px-3 py-2 font-medium text-[#243044] ${index === 0 ? "text-left" : "text-right"}`}>{header}</th>
            ))}
          </tr>
        </thead>
        {sections.map((group) => {
          const open = !closed.includes(group.section)
          return (
            <tbody key={group.section}>
              <tr className="border-t border-line bg-[#F4F2EC] font-medium">
                <td className="px-3 py-2" title={payerTip(group.subtotal)}>
                  <button type="button" aria-expanded={open} onClick={() => toggle(group.section)} className="text-left text-ink">
                    {open ? "▾" : "▸"} {group.section}
                  </button>
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-ink">{countArrow(group.subtotal.visitsPrev, group.subtotal.visits)}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${tone(group.subtotal.visitsPrev, group.subtotal.visits)}`}>{changePctLabel(group.subtotal.visitsPrev, group.subtotal.visits)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-ink">{moneyArrow(group.subtotal.revPrev, group.subtotal.revenue)}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${tone(group.subtotal.revPrev, group.subtotal.revenue)}`}>{changePctLabel(group.subtotal.revPrev, group.subtotal.revenue)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-ink">{formatPct(group.subtotal.share)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-ink" title={BILL_NOTE}>{billPerVisit(group.subtotal.billVisits, group.subtotal.billRevenue, group.subtotal.billSelfPay, group.subtotal.billInsured)}</td>
                <td className="px-3 py-2 text-right text-ink">—</td>
              </tr>
              {open ? group.rows.map((row) => (
                <tr key={row.name} className="border-t border-line bg-paper">
                  {cells(row, row.visits === 0)}
                </tr>
              )) : null}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
