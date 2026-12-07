import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { breakdownBursaryCohort, breakdownMemberPlan, breakdownOrderBand, breakdownRetreatCalendarMonth, breakdownRetreatOrderMonth } from "../lib/whq-breakdown"
import {
  bursaryAnnualConversion,
  decemberBaskets,
  formatCount,
  formatMoney,
  formatMoneyCompact,
  formatPct,
  headlineCards,
  memberSpendBars,
  retreatYearComparison,
  scopeByDate,
  shopOrderBands,
} from "../lib/whq-data"
import { useWhq } from "../lib/whq-scope"
import { chartRow, useOpenBreakdown } from "./BreakdownDialog"
import { ChartTip, GOLD, GREY, GRID, NAVY, Panel, axisTick } from "./widgets"

const tick = { ...axisTick, fontSize: 11 }

function EmptyChart() {
  return <p className="grid h-36 place-items-center text-[13px] text-taupe">No rows for this chart.</p>
}

function EndLabel(props: { x?: string | number; y?: string | number; width?: string | number; height?: string | number; value?: string | number }) {
  if (!props.value) return null
  const x = Number(props.x ?? 0) + Number(props.width ?? 0) + 6
  const y = Number(props.y ?? 0) + Number(props.height ?? 0) / 2
  return (
    <text x={x} y={y} dominantBaseline="middle" fontSize={11} fill="#243044">
      {props.value}
    </text>
  )
}

function TopLabel(props: { x?: string | number; y?: string | number; width?: string | number; value?: string | number }) {
  if (props.value == null || props.value === "") return null
  const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2
  return (
    <text x={x} y={Number(props.y ?? 0) - 6} textAnchor="middle" fontSize={10} fill="#243044">
      {props.value}
    </text>
  )
}

function SpendChart() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const rows = memberSpendBars(data)
  if (rows.every((row) => row.customers === 0)) return <EmptyChart />
  return (
    <div className="h-[180px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 120, left: 8, bottom: 16 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoneyCompact(Number(value))} label={{ value: "£", position: "insideBottom", offset: -12, fill: "#9A8B73", fontSize: 11 }} />
          <YAxis type="category" dataKey="plan" width={132} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip content={(props) => <SpendTip active={props.active} payload={props.payload as { payload?: (typeof rows)[number] }[] | undefined} />} />
          <Bar
            dataKey="average"
            isAnimationActive={false}
            barSize={18}
            cursor="pointer"
            onClick={(item) => {
              const row = chartRow<{ plan: string }>(item)
              if (row) open(breakdownMemberPlan(data, row.plan))
            }}
          >
            {rows.map((row) => (
              <Cell key={row.plan} fill={row.highlight ? GOLD : GREY} />
            ))}
            <LabelList dataKey="label" content={(props) => <EndLabel {...props} value={props.value as string | undefined} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function SpendTip({ active, payload }: { active?: boolean; payload?: { payload?: { plan: string; customers: number; average: number } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return <ChartTip label={row.plan} rows={[{ name: "Average spend", value: formatMoney(row.average) }, { name: "Members", value: formatCount(row.customers) }]} />
}

function BandChart() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const bands = shopOrderBands(data)
  if (bands.every((band) => band.orders === 0)) return <EmptyChart />
  const rows = bands.map((band) => ({ ...band, orderPercent: (band.orderShare ?? 0) * 100, revenuePercent: (band.revenueShare ?? 0) * 100 }))
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 18, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="band" tick={{ ...tick, fontSize: 10 }} interval={0} axisLine={false} tickLine={false} />
          <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} label={{ value: "%", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
          <Tooltip content={(props) => <BandTip active={props.active} payload={props.payload as { payload?: (typeof rows)[number] }[] | undefined} />} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="orderPercent"
            name="% of orders"
            fill={GOLD}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(item) => {
              const row = chartRow<{ band: string }>(item)
              if (row) open(breakdownOrderBand(data, row.band))
            }}
          >
            {rows.map((row) => (
              <Cell key={`orders-${row.band}`} fill={row.highlight ? GOLD : GREY} />
            ))}
            <LabelList dataKey="orderShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
          </Bar>
          <Bar
            dataKey="revenuePercent"
            name="% of revenue"
            fill={NAVY}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(item) => {
              const row = chartRow<{ band: string }>(item)
              if (row) open(breakdownOrderBand(data, row.band))
            }}
          >
            {rows.map((row) => (
              <Cell key={`revenue-${row.band}`} fill={row.highlight ? NAVY : "#E7E0D4"} />
            ))}
            <LabelList dataKey="revenueShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function BandTip({ active, payload }: { active?: boolean; payload?: { payload?: { band: string; orders: number; orderShare: number | null; revenue: number; revenueShare: number | null } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <ChartTip
      label={row.band}
      rows={[
        { name: "Orders", value: `${formatCount(row.orders)} (${formatPct(row.orderShare)})` },
        { name: "Revenue", value: `${formatMoney(row.revenue)} (${formatPct(row.revenueShare)})` },
      ]}
    />
  )
}

function DemandDot({ cx, cy, payload, value, stroke, dataKey, onPick }: { cx?: number; cy?: number; payload?: { month?: string; year1Calendar?: number; year2Calendar?: number }; value?: number; stroke?: string; dataKey?: string; onPick?: (month: string, year: number) => void }) {
  const year = dataKey === "year2" ? payload?.year2Calendar : payload?.year1Calendar
  if (cx == null || cy == null || !payload?.month || year == null || !value) return cx == null || cy == null ? null : <circle cx={cx} cy={cy} r={3} fill={stroke} />
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill={stroke}
      style={{ cursor: "pointer" }}
      onClick={() => onPick?.(payload.month ?? "", year)}
    />
  )
}

