import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { itemBreakdown, type BreakdownView } from "../../lib/gg/breakdowns"
import type { Dataset, Range } from "../../lib/gg/prepare"

export function useItemDetail(dataset: Dataset | null, range: Range | null) {
  const [detail, setDetail] = useState<{ title: string; view: BreakdownView } | null>(null)
  const show = (kind: string, key: string, title = key, scope?: string) => {
    if (!dataset || !range) return
    const view = itemBreakdown(dataset.visits, range, kind, key, scope)
    if (view) setDetail({ title, view })
  }
  return { detail, show, clearDetail: () => setDetail(null) }
}

export function BreakdownModal({ title, view, onClose }: { title: string; view: BreakdownView; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-auto bg-[#1A1A1A]/45 px-4 py-8 sm:py-12" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="breakdown-title" className="w-full max-w-3xl border border-line bg-paper px-5 py-5 shadow-lg sm:px-6" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#968963]">Behind this figure</p>
            <h2 id="breakdown-title" className="mt-1 font-serif text-[26px] leading-tight text-ink">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 border border-line px-2.5 py-1 text-[12px] text-[#243044] hover:border-[#968963]">
            Close
          </button>
        </div>
        <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[#243044]">{view.sentence}</p>
        {view.slices.length ? (
          <div className={view.slices.length > 8 ? "mt-4 max-h-[50vh] overflow-auto" : "mt-4"}>
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 bg-paper text-[10px] uppercase tracking-[0.12em] text-taupe">
                <tr>
                  <th className="py-2 pr-3 font-medium"> </th>
                  <th className="py-2 pr-3 text-right font-medium">{view.valueHeader}</th>
                  <th className="py-2 text-right font-medium">{view.shareHeader}</th>
                </tr>
              </thead>
              <tbody>
                {view.slices.map((slice) => (
                  <tr key={slice.label} className="border-t border-line align-top">
                    <td className="py-2 pr-3 text-ink">{slice.label}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-[#243044]">{slice.value}</td>
                    <td className="max-w-[280px] py-2 text-right text-taupe">{slice.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="mt-4 text-[12px] leading-relaxed text-taupe">Uses the date range selected on this tab, and the same rules as the figure you clicked.</p>
      </div>
    </div>,
    document.body,
  )
}
