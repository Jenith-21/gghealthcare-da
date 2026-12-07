import { useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { consultantTreatments, operations, type ConsultantMix } from "../../lib/gg/analytics"
import { operationsBreakdowns, type BreakdownView } from "../../lib/gg/breakdowns"
import { formatCount, formatExactMoney, formatOneDecimal, formatPct, formatSignedPct, formatTileMoney } from "../../lib/gg/format"
import { formatCompact } from "../../lib/money"
import { daysInclusive, type Dataset, type Range } from "../../lib/gg/prepare"
import { ChartTip, DataTable, GOLD, GOLD_DEEP, GREEN, GREY, GRID, KpiCard, NAVY, Panel, RED, axisTick, deltaFrom } from "../widgets"
import { BreakdownModal, useItemDetail } from "./Breakdown"
import { Definitions } from "./Definitions"
import { GgTip, PanelBody, fromBar, showNumber } from "./bits"

const SLICE_COLOURS = [NAVY, GOLD, GREEN, "#5C6B7A", GOLD_DEEP, RED, "#9A8B73", "#4E6A86"]
const DONUT_KEEP = 8

const operationTitles = {
  clinicians: "Clinician revenue",
  sites: "Sites",
  payers: "Payer mix",
  weekdays: "Weekly pattern",
  uninvoiced: "Visits with no matching invoice",
  upside: "Combined indicative upside per year",
} as const

export function OperationsTab({ dataset, range }: { dataset: Dataset | null; range: Range | null }) {
  const view = useMemo(() => (dataset && range ? operations(dataset.visits, range) : null), [dataset, range])
  const parts = useMemo(() => (dataset && range ? operationsBreakdowns(dataset.visits, range) : null), [dataset, range])
  const mixes = useMemo(() => (dataset && range ? consultantTreatments(dataset.visits, range) : []), [dataset, range])
  const [picked, setPicked] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const ready = view != null
  const selected = mixes.find((row) => row.clinician === picked) ?? mixes[0] ?? null
  const donut = useMemo(() => donutSlices(selected), [selected])
  const treatmentRows = useMemo(() => (selected ? selected.treatments.map((row, index) => ({ ...row, color: index < DONUT_KEEP ? SLICE_COLOURS[index] : GREY })) : []), [selected])
  const { detail, show, clearDetail } = useItemDetail(dataset, range)
  const open = openId === "mix" && selected
    ? { title: `${selected.clinician} treatments`, view: treatmentView(selected) }
    : openId && parts && view && range ? operationPick(openId, parts, view, range) : null
  const popup = detail ?? open
  const openChart = (id: string) => { clearDetail(); setOpenId(id) }
  const openItem = (kind: string, key: string, title = key, scope?: string) => { setOpenId(null); show(kind, key, title, scope) }
  const empty = ready && view.sites.every((row) => row.visits === 0)
  const siteColumns = useMemo(() => [
    { key: "site", header: "Site", sort: (row: NonNullable<typeof view>["sites"][number]) => row.site, render: (row: NonNullable<typeof view>["sites"][number]) => row.site },
    { key: "previous", header: "Revenue, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["sites"][number]) => row.previous ?? -1, render: (row: NonNullable<typeof view>["sites"][number]) => showNumber(row.previous, formatExactMoney) },
    { key: "revenue", header: "Revenue, current", align: "right" as const, sort: (row: NonNullable<typeof view>["sites"][number]) => row.revenue, render: (row: NonNullable<typeof view>["sites"][number]) => formatExactMoney(row.revenue) },
    { key: "change", header: "% change", align: "right" as const, sort: (row: NonNullable<typeof view>["sites"][number]) => row.change ?? -9999, render: (row: NonNullable<typeof view>["sites"][number]) => showNumber(row.change, formatSignedPct) },
    { key: "visits", header: "Visits", align: "right" as const, sort: (row: NonNullable<typeof view>["sites"][number]) => row.visits, render: (row: NonNullable<typeof view>["sites"][number]) => formatCount(row.visits) },
    { key: "average", header: "Average per visit", align: "right" as const, sort: (row: NonNullable<typeof view>["sites"][number]) => row.average ?? -1, render: (row: NonNullable<typeof view>["sites"][number]) => showNumber(row.average, formatExactMoney) },
  ], [])
  const payerColumns = useMemo(() => [
    { key: "payer", header: "Payer", sort: (row: NonNullable<typeof view>["payers"][number]) => row.payer, render: (row: NonNullable<typeof view>["payers"][number]) => row.payer },
    { key: "previous", header: "Revenue, comparison", align: "right" as const, sort: (row: NonNullable<typeof view>["payers"][number]) => row.previous ?? -1, render: (row: NonNullable<typeof view>["payers"][number]) => showNumber(row.previous, formatExactMoney) },
    { key: "current", header: "Revenue, current", align: "right" as const, sort: (row: NonNullable<typeof view>["payers"][number]) => row.current, render: (row: NonNullable<typeof view>["payers"][number]) => formatExactMoney(row.current) },
    { key: "change", header: "% change", align: "right" as const, sort: (row: NonNullable<typeof view>["payers"][number]) => row.change ?? -9999, render: (row: NonNullable<typeof view>["payers"][number]) => showNumber(row.change, formatSignedPct) },
  ], [])
  const treatmentColumns = useMemo(() => [
    { key: "treatment", header: "Treatment", sort: (row: (typeof treatmentRows)[number]) => row.treatment, render: (row: (typeof treatmentRows)[number]) => <span className="inline-flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: row.color }} />{row.treatment}</span> },
    { key: "visits", header: "Appointments", align: "right" as const, sort: (row: (typeof treatmentRows)[number]) => row.visits, render: (row: (typeof treatmentRows)[number]) => formatCount(row.visits) },
    { key: "visitShare", header: "% of appointments", align: "right" as const, sort: (row: (typeof treatmentRows)[number]) => row.visitShare, render: (row: (typeof treatmentRows)[number]) => formatPct(row.visitShare) },
    { key: "revenue", header: "Revenue", align: "right" as const, sort: (row: (typeof treatmentRows)[number]) => row.revenue, render: (row: (typeof treatmentRows)[number]) => formatExactMoney(row.revenue) },
    { key: "revenueShare", header: "% of revenue", align: "right" as const, sort: (row: (typeof treatmentRows)[number]) => row.revenueShare, render: (row: (typeof treatmentRows)[number]) => formatPct(row.revenueShare) },
  ], [])
  const missingColumns = useMemo(() => [
    { key: "service", header: "Service", sort: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.service, render: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.service },
    { key: "visits", header: "Visits", align: "right" as const, sort: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.visits, render: (row: NonNullable<typeof view>["uninvoiced"][number]) => formatCount(row.visits) },
    { key: "selfPay", header: "Self-pay", align: "right" as const, sort: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.selfPay, render: (row: NonNullable<typeof view>["uninvoiced"][number]) => formatCount(row.selfPay) },
    { key: "insured", header: "Insured", align: "right" as const, sort: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.insured, render: (row: NonNullable<typeof view>["uninvoiced"][number]) => formatCount(row.insured) },
    { key: "estimated", header: "Estimated value", align: "right" as const, sort: (row: NonNullable<typeof view>["uninvoiced"][number]) => row.estimated, render: (row: NonNullable<typeof view>["uninvoiced"][number]) => formatExactMoney(row.estimated) },
  ], [])
  return (
    <div className="space-y-8">
      <Panel title="Clinician revenue" aside={view?.leadCaption ?? "Top 12 clinicians in this period."} onClick={parts ? () => openChart("clinicians") : undefined}>
        <PanelBody ready={ready} empty={empty} height={420}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.clinicians ?? []} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} />
              <YAxis type="category" dataKey="clinician" width={160} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {view?.enough ? <Bar dataKey="previous" name="Comparison" fill={GREY} cursor="pointer" isAnimationActive={false} barSize={8} onClick={(data, _index, event) => fromBar(data, event, (row: { clinician: string }) => openItem("clinician", row.clinician))} /> : null}
              <Bar dataKey="current" name="Current" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={8} onClick={(data, _index, event) => fromBar(data, event, (row: { clinician: string }) => openItem("clinician", row.clinician))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Treatments by consultant" aside="Appointment types in this range" onClick={selected ? () => openChart("mix") : undefined}>
        <div onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
          <label className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-[#243044]">
            Consultant
            <select
              value={selected?.clinician ?? ""}
              onChange={(event) => setPicked(event.target.value)}
              disabled={!mixes.length}
              className="max-w-full border border-line bg-paper px-2 py-1 text-[13px] text-ink"
            >
              {mixes.map((row) => (
                <option key={row.clinician} value={row.clinician}>{row.clinician}</option>
              ))}
            </select>
          </label>
        </div>
        <PanelBody ready={ready} empty={!selected} height={320}>
          <div className="relative h-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donut} dataKey={selected?.revenue ? "revenue" : "visits"} nameKey="treatment" innerRadius="58%" outerRadius="82%" paddingAngle={donut.length > 1 ? 1 : 0} stroke="#FDFCF8" isAnimationActive={false} cursor="pointer" onClick={(data, _index, event) => { event.stopPropagation(); const treatment = String(data?.payload?.treatment ?? data?.name ?? ""); if (!treatment || !selected) return; const other = treatment.startsWith("Other"); openItem(other ? "treatment-other" : "treatment", treatment, `${selected.clinician} · ${treatment}`, selected.clinician) }}>
                  {donut.map((slice) => (
                    <Cell key={slice.treatment} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={(props) => {
                  const point = props.payload?.[0]?.payload as (typeof donut)[number] | undefined
                  if (!props.active || !point) return null
                  return (
                    <ChartTip
                      label={point.treatment}
                      rows={[
                        { name: "Revenue", value: formatExactMoney(point.revenue), color: point.color },
                        { name: "Share of revenue", value: formatPct(point.revenueShare) },
                        { name: "Appointments", value: formatCount(point.visits) },
                        { name: "Share of appointments", value: formatPct(point.visitShare) },
                      ]}
                    />
                  )
                }} />
              </PieChart>
            </ResponsiveContainer>
            {selected ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="font-serif text-[22px] leading-none text-ink">{formatTileMoney(selected.revenue)}</p>
                <p className="mt-1 text-[12px] text-taupe">{formatCount(selected.visits)} appointments</p>
              </div>
            ) : null}
          </div>
        </PanelBody>
        {selected?.treatments[0] ? (
          <p className="mt-3 text-[13px] leading-relaxed text-[#243044]">
            {selected.clinician} billed {formatExactMoney(selected.revenue)} across {formatCount(selected.visits)} appointments. {selected.treatments[0].treatment} is {formatPct(selected.treatments[0].revenueShare)} of that revenue and {formatPct(selected.treatments[0].visitShare)} of the appointments ({formatCount(selected.treatments[0].visits)}).
            {selected.treatments.length > DONUT_KEEP ? ` The ring groups the smaller ${formatCount(selected.treatments.length - DONUT_KEEP)} treatments as Other. The table lists every appointment type.` : ""}
          </p>
        ) : null}
        {ready && selected ? (
          <div className="mt-4" onClick={(event) => event.stopPropagation()}>
            <DataTable rows={treatmentRows} columns={treatmentColumns} searchText={(row) => row.treatment} filename="gg-consultant-treatments.csv" initialSort="revenue" emptyLabel="No visits in this date range." onRow={(row) => selected && openItem("treatment", row.treatment, `${selected.clinician} · ${row.treatment}`, selected.clinician)} />
          </div>
        ) : null}
      </Panel>

      <Panel title="Sites" onClick={parts ? () => openChart("sites") : undefined}>
        {ready ? <DataTable rows={view.sites} columns={siteColumns} searchText={(row) => row.site} filename="gg-sites.csv" initialSort="revenue" emptyLabel="No visits in this date range." onRow={(row) => openItem("site", row.site)} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>

      <Panel title="Payer mix" onClick={parts ? () => openChart("payers") : undefined}>
        {ready ? <DataTable rows={view.payers} columns={payerColumns} searchText={(row) => row.payer} filename="gg-payers.csv" initialSort="current" emptyLabel="No visits in this date range." onRow={(row) => openItem("payer", row.payer)} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>

      <Panel title="Weekly pattern" aside="Average appointments per open day" onClick={parts ? () => openChart("weekdays") : undefined}>
        <PanelBody ready={ready} empty={empty} height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.weekdays ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="weekday" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatOneDecimal} />} />
              <Bar dataKey="average" name="Appointments per open day" fill={GOLD} cursor="pointer" isAnimationActive={false} onClick={(data, _index, event) => fromBar(data, event, (row: { weekday: string }) => openItem("weekday", row.weekday))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Visits with no matching invoice" aside="More than 30 days before the end of the export" onClick={parts ? () => openChart("uninvoiced") : undefined}>
        {ready ? <DataTable rows={view.uninvoiced} columns={missingColumns} searchText={(row) => row.service} filename="gg-uninvoiced.csv" initialSort="estimated" emptyLabel="No unmatched invoices in this range." onRow={(row) => openItem("uninvoiced", row.service, `Uninvoiced · ${row.service}`)} /> : <p className="py-8 text-[13px] text-taupe">Loading…</p>}
      </Panel>

      <Panel title="Growth levers" aside="Indicative, sized from this range" onClick={parts ? () => openChart("upside") : undefined}>
        {!ready ? <p className="py-8 text-[13px] text-taupe">Loading…</p> : view.levers.length === 0 ? <p className="py-8 text-[13px] text-taupe">None of the lever rules apply in this range.</p> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {view.levers.map((lever, index) => (
              <article key={lever.title} role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); openChart(`lever-${index}`) }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); openChart(`lever-${index}`) } }} className="cursor-pointer border border-line bg-paper px-4 py-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#968963]">{lever.title}</p>
                  <span className="shrink-0 rounded-sm border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-taupe">Details</span>
                </div>
                <p className="mt-2 font-serif text-[26px] text-ink">{formatTileMoney(lever.value)}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-[#243044]">{lever.logic}</p>
              </article>
            ))}
          </div>
        )}
        {view ? (
          <div className="mt-4 max-w-md">
            <KpiCard
              label="Combined indicative upside per year"
              value={formatTileMoney(view.upside)}
              lines={[{ text: view.revenueChange == null ? "n/a — not enough history" : `Revenue change ${formatExactMoney(view.revenueChange)}`, direction: deltaFrom(view.revenueChange), good: "up" }]}
              caption={view.upsideLogic}
              onClick={parts ? () => openChart("upside") : undefined}
            />
          </div>
        ) : null}
      </Panel>
      <Definitions title="How operations are calculated" notes={["Missing invoices are a list to check. Many insured visits sit inside a shared insurer invoice, so the estimate is not confirmed lost revenue.", "Growth levers are indicative. Each card states the assumption used to size it."]} />
      {popup ? <BreakdownModal title={popup.title} view={popup.view} onClose={() => { clearDetail(); setOpenId(null) }} /> : null}
    </div>
  )
}

