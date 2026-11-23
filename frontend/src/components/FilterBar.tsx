import { DEFAULT_FILTERS, compareWindow, type InvoiceSize, type YearCompare } from "../data/sales"
import { useSales } from "../data/SalesContext"

const compares: YearCompare[] = ["overall", "2026-2025", "2026-2024", "2025-2024", "2025-2024-full"]

export function FilterBar() {
  const { filters, setFilters } = useSales()
  return (
    <div className="flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2 border border-line bg-paper p-3 shadow-[0_8px_24px_rgba(26,26,26,0.08)]">
      <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-[#243044]">
        Period
        <select
          value={filters.compare}
          onChange={(event) => setFilters({ compare: event.target.value as YearCompare })}
          className="border border-line bg-paper px-3 py-2 text-[13px] font-normal normal-case tracking-normal text-ink outline-none"
        >
          {compares.map((option) => (
            <option key={option} value={option}>
              {option === "overall" ? `Overall · ${compareWindow(option)}` : compareWindow(option)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-[#243044]">
        Invoices
        <select
          value={filters.invoiceSize}
          onChange={(event) => setFilters({ invoiceSize: event.target.value as InvoiceSize })}
          className="border border-line bg-paper px-3 py-2 text-[13px] font-normal normal-case tracking-normal text-ink outline-none"
        >
          <option value="all">All invoices</option>
          <option value="big">Only big invoices</option>
          <option value="small">Only small invoices</option>
        </select>
        <span className="text-[12px] font-normal normal-case tracking-normal text-taupe">Big means the invoice adds up to £20,000 or more. A machine can sit on a smaller invoice.</span>
      </label>
      <Toggle label="Include finance houses" pressed={filters.includeFinance} onClick={() => setFilters({ includeFinance: !filters.includeFinance })} />
      <Toggle label="Include Interfood" pressed={filters.includeInterfood} onClick={() => setFilters({ includeInterfood: !filters.includeInterfood })} />
      <button type="button" className="self-start px-1 py-1 text-[13px] text-taupe underline decoration-[#D9CDB8] underline-offset-2" onClick={() => setFilters(DEFAULT_FILTERS)}>
        Reset
      </button>
    </div>
  )
}

function Toggle({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`border px-3 py-2 text-left text-[13px] ${pressed ? "border-[#968963] bg-[#F4F2EC] text-[#243044]" : "border-line bg-paper text-taupe"}`}
    >
      {pressed ? "☑" : "☐"} {label}
    </button>
  )
}
