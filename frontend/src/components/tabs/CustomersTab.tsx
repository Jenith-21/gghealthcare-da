import { useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  averageBookingsByMembershipHistory,
  customerGroups,
  formerPayersLeftOut,
  formatCount,
  giftedComplimentaryNote,
  formatDecimal,
  formatMoney,
  formatMoneyCompact,
  formatPct,
  revenueSegments,
  segmentDefinitions,
  sourceFileNotes,
  valueByCustomerType,
  allTimeBadge,
  type BookingAverageRow,
  type CustomerGroupRow,
  type SegmentRow,
  type ValueTypeRow,
} from "../../lib/whq-data"
import { breakdownBookingGroup, breakdownGroup, breakdownSegment, breakdownValueType } from "../../lib/whq-breakdown"
import { useScope } from "../../lib/whq-scope"
import { RetargetTable } from "../RetargetTable"
import { chartRow, useOpenBreakdown } from "../BreakdownDialog"
import { MultiSelect, ResetButton } from "../FilterBar"
import { WhqTip } from "../WhqTip"
import { GOLD, GREY, GRID, NAVY, Panel, axisTick, DataTable } from "../widgets"

const segmentColours = [NAVY, GOLD, GREY, "#E7E0D4"]

const dataNotes = [
  "Customers are linked by the same anonymised ID across Memberpress, Memberful and both WooCommerce sites. Duplicate orders from the two WooCommerce exports were removed.",
  "Memberpress product IDs: 96384 Monthly (£20), 96386 Annual (£190), 96385 Free, 96387 Gold Star WHQer Bursary (free for 1 year).",
  "The WooCommerce export lists only the first item per order, so revenue uses the order total.",
  "About 430 retreat bookings since June 2026 have no location or date.",
  "Refunded, cancelled and failed orders are excluded. Memberful bursary donations count as other revenue.",
  "Periods: Memberpress payments 13 Feb 2024 – 10 Oct 2026 (switched off 7 May 2026), Memberful 8 May 2026 – 27 Nov 2026, shop orders 23 Sep 2024 – 24 Nov 2026.",
]

