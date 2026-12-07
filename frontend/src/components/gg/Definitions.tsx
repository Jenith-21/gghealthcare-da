export function Definitions({ title, notes = [] }: { title: string; notes?: string[] }) {
  const shared = [
    "Revenue is the Xero invoice linked to the visit, net of discounts and credit notes. Shared insurer invoices are split equally across that day's patients.",
    "Late-month visits may still be Booked, so the latest month is understated.",
    "Margin and profit are not in this data. Ask the clinic for costs per service.",
    "Marketing spend, enquiries, cancellations and did-not-attends are not in this export.",
    ...notes,
  ]
  return (
    <details className="border border-line bg-paper px-5 py-4">
      <summary className="cursor-pointer text-[13px] text-[#243044]">{title}</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-[#243044]">
        {shared.map((note) => <li key={note}>{note}</li>)}
      </ul>
    </details>
  )
}