function DemandChart() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const comparison = retreatYearComparison(data)
  if (comparison.months.every((row) => row.year1 === 0 && row.year2 === 0)) return <EmptyChart />
  const openMonth = (month: string, year: number) => open(breakdownRetreatCalendarMonth(scopeByDate(data, null), month, year))
  const dot = (props: { cx?: number; cy?: number; payload?: { month?: string; year1Calendar?: number; year2Calendar?: number }; value?: unknown; stroke?: string; dataKey?: unknown }) => (
    <DemandDot cx={props.cx} cy={props.cy} payload={props.payload} value={Number(props.value ?? 0)} stroke={props.stroke} dataKey={typeof props.dataKey === "string" ? props.dataKey : ""} onPick={openMonth} />
  )
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={comparison.months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
          <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} label={{ value: "Places", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
          <Tooltip content={(props) => <DemandTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string; dataKey?: string }[] | undefined} />} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="linear" dataKey="year1" name="Nov 2024 – Oct 2025" stroke={NAVY} strokeWidth={2} isAnimationActive={false} dot={dot} activeDot={dot} />
          <Line type="linear" dataKey="year2" name="Nov 2025 – Oct 2026" stroke={GOLD} strokeWidth={2} isAnimationActive={false} dot={dot} activeDot={dot} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function DemandTip({
  active,
  label,
  payload,
}: {
  active?: boolean
  label?: string | number
  payload?: { name?: string; value?: number; color?: string; dataKey?: string }[]
}) {
  if (!active || !payload?.length) return null
  return (
    <ChartTip
      label={String(label ?? "")}
      rows={payload.map((row) => ({
        name: row.name ?? (row.dataKey === "year2" ? "Nov 2025 – Oct 2026" : "Nov 2024 – Oct 2025"),
        value: `${formatCount(Number(row.value ?? 0))} places`,
        color: row.color,
      }))}
    />
  )
}

