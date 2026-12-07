import { useMemo, useState } from "react"
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { FIRST_TIME_NOTE, HISTORY_NOTE, overview } from "../../lib/gg/analytics"
import { overviewBreakdowns, type BreakdownView } from "../../lib/gg/breakdowns"
import { formatExactMoney, formatPct, formatTileMoney, formatCount } from "../../lib/gg/format"
import { formatCompact } from "../../lib/money"
import type { Dataset, Range } from "../../lib/gg/prepare"
import { GOLD, GREEN, GREY, GRID, KpiCard, NAVY, Panel, RED, axisTick } from "../widgets"
import { BreakdownModal, useItemDetail } from "./Breakdown"
import { Definitions } from "./Definitions"
import { GgTip, PanelBody, changeLine, fromBar, monthLabel, previousCaption } from "./bits"

const tiles = [
  { key: "revenue", label: "Revenue", format: formatTileMoney, good: "up" },
  { key: "appointments", label: "Appointments", format: formatCount, good: "up" },
  { key: "patients", label: "Patients seen (new + returning)", hint: "Each patient is counted once in this period, whether this was their first visit or they had already been seen.", format: formatCount, good: "up" },
  { key: "revenuePerAppointment", label: "Revenue per appointment", format: formatTileMoney, good: "up" },
  { key: "revenuePerPatient", label: "Revenue per patient", format: formatTileMoney, good: "up" },
  { key: "gynaeInitials", label: "Gynae initial consultations", format: formatCount, good: "up" },
  { key: "firstTimePatients", label: "First-time patients", format: formatCount, good: "up" },
  { key: "returnedShare", label: "Comparison patients who returned", format: (value: number) => formatPct(value), good: "up" },
  { key: "insuredShare", label: "Insured share of revenue", format: (value: number) => formatPct(value), good: "neutral" },
  { key: "leadShare", label: "Lead-consultant share of revenue", format: (value: number) => formatPct(value), good: "down" },
] as const

const chartTitles = {
  monthly: "Monthly revenue",
  serviceChange: "Where the change went",
  demand: "New-patient demand",
  mix: "Volume vs value",
} as const

