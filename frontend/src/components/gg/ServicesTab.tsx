import { useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { HISTORY_NOTE, services } from "../../lib/gg/analytics"
import { servicesBreakdowns } from "../../lib/gg/breakdowns"
import { formatCount, formatExactMoney, formatPct, formatSignedPct } from "../../lib/gg/format"
import { formatCompact } from "../../lib/money"
import type { Dataset, Range } from "../../lib/gg/prepare"
import { DataTable, GREY, GRID, NAVY, Panel, axisTick } from "../widgets"
import { BreakdownModal, useItemDetail } from "./Breakdown"
import { Definitions } from "./Definitions"
import { GgTip, PanelBody, fromBar, showNumber } from "./bits"

const serviceTitles = {
  revenue: "Revenue by service line",
  entries: "Entry bookings",
} as const

export function ServicesTab({ dataset, range }: { dataset: Dataset | null; range: Range | null }) {
  const view = useMemo(() => (dataset && range ? services(dataset.visits, dataset.prices, range) : null), [dataset, range])
  const parts = useMemo(() => (dataset && range ? servicesBreakdowns(dataset.visits, dataset.prices, range) : null), [dataset, range])
  const [openId, setOpenId] = useState<keyof typeof serviceTitles | null>(null)
  const { detail, show, clearDetail } = useItemDetail(dataset, range)
  const ready = view != null
  const popup = detail ?? (openId && parts ? { title: serviceTitles[openId], view: parts[openId] } : null)
  const openChart = (id: keyof typeof serviceTitles) => { clearDetail(); setOpenId(id) }
  const openItem = (kind: string, key: string, title = key) => { setOpenId(null); show(kind, key, title) }
  const empty = ready && view.rows.every((row) => row.visits === 0 && row.revenue === 0)
  const scoreColumns = useMemo(() => [
    { key: "service", header: "Service", sort: (row: NonNullable<typeof view>["rows"][number]) => row.service, render: (row: NonNullable<typeof view>["rows"][number]) => row.service },
    { key: "comparisonRevenue", header: "Revenue, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.comparisonRevenue ?? -1, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.comparisonRevenue, formatExactMoney) },
    { key: "revenue", header: "Revenue, current", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.revenue, render: (row: NonNullable<typeof view>["rows"][number]) => formatExactMoney(row.revenue) },
    { key: "revenueChange", header: "Rev. chg %", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.revenueChange ?? -9999, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.revenueChange, formatSignedPct) },
    { key: "comparisonVisits", header: "Visits, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.comparisonVisits ?? -1, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.comparisonVisits, formatCount) },
    { key: "visits", header: "Visits, current", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.visits, render: (row: NonNullable<typeof view>["rows"][number]) => formatCount(row.visits) },
    { key: "visitsChange", header: "Visits chg %", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.visitsChange ?? -9999, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.visitsChange, formatSignedPct) },
    { key: "average", header: "Avg per visit", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.average ?? -1, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.average, formatExactMoney) },
    { key: "revenueShare", header: "Share of revenue", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.revenueShare, render: (row: NonNullable<typeof view>["rows"][number]) => formatPct(row.revenueShare) },
    { key: "visitShare", header: "Share of visits", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.visitShare, render: (row: NonNullable<typeof view>["rows"][number]) => formatPct(row.visitShare) },
    { key: "comparisonPatients", header: "Patients, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.comparisonPatients ?? -1, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.comparisonPatients, formatCount) },
    { key: "patients", header: "Patients, current", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.patients, render: (row: NonNullable<typeof view>["rows"][number]) => formatCount(row.patients) },
    { key: "patientChange", header: "Patients chg %", align: "right" as const, sort: (row: NonNullable<typeof view>["rows"][number]) => row.comparisonPatients == null || row.comparisonPatients === 0 ? -9999 : ((row.patients - row.comparisonPatients) / row.comparisonPatients) * 100, render: (row: NonNullable<typeof view>["rows"][number]) => showNumber(row.comparisonPatients == null || row.comparisonPatients === 0 ? null : ((row.patients - row.comparisonPatients) / row.comparisonPatients) * 100, formatSignedPct) },
  ], [])
  const serviceChart = (view?.rows ?? []).map((row) => ({ service: row.service, current: row.revenue, previous: row.comparisonRevenue ?? 0 }))
  return (
    <div className="space-y-8">
      <Panel title="Revenue by service line" aside="Comparison in grey, current in navy." onClick={parts ? () => openChart("revenue") : undefined}>
        {!ready ? <p className="py-8 text-[13px] text-taupe">Loading…</p> : !view.enough ? <p className="mb-3 text-[12px] text-taupe">{HISTORY_NOTE}</p> : null}
        <PanelBody ready={ready} empty={empty} height={Math.max(300, serviceChart.length * 36)}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serviceChart} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} />
              <YAxis type="category" dataKey="service" width={190} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {view?.enough ? <Bar dataKey="previous" name="Comparison" fill={GREY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { service: string }) => openItem("service", row.service))} /> : null}
              <Bar dataKey="current" name="Current" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { service: string }) => openItem("service", row.service))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Entry bookings" aside="Sorted by % change" onClick={parts ? () => openChart("entries") : undefined}>
        <PanelBody ready={ready} empty={empty} height={360}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.entries ?? []} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="label" width={210} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {view?.enough ? <Bar dataKey="previous" name="Comparison" fill={GREY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("entry", row.label))} /> : null}
              <Bar dataKey="current" name="Current" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { label: string }) => openItem("entry", row.label))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Service scorecard" onClick={parts ? () => openChart("revenue") : undefined}>
        {ready ? <DataTable rows={view.rows} columns={scoreColumns} searchText={(row) => row.service} filename="gg-services.csv" initialSort="revenue" emptyLabel="No visits in this date range." onRow={(row) => openItem("service", row.service)} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>

      <Definitions title="How services are calculated" notes={["The full treatment list is on the Sales story tab. Tests added during a visit can push an invoice above the list price."]} />
      {popup ? <BreakdownModal title={popup.title} view={popup.view} onClose={() => { clearDetail(); setOpenId(null) }} /> : null}
    </div>
  )
}