function DecemberChart() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const baskets = decemberBaskets(data)
  if (!baskets.months.length) return <EmptyChart />
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={baskets.months} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ ...tick, fontSize: 10 }} interval={0} angle={-40} textAnchor="end" height={58} axisLine={false} tickLine={false} />
          <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoneyCompact(Number(value))} label={{ value: "£", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
          <Tooltip content={(props) => <DecemberTip active={props.active} payload={props.payload as { payload?: (typeof baskets.months)[number] }[] | undefined} />} />
          <Bar
            dataKey="aov"
            name="Revenue per order"
            isAnimationActive={false}
            cursor="pointer"
            onClick={(item) => {
              const row = chartRow<{ month: string }>(item)
              if (row?.month) open(breakdownRetreatOrderMonth(scopeByDate(data, null), row.month))
            }}
          >
            {baskets.months.map((row) => (
              <Cell key={row.month || row.label} fill={row.highlight ? GOLD : GREY} />
            ))}
            <LabelList dataKey="aov" content={(props) => <TopLabel {...props} value={formatMoney(Number(props.value ?? 0))} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function DecemberTip({ active, payload }: { active?: boolean; payload?: { payload?: { label: string; orders: number; revenue: number; aov: number | null } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <ChartTip
      label={row.label}
      rows={[
        { name: "Revenue per order", value: formatMoney(row.aov ?? 0) },
        { name: "Orders", value: formatCount(row.orders) },
        { name: "Revenue", value: formatMoney(row.revenue) },
      ]}
    />
  )
}

function BursaryChart() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const conversion = bursaryAnnualConversion(scopeByDate(data, null))
  if (!conversion.bursary) return <EmptyChart />
  return (
    <div className="h-[168px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={conversion.steps} layout="vertical" margin={{ top: 4, right: 108, left: 8, bottom: 16 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} allowDecimals={false} label={{ value: "Customers", position: "insideBottom", offset: -12, fill: "#9A8B73", fontSize: 11 }} />
          <YAxis type="category" dataKey="label" width={108} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip
            content={(props) => {
              const row = (props.payload?.[0] as { payload?: (typeof conversion.steps)[number] } | undefined)?.payload
              if (!props.active || !row) return null
              return <ChartTip label={row.label} rows={[{ name: "Customers", value: formatCount(row.customers) }, { name: "Share of bursary holders", value: formatPct(row.share) }]} />
            }}
          />
          <Bar
            dataKey="customers"
            isAnimationActive={false}
            barSize={18}
            cursor="pointer"
            onClick={() => open(breakdownBursaryCohort(scopeByDate(data, null)))}
          >
            {conversion.steps.map((row) => (
              <Cell key={row.label} fill={row.highlight ? GOLD : GREY} />
            ))}
            <LabelList dataKey="customers" content={(props) => <EndLabel {...props} value={formatCount(Number(props.value ?? 0))} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const charts = {
  "membership-value": SpendChart,
  "low-ticket": BandChart,
  "retreat-demand": DemandChart,
  december: DecemberChart,
  "bursary-annual": BursaryChart,
}

export function HeadlineFindings({ only, omit = [], heading = "Headline commercial findings" }: { only?: string[]; omit?: string[]; heading?: string | null }) {
  const cards = headlineCards(useWhq()).filter((card) => (only ? only.includes(card.id) : !omit.includes(card.id)))
  return (
    <section className="space-y-3">
      {heading ? <h2 className="font-serif text-[26px] leading-tight text-ink">{heading}</h2> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const Chart = charts[card.id as keyof typeof charts]
          return (
            <Panel key={card.id} title={card.title} badge={card.badge}>
              <div className="mb-3 space-y-2">
                {card.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-[14px] leading-relaxed text-[#243044]">
                    {paragraph}
                  </p>
                ))}
              </div>
              {Chart ? <Chart /> : null}
              <p className="mt-3 text-[12px] leading-relaxed text-taupe">{card.caption}</p>
              {card.note ? <p className="mt-1 text-[12px] leading-relaxed text-taupe">{card.note}</p> : null}
            </Panel>
          )
        })}
      </div>
    </section>
  )
}