export function CustomersTab() {
  const { data } = useScope()
  const open = useOpenBreakdown()
  const [selected, setSelected] = useState<string[]>([])
  const segments = revenueSegments(data)
  const groups = customerGroups(data, selected)
  const badge = allTimeBadge(data)
  return (
    <div className="space-y-8">
      <Panel title="Revenue segments" aside={segmentDefinitions()} badge={badge}>
        <div className="mb-4 h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={segments} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="segment" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoneyCompact(Number(value))} width={48} />
              <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatMoney} />} />
              <Bar dataKey="revenue" name="Revenue" isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<SegmentRow>(item); if (row) open(breakdownSegment(data, row.segment)) }}>
                {segments.map((segment, index) => (
                  <Cell key={segment.segment} fill={segmentColours[index % segmentColours.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <DataTable
          rows={segments}
          filename="revenue-segments.csv"
          searchText={(row) => row.segment}
          initialSort="segment"
          initialAscending
          onRow={(row) => open(breakdownSegment(data, row.segment))}
          columns={[
            { key: "segment", header: "Segment", sort: (row: SegmentRow) => row.segment, render: (row) => row.segment },
            { key: "customers", header: "Customers", align: "right", sort: (row: SegmentRow) => row.customers, render: (row) => formatCount(row.customers) },
            { key: "customerShare", header: "% of customers", align: "right", sort: (row: SegmentRow) => row.customerShare ?? -1, render: (row) => formatPct(row.customerShare) },
            { key: "revenue", header: "Revenue", align: "right", sort: (row: SegmentRow) => row.revenue, render: (row) => formatMoney(row.revenue) },
            { key: "revenueShare", header: "% of revenue", align: "right", sort: (row: SegmentRow) => row.revenueShare ?? -1, render: (row) => formatPct(row.revenueShare) },
            { key: "average", header: "Average", align: "right", sort: (row: SegmentRow) => row.average ?? -1, render: (row) => formatMoney(row.average ?? 0) },
            { key: "paidNow", header: "Paid now", align: "right", sort: (row: SegmentRow) => row.paidNow, render: (row) => formatCount(row.paidNow) },
            { key: "retreatCustomers", header: "Retreat customers", align: "right", sort: (row: SegmentRow) => row.retreatCustomers, render: (row) => formatCount(row.retreatCustomers) },
          ]}
        />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Value by customer type" aside="Mean total revenue" badge={badge}>
          <DataTable
            rows={valueByCustomerType(data).map((row, index) => ({ ...row, sequence: index }))}
            filename="value-by-type.csv"
            searchText={(row) => row.type}
            initialSort="sequence"
            initialAscending
            onRow={(row) => open(breakdownValueType(data, row.type))}
            columns={[
              { key: "sequence", header: "Type", sort: (row: ValueTypeRow & { sequence: number }) => row.sequence, csv: (row) => row.type, render: (row) => row.type },
              { key: "customers", header: "Customers", align: "right", sort: (row: ValueTypeRow) => row.customers, render: (row) => formatCount(row.customers) },
              { key: "average", header: "Average revenue", align: "right", sort: (row: ValueTypeRow) => row.average ?? -1, render: (row) => formatMoney(row.average ?? 0) },
            ]}
          />
        </Panel>
        <Panel title="Average retreat bookings" aside="Retreat customers only" badge={badge}>
          <DataTable
            rows={averageBookingsByMembershipHistory(data)}
            filename="average-bookings.csv"
            searchText={(row) => row.type}
            initialSort="average"
            onRow={(row) => open(breakdownBookingGroup(data, row.type))}
            columns={[
              { key: "type", header: "Retreat customers", sort: (row: BookingAverageRow) => row.type, render: (row) => row.type },
              { key: "customers", header: "Customers", align: "right", sort: (row: BookingAverageRow) => row.customers, render: (row) => formatCount(row.customers) },
              { key: "average", header: "Average bookings", align: "right", sort: (row: BookingAverageRow) => row.average ?? -1, render: (row) => formatDecimal(row.average) },
            ]}
          />
        </Panel>
      </div>

      <Panel title="Customer groups" badge={badge}>
        <p className="mb-3 text-[14px] leading-relaxed text-[#243044]">Former payers: {giftedComplimentaryNote(formerPayersLeftOut(data))}</p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <MultiSelect label="Segment" options={["A", "B", "C", "D"]} selected={selected} onChange={setSelected} />
          <ResetButton onClick={() => setSelected([])} />
        </div>
        <DataTable
          rows={groups.map((row, index) => ({ ...row, sequence: index }))}
          filename="customer-groups.csv"
          searchText={(row) => row.group}
          initialSort="sequence"
          initialAscending
          onRow={(row) => open(breakdownGroup(data, row.group, selected))}
          columns={[
            { key: "sequence", header: "Group", sort: (row: CustomerGroupRow & { sequence: number }) => row.sequence, csv: (row) => row.group, render: (row) => row.group },
            { key: "customers", header: "Customers", align: "right", sort: (row: CustomerGroupRow) => row.customers, render: (row) => formatCount(row.customers) },
            { key: "revenue", header: "Revenue", align: "right", sort: (row: CustomerGroupRow) => row.revenue, render: (row) => formatMoney(row.revenue) },
            { key: "average", header: "Average", align: "right", sort: (row: CustomerGroupRow) => row.average ?? -1, render: (row) => formatMoney(row.average ?? 0) },
            ...(["A", "B", "C", "D"] as const).map((segment) => ({
              key: segment,
              header: segment,
              align: "right" as const,
              sort: (row: CustomerGroupRow) => row.segments.find((item) => item.segment === segment)?.customers ?? 0,
              render: (row: CustomerGroupRow) => formatCount(row.segments.find((item) => item.segment === segment)?.customers ?? 0),
            })),
          ]}
        />
      </Panel>

      <RetargetTable />

      <details className="border border-line bg-paper px-5 py-4">
        <summary className="cursor-pointer font-serif text-[22px] text-ink">Data notes</summary>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-[#243044]">
          {dataNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <h3 className="mt-5 font-serif text-[18px] text-ink">Source files</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-[#243044]">
          {sourceFileNotes().map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}