export function OverviewTab({ dataset, range }: { dataset: Dataset | null; range: Range | null }) {
  const view = useMemo(() => (dataset && range ? overview(dataset.visits, range, dataset.prices) : null), [dataset, range])
  const parts = useMemo(() => (dataset && range ? overviewBreakdowns(dataset.visits, range) : null), [dataset, range])
  const [openId, setOpenId] = useState<string | null>(null)
  const { detail, show, clearDetail } = useItemDetail(dataset, range)
  const ready = view != null
  const noVisits = ready && view.kpis.appointments.current === 0
  const open = openId && parts ? overviewPick(openId, parts) : null
  const popup = detail ?? open
  const openChart = (id: string) => { clearDetail(); setOpenId(id) }
  const openItem = (kind: string, key: string, title = key) => { setOpenId(null); show(kind, key, title) }
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tiles.map((tile) => {
          const metric = view?.kpis[tile.key]
          const value = !metric ? "Loading…" : Number.isFinite(metric.current) ? (noVisits && tile.key !== "returnedShare" ? "No visits in this date range." : tile.format(metric.current)) : "n/a"
          return (
            <KpiCard
              key={tile.key}
              label={tile.label}
              value={value}
              lines={metric ? [changeLine(metric, tile.good)] : [{ text: "Loading…", direction: "flat" }]}
              hint={"hint" in tile ? tile.hint : undefined}
              caption={tile.key === "firstTimePatients" ? FIRST_TIME_NOTE : metric ? previousCaption(metric, tile.format) : "Loading…"}
              onClick={parts ? () => openChart(tile.key) : undefined}
            />
          )
        })}
      </div>

      <Panel title="Monthly revenue" aside="Bars, with a 3-month average" onClick={parts ? () => openChart("monthly") : undefined}>
        <PanelBody ready={ready} empty={Boolean(view && view.monthly.every((point) => point.revenue === 0))} height={300}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={view?.monthly ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="month" tick={axisTick} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} width={64} />
              <Tooltip content={(props) => <GgTip active={props.active} label={monthLabel(String(props.label ?? ""))} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" cursor="pointer" isAnimationActive={false} onClick={(data, _index, event) => fromBar(data, event, (row: { month: string }) => openItem("month", row.month, monthLabel(row.month)))}>
                {(view?.monthly ?? []).map((point) => (
                  <Cell key={point.month} fill={point.period === "current" ? NAVY : GREY} />
                ))}
              </Bar>
              <Line dataKey="average" name="3-month average" stroke={GOLD} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
              {view?.boundary ? <ReferenceLine x={view.boundary} stroke={RED} strokeDasharray="4 4" /> : null}
            </ComposedChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Where the change went" aside="Current period minus comparison" onClick={parts ? () => openChart("serviceChange") : undefined}>
        {!ready ? (
          <p className="py-8 text-[13px] text-taupe">Loading…</p>
        ) : view.serviceChange == null ? (
          <p className="py-8 text-[13px] text-taupe">{HISTORY_NOTE}</p>
        ) : view.serviceChange.length === 0 ? (
          <p className="py-8 text-[13px] text-taupe">No visits in this date range.</p>
        ) : (
          <div style={{ height: Math.max(280, view.serviceChange.length * 36) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={view.serviceChange} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatCompact(Number(value))} />
                <YAxis type="category" dataKey="service" width={190} tick={axisTick} axisLine={false} tickLine={false} />
                <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
                <Bar dataKey="change" name="Revenue change" cursor="pointer" isAnimationActive={false} barSize={16} onClick={(data, _index, event) => fromBar(data, event, (row: { service: string }) => openItem("change", row.service))}>
                  {view.serviceChange.map((item) => (
                    <Cell key={item.service} fill={item.change < 0 ? RED : GREEN} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel title="New-patient demand" aside="First-time patients. Months before March 2025 are excluded." onClick={parts ? () => openChart("demand") : undefined}>
        <PanelBody ready={ready} empty={noVisits} height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={view?.demand ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="month" tick={axisTick} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={(props) => <GgTip active={props.active} label={monthLabel(String(props.label ?? ""))} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="firstTime" name="First-time patients" stroke={NAVY} strokeWidth={2} isAnimationActive={false} connectNulls={false} dot={(props) => <PointDot {...props} fill={NAVY} onOpen={(month) => openItem("demand", month, monthLabel(month))} />} activeDot={(props) => <PointDot {...props} fill={NAVY} onOpen={(month) => openItem("demand", month, monthLabel(month))} />} />
            </LineChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>

      <Panel title="Volume vs value" aside="Share of visits and share of revenue" onClick={parts ? () => openChart("mix") : undefined}>
        <PanelBody ready={ready} empty={!view?.mix.length} height={Math.max(280, (view?.mix.length ?? 1) * 36)}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={view?.mix ?? []} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} />
              <YAxis type="category" dataKey="service" width={190} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={(value) => formatPct(value)} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="visitShare" name="Share of visits" fill={GREY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { service: string }) => openItem("mix", row.service))} />
              <Bar dataKey="revenueShare" name="Share of revenue" fill={NAVY} cursor="pointer" isAnimationActive={false} barSize={10} onClick={(data, _index, event) => fromBar(data, event, (row: { service: string }) => openItem("mix", row.service))} />
            </BarChart>
          </ResponsiveContainer>
        </PanelBody>
      </Panel>
      <Definitions title="How the overview is calculated" notes={["First-time patients exclude months before March 2025, because earlier months cannot tell a new patient from a returning one."]} />
      {popup ? <BreakdownModal title={popup.title} view={popup.view} onClose={() => { clearDetail(); setOpenId(null) }} /> : null}
    </div>
  )
}

function PointDot(props: { cx?: number; cy?: number; payload?: { month?: string }; fill?: string; onOpen?: (month: string) => void }) {
  const { cx, cy, payload, fill, onOpen } = props
  if (cx == null || cy == null || !payload?.month) return <g />
  return <circle cx={cx} cy={cy} r={4} fill={fill} style={{ cursor: "pointer" }} onClick={(event) => { event.stopPropagation(); onOpen?.(payload.month as string) }} />
}

function overviewPick(id: string, parts: ReturnType<typeof overviewBreakdowns>): { title: string; view: BreakdownView } | null {
  if (id in parts.kpis) {
    const key = id as keyof typeof parts.kpis
    return { title: tiles.find((tile) => tile.key === key)?.label ?? id, view: parts.kpis[key] }
  }
  if (id in chartTitles) {
    const key = id as keyof typeof chartTitles
    return { title: chartTitles[key], view: parts[key] }
  }
  return null
}
