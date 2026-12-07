import { useEffect } from "react"
import { createPortal } from "react-dom"
import { ESTIMATE_NOTE, billLabel, type PatientDetail, type PatientStatus } from "../../lib/gg/analytics"
import { formatCount, formatDay, formatExactMoney, formatPence, formatPct } from "../../lib/gg/format"
import { feeTitle } from "../../lib/gg/journeys"

export function StatusPill({ status }: { status: PatientStatus }) {
  const active = status === "Active"
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-up/10 text-up" : "bg-down/10 text-down"}`}>{status}</span>
}

export function PatientPanel({ detail, onClose, onMove }: { detail: PatientDetail; onClose: () => void; onMove: (delta: number) => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return
      if (event.key === "Escape") onClose()
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        onMove(event.key === "ArrowDown" ? 1 : -1)
      }
    }
    document.addEventListener("keydown", onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, onMove])

  const total = detail.timeline.reduce((sum, row) => sum + row.revenue, 0)
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-[#1A1A1A]/45" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-labelledby="patient-title" className="absolute inset-y-0 right-0 flex w-full max-w-[1080px] flex-col overflow-auto border-l border-line bg-paper px-5 py-5 shadow-lg sm:px-6" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="patient-title" className="font-serif text-[26px] leading-tight text-ink">Patient {detail.id}</h2>
            <div className="mt-2 flex flex-wrap gap-2 text-[12px]">
              <span className="border border-line px-2 py-0.5 text-[#243044]">{detail.payer}</span>
              <StatusPill status={detail.status} />
              <span className="border border-line px-2 py-0.5 text-[#243044]">{detail.firstService}</span>
            </div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="shrink-0 border border-line px-2 py-1 text-[16px] leading-none text-[#243044] hover:border-[#968963]">×</button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Lifetime revenue" value={formatExactMoney(detail.lifetime)} />
          <Tile label="Total visits" value={formatCount(detail.visits)} />
          <Tile label="Days as a patient" value={formatCount(detail.days)} />
          <Tile label="Services used" value={formatCount(detail.services)} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {detail.chips.map((chip, index) => (
            <span key={`${chip.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 ? <span className="text-taupe">→</span> : null}
              <span title={feeTitle(chip.label) || undefined} className="border border-line bg-cream px-2 py-1 text-[12px] text-ink">{chip.label}{chip.count > 1 ? ` ×${chip.count}` : ""}</span>
            </span>
          ))}
        </div>

        <p className="mt-4 text-[12px] text-taupe">Shaded = in selected period</p>
        <div className="mt-2 overflow-auto border border-line">
          <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
            <thead className="bg-[#F4F2EC] text-[11px] uppercase tracking-[0.06em] text-[#243044]">
              <tr>
                {["#", "Date", "Treatment", "Booked as", "Clinician", "Site", "Payer", "Bill", "Running total", "Days since previous visit"].map((header) => (
                  <th key={header} className={`whitespace-nowrap px-3 py-2 font-medium ${header === "#" || header === "Date" || header === "Treatment" || header === "Booked as" || header === "Clinician" || header === "Site" || header === "Payer" ? "text-left" : "text-right"}`}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detail.timeline.map((row, index) => {
                const bill = billLabel(row.basis, row.revenue)
                return (
                  <tr key={`${row.date}-${index}`} className={`border-t border-line ${row.inPeriod ? "bg-cream" : "bg-paper"}`}>
                    <td className="px-3 py-2 tabular-nums text-ink">{index + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-ink">{formatDay(row.date)}</td>
                    <td className="px-3 py-2 text-ink" title={feeTitle(row.treatment) || undefined}>{row.treatment}</td>
                    <td className="px-3 py-2 text-[#243044]">{row.bookedAs}</td>
                    <td className="px-3 py-2 text-[#243044]">{row.clinician}</td>
                    <td className="px-3 py-2 text-[#243044]">{row.site}</td>
                    <td className="px-3 py-2 text-[#243044]">{row.payer}</td>
                    <td className={`px-3 py-2 text-right tabular-nums ${bill.missing ? "text-taupe" : "text-ink"}`}>
                      {bill.text}
                      {bill.estimate ? <span title={ESTIMATE_NOTE} className="ml-1 text-[10px] uppercase tracking-[0.08em] text-taupe">est.</span> : null}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink">{formatPence(row.running)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink">{row.daysSince == null ? "" : formatCount(row.daysSince)}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line bg-[#F4F2EC] font-medium">
                <td className="px-3 py-2 text-ink">Total</td>
                <td />
                <td className="px-3 py-2 text-ink">{formatCount(detail.timeline.length)} visits</td>
                <td colSpan={4} />
                <td className="px-3 py-2 text-right tabular-nums text-ink">{formatPence(total)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        <h3 className="mt-5 font-serif text-[18px] text-ink">Revenue by treatment</h3>
        <table className="mt-2 w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-[0.06em] text-taupe">
            <tr>
              <th className="py-2 pr-3 font-medium">Treatment</th>
              <th className="py-2 pr-3 text-right font-medium">Visits</th>
              <th className="py-2 pr-3 text-right font-medium">Revenue</th>
              <th className="py-2 text-right font-medium">% of this patient's revenue</th>
            </tr>
          </thead>
          <tbody>
            {detail.treatments.map((row) => (
              <tr key={row.treatment} className="border-t border-line">
                <td className="py-2 pr-3 text-ink" title={feeTitle(row.treatment) || undefined}>{row.treatment}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatCount(row.visits)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatExactMoney(row.revenue)}</td>
                <td className="py-2 text-right tabular-nums">{formatPct(row.share)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </aside>
    </div>,
    document.body,
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line border-t-[3px] border-t-[#968963] bg-paper px-3 py-3">
      <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#243044]">{label}</p>
      <p className="mt-2 font-serif text-[22px] leading-none text-ink">{value}</p>
    </div>
  )
}