function donutSlices(selected: ConsultantMix | null) {
  if (!selected) return []
  const shown = selected.treatments.slice(0, DONUT_KEEP)
  const hidden = selected.treatments.slice(DONUT_KEEP)
  const slices = shown.map((row, index) => ({ ...row, color: SLICE_COLOURS[index] }))
  if (hidden.length) {
    const revenue = hidden.reduce((sum, row) => sum + row.revenue, 0)
    const visits = hidden.reduce((sum, row) => sum + row.visits, 0)
    slices.push({
      treatment: `Other (${formatCount(hidden.length)})`,
      revenue,
      visits,
      revenueShare: selected.revenue ? (revenue / selected.revenue) * 100 : 0,
      visitShare: selected.visits ? (visits / selected.visits) * 100 : 0,
      color: GREY,
    })
  }
  return slices
}

function treatmentView(selected: ConsultantMix): BreakdownView {
  const lead = selected.treatments[0]
  return {
    sentence: lead
      ? `${selected.clinician} billed ${formatExactMoney(selected.revenue)} across ${formatCount(selected.visits)} appointments. ${lead.treatment} is the largest, ${formatPct(lead.revenueShare)} of revenue from ${formatCount(lead.visits)} appointments.`
      : "No visits in this date range.",
    valueHeader: "Revenue",
    shareHeader: "Share · appointments",
    slices: selected.treatments.map((row) => ({
      label: row.treatment,
      value: formatExactMoney(row.revenue),
      share: `${formatPct(row.revenueShare)} of revenue · ${formatCount(row.visits)} appointments (${formatPct(row.visitShare)})`,
      amount: row.revenue,
    })),
  }
}

function operationPick(id: string, parts: ReturnType<typeof operationsBreakdowns>, view: NonNullable<ReturnType<typeof operations>>, range: Range): { title: string; view: BreakdownView } | null {
  if (id in operationTitles) {
    const key = id as keyof typeof operationTitles
    return { title: operationTitles[key], view: parts[key] }
  }
  if (id.startsWith("lever-")) {
    const lever = view.levers[Number(id.slice(6))]
    if (!lever) return null
    const days = Math.max(1, daysInclusive(range.start, range.end))
    const factor = 365 / days
    return {
      title: lever.title,
      view: {
        sentence: lever.logic,
        valueHeader: "Value",
        shareHeader: "How it is sized",
        slices: [
          { label: "In this period", value: formatExactMoney(lever.value), share: `${formatCount(days)} days in the range`, amount: lever.value },
          { label: "Per year", value: formatTileMoney(lever.value * factor), share: "Period value × 365 / days in the range", amount: lever.value * factor },
        ],
      },
    }
  }
  return null
}
