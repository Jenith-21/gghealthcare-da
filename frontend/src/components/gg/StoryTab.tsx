import { useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts"
import { BILL_NOTE, billPerVisit, changePctLabel, countArrow, formatCount, formatExactMoney, formatOneDecimal, formatPct, formatSignedPct, formatTileMoney, moneyArrow } from "../../lib/gg/format"
import { SERVICE_LINES, roundTo, type Dataset, type Range, type ServiceLine } from "../../lib/gg/prepare"
import { bubbleLabel } from "../../lib/gg/journeys"
import { bubbleDetail, salesStory, storyPrior, topChange, topDecile, type GynaeTypeRow, type MixPoint, type PriceRow, type ServiceValueRow, type TopCustomers } from "../../lib/gg/story"
import { DataTable, GOLD, GREEN, GREY, GRID, KpiCard, NAVY, Panel, Chapter, axisTick } from "../widgets"
import { BubblePanel } from "./BubblePanel"
import { SalesMixTable } from "./SalesMixTable"
import { Definitions } from "./Definitions"
import { GgTip, monthLabel, showNumber } from "./bits"

const LINE_COLOURS = [NAVY, GOLD, GREEN, "#5C6B7A"]
const SERVICE_COLOURS = ["#243044", "#8B7E57", "#3E7C4A", "#5C6B7A", "#685F41", "#B4453A", "#9A8B73", "#4E6A86", "#6E5A3E", "#3E5C6E", "#8C7355"]
const QUADRANTS = ["High value, recurring", "High value, one-off cash", "Low value, recurring", "Low value, one-off"]

function serviceColour(service: string): string {
  const index = SERVICE_LINES.indexOf(service as ServiceLine)
  return SERVICE_COLOURS[index] ?? GREY
}

function pointType(item: unknown): string | null {
  if (!item || typeof item !== "object") return null
  const row = item as { type?: unknown; payload?: { type?: unknown } }
  if (typeof row.type === "string") return row.type
  if (typeof row.payload?.type === "string") return row.payload.type
  return null
}

function quadrantLabel(value: string) {
  return { value, position: "center" as const, fill: "#C4B89A", fontSize: 12 }
}

export function StoryTab({ dataset, range, bubble, onBubble }: { dataset: Dataset | null; range: Range | null; bubble: string | null; onBubble: (value: string | null) => void }) {
  const view = useMemo(() => (dataset && range ? salesStory(dataset.visits, dataset.priceItems, range, dataset.minDate, dataset.maxDate) : null), [dataset, range])
  const [allCustomers, setAllCustomers] = useState(false)
  const top = useMemo(() => {
    if (!dataset || !range) return null
    return allCustomers ? topDecile(dataset.visits, null) : view?.top ?? null
  }, [allCustomers, dataset, range, view])
  useEffect(() => {
    if (!bubble) return
    document.getElementById("bubble-detail")?.scrollIntoView({ block: "nearest" })
  }, [bubble, range])
  if (!view || !range) return <p className="text-[13px] text-taupe">Loading…</p>
  const biggest = new Set([...view.points].sort((a, b) => b.revenue - a.revenue).slice(0, 6).map((point) => point.type))
  const plotted = view.points.map((point) => ({ ...point, label: biggest.has(point.type) ? bubbleLabel(point.type, point.service) : "" }))
  const detail = dataset && bubble ? bubbleDetail(dataset.visits, bubble, range, storyPrior(range)) : null
  const legend = [...new Set(view.points.map((point) => point.service))]
  const fresh = view.fresh.current
  return (
    <div className="space-y-10">
      <section className="border border-line bg-paper px-5 py-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#968963]">The story so far</p>
        <ul className="mt-3 max-w-3xl space-y-2 text-[15px] leading-relaxed text-ink">
          {view.sentences.map((sentence) => <li key={sentence}>{sentence}</li>)}
        </ul>
      </section>

      <Chapter step="Gynaecology" title={view.gynaeTitle} lede="Mostly fewer new consultations and the follow-ups they feed.">
        <DataTable rows={view.bridge.types} columns={typeColumns} searchText={(row) => row.type} filename="gg-gynae-types.csv" initialSort="revenue" pinned={view.bridge.total} emptyLabel="No gynaecology visits in this date range." />
        <Panel title="What new gynae patients go on to buy" aside={view.funnel.caption}>
          <div className="grid gap-3 md:grid-cols-4">
            <KpiCard label="New gynae patients" value={`${formatCount(view.funnel.previous.patients)} → ${formatCount(view.funnel.current.patients)}`} lines={[]} caption="Eligible for a full 180 days" />
            <KpiCard label="Came back within 180 days" value={`${formatPct(view.funnel.previous.returnRate)} → ${formatPct(view.funnel.current.returnRate)}`} lines={[]} caption="Share of the eligible cohort" />
            <KpiCard label="Follow-on revenue per patient" value={`${formatExactMoney(view.funnel.previous.followOn)} → ${formatExactMoney(view.funnel.current.followOn)}`} lines={[]} caption="Visits from day 1 to day 180" />
            <KpiCard label="First-visit revenue per patient" value={`${formatExactMoney(view.funnel.previous.firstRevenue)} → ${formatExactMoney(view.funnel.current.firstRevenue)}`} lines={[]} caption="The entry appointment only" />
          </div>
          <div className="mt-4">
            <DataTable
              rows={view.funnel.current.entries.map((entry, index) => ({ label: entry.label, current: entry.patients, previous: view.funnel.previous.entries[index]?.patients ?? 0 }))}
              columns={entryColumns}
              searchText={(row) => row.label}
              filename="gg-gynae-entries.csv"
              initialSort="current"
            />
          </div>
          <div className="mt-4">
            <DataTable rows={view.funnel.current.byService} columns={followColumns} searchText={(row) => row.label} filename="gg-gynae-follow-services.csv" initialSort="revenue" emptyLabel="No follow-on visits." />
          </div>
        </Panel>
        <Panel title="Monthly new gynae patients" aside="From March 2025. Earlier months are excluded.">
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={view.monthly.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="month" tick={axisTick} tickFormatter={monthLabel} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} allowDecimals={false} />
                <Tooltip content={(props) => <GgTip active={props.active} label={monthLabel(String(props.label ?? ""))} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {view.monthly.labels.map((label, index) => <Line key={label} dataKey={label} name={label} stroke={LINE_COLOURS[index]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </Chapter>

      <Chapter step="Patients" title={view.freshTitle}>
        <Panel title="New and returning patients" aside={view.fresh.note ?? "First seen in this period, or seen before."}>
          <div style={{ height: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[{ name: "Revenue", fresh: fresh[0]?.revenue ?? 0, known: fresh[1]?.revenue ?? 0 }]} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatTileMoney(Number(value))} />
                <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={70} />
                <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="fresh" name="First seen in this period" stackId="revenue" fill={NAVY} isAnimationActive={false} />
                <Bar dataKey="known" name="Seen before" stackId="revenue" fill={GREY} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4">
            <DataTable rows={fresh} columns={freshColumns} searchText={(row) => row.label} filename="gg-new-returning.csv" initialSort="revenue" />
          </div>
        </Panel>
      </Chapter>

      <Chapter step="Best customers" title={top ? `The top 10% bring in ${formatPct(top.revenueShare)} of revenue` : view.customerTitle}>
        <button type="button" onClick={() => setAllCustomers((value) => !value)} className={`border px-2.5 py-1 text-[12px] ${allCustomers ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}>
          {allCustomers ? "Showing all data" : "Show all data"}
        </button>
        {allCustomers ? <p className="text-[12px] text-taupe">No comparison for all data.</p> : null}
        {top ? (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {decileTiles(top, allCustomers ? null : view.previousTop, allCustomers).map((tile) => (
                <KpiCard key={tile.label} label={tile.label} value={tile.value} lines={tile.lines} caption={tile.caption} />
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Where they started">
                <div style={{ height: Math.max(180, top.firstService.length * 36) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={top.firstService} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis type="category" dataKey="service" width={180} tick={axisTick} axisLine={false} tickLine={false} />
                      <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                      <Bar dataKey="patients" name="Patients" fill={NAVY} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel title="Who paid">
                <div style={{ height: Math.max(180, top.payers.length * 36) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={top.payers} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis type="category" dataKey="payer" width={120} tick={axisTick} axisLine={false} tickLine={false} />
                      <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                      <Bar dataKey="patients" name="Patients" fill={GOLD} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>
            <Panel title="What the top 10% buy" aside={allCustomers ? "Revenue by service, across all visits." : "Revenue by service in this period."}>
              <div style={{ height: Math.max(180, top.spend.length * 36) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={top.spend} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} horizontal={false} />
                    <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatTileMoney(Number(value))} />
                    <YAxis type="category" dataKey="service" width={180} tick={axisTick} axisLine={false} tickLine={false} />
                    <Tooltip content={(props) => <GgTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatExactMoney} />} />
                    <Bar dataKey="revenue" name="Revenue" isAnimationActive={false}>
                      {top.spend.map((row) => <Cell key={row.service} fill={serviceColour(row.service)} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </>
        ) : <p className="text-[13px] text-taupe">No patients in this cohort.</p>}
        <Panel title="Value by the service they started with" aside="First 180 days only. Uses the date filter.">
          <div className="mt-3">
            <DataTable rows={view.serviceValues} columns={valueColumns} searchText={(row) => row.service} filename="gg-story-first-service.csv" initialSort="averageValue" emptyLabel="No first-service group has 30 patients with a full 180 days in this range." />
          </div>
        </Panel>
        <Panel title={view.mixTitle} aside="40 or more visits. The cross is the median. Click a bubble for the detail.">
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
            {legend.map((service) => (
              <span key={service} className="flex items-center gap-1.5 text-[12px] text-[#243044]">
                <span className="inline-block h-2.5 w-2.5" style={{ background: serviceColour(service) }} />
                {service}
              </span>
            ))}
          </div>
          <div className="relative [&_.recharts-symbols]:cursor-pointer" style={{ height: 360 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 28, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={GRID} />
                <XAxis dataKey="repeat" name="Came back" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} type="number" domain={[0, 100]} />
                <YAxis dataKey="average" name="Per visit" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatTileMoney(Number(value))} width={64} />
                <ZAxis dataKey="revenue" range={[60, 400]} />
                <ReferenceLine x={view.medianRepeat} stroke={GREY} />
                <ReferenceLine y={view.medianValue} stroke={GREY} />
                <ReferenceArea x1={0} x2={view.medianRepeat} y1={view.medianValue} y2={Math.max(...plotted.map((point) => point.average))} fill="transparent" fillOpacity={0} stroke="none" label={quadrantLabel("High value, one-off cash")} />
                <ReferenceArea x1={view.medianRepeat} x2={100} y1={view.medianValue} y2={Math.max(...plotted.map((point) => point.average))} fill="transparent" fillOpacity={0} stroke="none" label={quadrantLabel("High value, recurring")} />
                <ReferenceArea x1={view.medianRepeat} x2={100} y1={0} y2={view.medianValue} fill="transparent" fillOpacity={0} stroke="none" label={quadrantLabel("Low value, recurring")} />
                <ReferenceArea x1={0} x2={view.medianRepeat} y1={0} y2={view.medianValue} fill="transparent" fillOpacity={0} stroke="none" label={quadrantLabel("Low value, one-off")} />
                <Tooltip content={(props) => {
                  const row = props.payload?.[0]?.payload as MixPoint | undefined
                  if (!props.active || !row) return null
                  return <GgTip active note="Click for details" label={row.type} payload={[{ name: "Came back", value: row.repeat, color: serviceColour(row.service) }, { name: "Per visit", value: row.average, color: GOLD }, { name: "Revenue", value: row.revenue, color: NAVY }]} format={(value) => value > 100 ? formatExactMoney(value) : formatPct(value)} />
                }} />
                <Scatter
                  data={plotted}
                  isAnimationActive={false}
                  onClick={(item) => {
                    const type = pointType(item)
                    if (type) onBubble(bubble === type ? null : type)
                  }}
                >
                  {plotted.map((point) => (
                    <Cell key={point.type} fill={serviceColour(point.service)} fillOpacity={!bubble || bubble === point.type ? 1 : 0.18} stroke={bubble === point.type ? "#1A2332" : "none"} strokeWidth={bubble === point.type ? 2 : 0} />
                  ))}
                  <LabelList dataKey="label" content={(props) => {
                    const row = plotted[Number(props.index)]
                    if (!row?.label || props.x == null || props.y == null) return null
                    const x = Number(props.x)
                    const y = Number(props.y)
                    const left = row.repeat > 72
                    return <text x={left ? x - 12 : x + 12} y={y} textAnchor={left ? "end" : "start"} dominantBaseline="central" fill={bubble && bubble !== row.type ? "#D9CDB8" : "#243044"} fontSize={11}>{row.label}</text>
                  }} />
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          {detail ? <div className="mt-4"><BubblePanel detail={detail} onClose={() => onBubble(null)} /></div> : null}
          {bubble && !detail ? (
            <section id="bubble-detail" className="mt-4 flex items-center justify-between border border-line bg-paper px-4 py-3">
              <p className="text-[13px] text-ink">No visits of {bubble} in this date range.</p>
              <button type="button" aria-label="Close" onClick={() => onBubble(null)} className="border border-line px-2 py-1 text-[16px] leading-none">×</button>
            </section>
          ) : null}
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {QUADRANTS.map((label) => <p key={label} className="text-[12px] text-[#243044]">{label}: {formatCount(view.points.filter((point) => point.quadrant === label).length)}</p>)}
          </div>
        </Panel>
        <Panel title="Maternity packages" aside={view.maternity.caption}>
          <div className="grid gap-3 md:grid-cols-4">
            <KpiCard label="Package patients" value={formatCount(view.maternity.patients)} lines={[]} caption="First package visit in this range" />
            <KpiCard label="Median total revenue" value={view.maternity.median == null ? "—" : formatExactMoney(view.maternity.median)} lines={[]} caption="All their visits, not just the package" />
            <KpiCard label="25th to 75th percentile" value={view.maternity.lower == null || view.maternity.upper == null ? "—" : `${formatExactMoney(view.maternity.lower)} – ${formatExactMoney(view.maternity.upper)}`} lines={[]} caption="Total revenue" />
            <KpiCard label="Package revenue" value={formatExactMoney(view.maternity.packageRevenue)} lines={[]} caption="The package visits alone" />
          </div>
          <div className="mt-4">
            <DataTable rows={view.maternity.bands} columns={bandColumns} searchText={(row) => row.label} filename="gg-maternity-bands.csv" initialSort="patients" />
          </div>
        </Panel>
      </Chapter>

      <Chapter step="Price list" title="Sales by treatment">
        <SalesMixTable sections={view.list.sections} />
        <Panel title={view.listTitle}>
          <DataTable rows={view.list.rare} columns={rareColumns} searchText={(row) => row.label} filename="gg-rarely-sold.csv" initialSort="visits" initialAscending emptyLabel="Every listed treatment had at least 5 visits." />
        </Panel>
        <Panel title="Sold but not on the price list">
          <DataTable rows={view.list.unmatched} columns={unmatchedColumns} searchText={(row) => row.type} filename="gg-unlisted.csv" initialSort="revenue" emptyLabel="Every appointment type in this period is on the price list." />
        </Panel>
      </Chapter>
      <Definitions title="How the sales story is calculated" notes={[
        "The gynae funnel uses only months with a full 180 days, compared with those same months a year earlier.",
        "New versus returning needs 13 months of history before the comparison, or the split is hidden.",
        "The top 10% of a period is ranked on invoices in that period. The count is the top tenth, rounded down. All data stays lifetime revenue and has no comparison. 180-day value uses the date filter and a full 180 days.",
        "A repeat is any other visit in the patient's full history. Each bubble is one treatment.",
        "Maternity patients are counted from their first package visit. Package bands match instalments to the four fee-page prices, within 12%.",
        "A Horizon invoice attaches to the closest panel. Under £150 it is a deposit on Horizon 27.",
        "Maternity package prices are on the website brochure.",
      ]} />
      <section className="border border-line bg-paper px-5 py-5">
        <h2 className="font-serif text-[26px] leading-tight text-ink">What the data can't tell us yet</h2>
        <ul className="mt-3 max-w-3xl list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
          <li>Margin and costs. The export has what was invoiced, not what each visit costs.</li>
          <li>Diagnosis or concern. An appointment type is not the reason the patient came in.</li>
          <li>Marketing channel. Nothing records how the patient found the clinic.</li>
        </ul>
      </section>
    </div>
  )
}

function wasLine(was: string | null, detail: string) {
  if (!was) return detail
  return (
    <>
      <span className="block">was {was}</span>
      {detail}
    </>
  )
}

function decileTiles(current: TopCustomers, previous: TopCustomers | null, lifetime: boolean) {
  const arrow = (change: { text: string; direction: "up" | "down" | "flat" } | null) => (change ? [{ ...change, good: "up" as const }] : [])
  const shareThen = previous ? roundTo(previous.revenueShare, 1) : null
  const visitsThen = previous ? roundTo(previous.visits, 1) : null
  const daysNow = current.tenure == null ? null : Math.round(current.tenure)
  const daysThen = previous?.tenure == null ? null : Math.round(previous.tenure)
  return [
    {
      label: "Top 10%",
      value: formatCount(current.patients),
      lines: previous ? arrow(topChange(current.patients, previous.patients, "percent")) : [],
      caption: wasLine(previous ? formatCount(previous.patients) : null, `Of ${formatCount(current.cohort)} patients`),
    },
    {
      label: "Share of revenue",
      value: formatPct(current.revenueShare),
      lines: shareThen == null ? [] : arrow(topChange(roundTo(current.revenueShare, 1), shareThen, "points")),
      caption: wasLine(shareThen == null ? null : formatPct(shareThen), lifetime ? "Of this cohort's lifetime revenue" : "Of revenue in this period"),
    },
    {
      label: "Minimum to qualify",
      value: formatExactMoney(current.minimum),
      lines: previous ? arrow(topChange(Math.round(current.minimum), Math.round(previous.minimum), "percent")) : [],
      caption: wasLine(previous ? formatExactMoney(previous.minimum) : null, "Lowest revenue still in the top 10%"),
    },
    {
      label: "Average revenue",
      value: formatExactMoney(current.average),
      lines: previous ? arrow(topChange(Math.round(current.average), Math.round(previous.average), "percent")) : [],
      caption: wasLine(previous ? formatExactMoney(previous.average) : null, lifetime ? "Lifetime invoices" : "Invoices in this period"),
    },
    {
      label: "Average visits",
      value: formatOneDecimal(current.visits),
      lines: visitsThen == null ? [] : arrow(topChange(roundTo(current.visits, 1), visitsThen, "percent")),
      caption: wasLine(visitsThen == null ? null : formatOneDecimal(visitsThen), lifetime ? "Across all their visits" : "Visits in this period"),
    },
    {
      label: lifetime ? "Median tenure" : "Median days between first and last visit (in period)",
      value: daysNow == null ? "—" : `${formatCount(daysNow)} days`,
      lines: daysNow == null || daysThen == null ? [] : arrow(topChange(daysNow, daysThen, "days")),
      caption: wasLine(daysThen == null ? null : `${formatCount(daysThen)} days`, "First visit to last visit"),
    },
  ]
}

function changeTone(previous: number, current: number): string {
  const label = changePctLabel(previous, current)
  if (label === "—" || label === "0.0%") return "text-taupe"
  if (label === "new" || label.startsWith("+")) return "text-up"
  return "text-down"
}

function ChangePct({ previous, current }: { previous: number; current: number }) {
  return <span className={changeTone(previous, current)}>{changePctLabel(previous, current)}</span>
}

const typeColumns = [
  { key: "type", header: "Treatment", sort: (row: GynaeTypeRow) => row.type, render: (row: GynaeTypeRow) => row.type },
  { key: "visits", header: "Visits (comparison → current)", align: "right" as const, sort: (row: GynaeTypeRow) => row.visitsCur, render: (row: GynaeTypeRow) => countArrow(row.visitsPrev, row.visitsCur), csv: (row: GynaeTypeRow) => countArrow(row.visitsPrev, row.visitsCur) },
  { key: "visitsPct", header: "Visits chg %", align: "right" as const, sort: (row: GynaeTypeRow) => row.visitsPrev === 0 ? (row.visitsCur === 0 ? 0 : Number.POSITIVE_INFINITY) : ((row.visitsCur - row.visitsPrev) / row.visitsPrev) * 100, render: (row: GynaeTypeRow) => <ChangePct previous={row.visitsPrev} current={row.visitsCur} />, csv: (row: GynaeTypeRow) => changePctLabel(row.visitsPrev, row.visitsCur) },
  { key: "revenue", header: "Revenue (comparison → current)", align: "right" as const, sort: (row: GynaeTypeRow) => row.revCur, render: (row: GynaeTypeRow) => moneyArrow(row.revPrev, row.revCur), csv: (row: GynaeTypeRow) => moneyArrow(row.revPrev, row.revCur) },
  { key: "revenuePct", header: "Revenue chg %", align: "right" as const, sort: (row: GynaeTypeRow) => row.revPrev === 0 ? (row.revCur === 0 ? 0 : Number.POSITIVE_INFINITY) : ((row.revCur - row.revPrev) / row.revPrev) * 100, render: (row: GynaeTypeRow) => <ChangePct previous={row.revPrev} current={row.revCur} />, csv: (row: GynaeTypeRow) => changePctLabel(row.revPrev, row.revCur) },
  { key: "bill", header: "Avg bill per visit (self-pay / insured)", align: "right" as const, sort: (row: GynaeTypeRow) => row.billVisits ? row.billRevenue / row.billVisits : -1, render: (row: GynaeTypeRow) => <span title={BILL_NOTE}>{billPerVisit(row.billVisits, row.billRevenue, row.billSelfPay, row.billInsured)}</span>, csv: (row: GynaeTypeRow) => billPerVisit(row.billVisits, row.billRevenue, row.billSelfPay, row.billInsured) },
  { key: "fee", header: "Fee", align: "right" as const, sort: (row: GynaeTypeRow) => row.fee ?? -1, render: (row: GynaeTypeRow) => row.fee == null ? "—" : formatExactMoney(row.fee) },
]

const entryColumns = [
  { key: "label", header: "Entry", sort: (row: { label: string; previous: number; current: number }) => row.label, render: (row: { label: string }) => row.label },
  { key: "previous", header: "Comparison", align: "right" as const, sort: (row: { previous: number }) => row.previous, render: (row: { previous: number }) => formatCount(row.previous) },
  { key: "current", header: "Current", align: "right" as const, sort: (row: { current: number }) => row.current, render: (row: { current: number }) => formatCount(row.current) },
]

const followColumns = [
  { key: "label", header: "Follow-on", sort: (row: { label: string }) => row.label, render: (row: { label: string }) => row.label },
  { key: "revenue", header: "Revenue", align: "right" as const, sort: (row: { revenue: number }) => row.revenue, render: (row: { revenue: number }) => formatExactMoney(row.revenue) },
  { key: "perPatient", header: "Per new patient", align: "right" as const, sort: (row: { perPatient: number }) => row.perPatient, render: (row: { perPatient: number }) => formatExactMoney(row.perPatient) },
]

const freshColumns = [
  { key: "label", header: "Group", sort: (row: { label: string }) => row.label, render: (row: { label: string }) => row.label },
  { key: "patients", header: "Patients", align: "right" as const, sort: (row: { patients: number }) => row.patients, render: (row: { patients: number }) => formatCount(row.patients) },
  { key: "revenue", header: "Revenue", align: "right" as const, sort: (row: { revenue: number }) => row.revenue, render: (row: { revenue: number }) => formatExactMoney(row.revenue) },
]

const valueColumns = [
  { key: "service", header: "First service", sort: (row: ServiceValueRow) => row.service, render: (row: ServiceValueRow) => row.service },
  { key: "patients", header: "Patients", align: "right" as const, sort: (row: ServiceValueRow) => row.patients, render: (row: ServiceValueRow) => formatCount(row.patients) },
  { key: "averageValue", header: "180-day value", align: "right" as const, sort: (row: ServiceValueRow) => row.averageValue, render: (row: ServiceValueRow) => formatExactMoney(row.averageValue) },
  { key: "previousAverage", header: "180-day value, comparison", align: "right" as const, sort: (row: ServiceValueRow) => row.previousAverage ?? -1, render: (row: ServiceValueRow) => showNumber(row.previousAverage, formatExactMoney) },
  { key: "averageChange", header: "Value chg %", align: "right" as const, sort: (row: ServiceValueRow) => row.averageChange ?? -9999, render: (row: ServiceValueRow) => showNumber(row.averageChange, formatSignedPct) },
  { key: "medianRevenue", header: "Median 180-day value", align: "right" as const, sort: (row: ServiceValueRow) => row.medianRevenue ?? -1, render: (row: ServiceValueRow) => showNumber(row.medianRevenue, formatExactMoney) },
  { key: "medianTenure", header: "Median tenure of returners, days", align: "right" as const, sort: (row: ServiceValueRow) => row.medianTenure ?? -1, render: (row: ServiceValueRow) => showNumber(row.medianTenure, formatCount) },
  { key: "activeShare", header: "% still active", align: "right" as const, sort: (row: ServiceValueRow) => row.activeShare, render: (row: ServiceValueRow) => formatPct(row.activeShare) },
]

const rareColumns = [
  { key: "label", header: "Treatment", sort: (row: PriceRow) => row.label, render: (row: PriceRow) => <span title={`Self-pay visits ${formatCount(row.selfPayVisits)}. Insured visits ${formatCount(row.insuredVisits)}.`}>{row.label}</span> },
  { key: "visits", header: "Visits (comparison → current)", align: "right" as const, sort: (row: PriceRow) => row.visits, render: (row: PriceRow) => countArrow(row.visitsPrev, row.visits), csv: (row: PriceRow) => countArrow(row.visitsPrev, row.visits) },
  { key: "revenue", header: "Revenue (comparison → current)", align: "right" as const, sort: (row: PriceRow) => row.revenue, render: (row: PriceRow) => moneyArrow(row.revPrev, row.revenue), csv: (row: PriceRow) => moneyArrow(row.revPrev, row.revenue) },
  { key: "listPrice", header: "Fee", align: "right" as const, sort: (row: PriceRow) => row.listPrice ?? -1, render: (row: PriceRow) => row.listPrice == null ? "—" : formatExactMoney(row.listPrice) },
]

const bandColumns = [
  { key: "label", header: "Package", sort: (row: { label: string }) => row.label, render: (row: { label: string }) => row.label },
  { key: "price", header: "Fee page price", align: "right" as const, sort: (row: { price: number | null }) => row.price ?? -1, render: (row: { price: number | null }) => row.price == null ? "—" : formatExactMoney(row.price) },
  { key: "patients", header: "Patients", align: "right" as const, sort: (row: { patients: number }) => row.patients, render: (row: { patients: number }) => formatCount(row.patients) },
]

const unmatchedColumns = [
  { key: "type", header: "Appointment type", sort: (row: { type: string }) => row.type, render: (row: { type: string }) => row.type },
  { key: "visits", header: "Visits", align: "right" as const, sort: (row: { visits: number }) => row.visits, render: (row: { visits: number }) => formatCount(row.visits) },
  { key: "revenue", header: "Revenue", align: "right" as const, sort: (row: { revenue: number }) => row.revenue, render: (row: { revenue: number }) => formatExactMoney(row.revenue) },
]
