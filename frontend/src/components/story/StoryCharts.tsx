import type { ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  breakdownBookingBucket,
  breakdownBookingGroup,
  breakdownExpiryMonth,
  breakdownFormerStatus,
  breakdownGroup,
  breakdownLocation,
  breakdownOverlap,
  breakdownSegment,
  breakdownStatus,
  breakdownSignupMonth,
  breakdownStream,
} from "../../lib/whq-breakdown"
import {
  averageBookingsByMembershipHistory,
  formatCount,
  formatDecimal,
  formatMoney,
  formatMoneyCompact,
  formatPct,
  revenueSegments,
  storyBookingCaption,
  storyDetailedStreamCaption,
  storyDetailedStreams,
  storyExpiryBars,
  storyExpiryCaption,
  storyFormerPayerBars,
  storyFormerPayerCaption,
  storyGroupBars,
  storyGroupCaption,
  storyLocationBars,
  storyLocationCaption,
  monthlyMemberTenure,
  monthlyTenureCaption,
  monthlyTenureParagraph,
  planLapseCaption,
  storyMembershipBars,
  storyMembershipCaption,
  storyOverlap,
  storyOverlapCaption,
  storyRepeatAnnotation,
  storyRetreatMix,
  storyRetreatMixCaption,
  storySegmentCaption,
  NO_SIGNUPS_IN_PERIOD,
  storySignupsByPlan,
  storySignupsCaption,
  allTimeBadge,
  statusBadge,
  type LocationRow,
  type MonthlyTenureBucket,
  type PlanLapseBar,
  type WhqData,
  type StorySignupMonth,
} from "../../lib/whq-data"
import { useWhq } from "../../lib/whq-scope"
import { chartRow, useOpenBreakdown } from "../BreakdownDialog"
import { ChartTip } from "../widgets"
import { GOLD, GREY, GRID, NAVY, Panel, axisTick } from "../widgets"

const ACCENT = GOLD
const MUTED = GREY
const tick = { ...axisTick, fontSize: 11 }

function EmptyChart({ message = "No rows for this chart." }: { message?: string }) {
  return <p className="grid h-36 place-items-center px-6 text-center text-[13px] leading-relaxed text-taupe">{message}</p>
}

function ChartFrame({ title, caption, badge, children }: { title: string; caption: string; badge?: string; children: ReactNode }) {
  return (
    <Panel title={title} badge={badge}>
      {children}
      <p className="mt-3 text-[12px] leading-relaxed text-taupe">{caption}</p>
    </Panel>
  )
}

function EndLabel(props: { x?: string | number; y?: string | number; width?: string | number; height?: string | number; value?: string | number }) {
  const x = Number(props.x ?? 0) + Number(props.width ?? 0) + 6
  const y = Number(props.y ?? 0) + Number(props.height ?? 0) / 2
  if (!props.value) return null
  return (
    <text x={x} y={y} dominantBaseline="middle" fontSize={11} fill="#243044">
      {props.value}
    </text>
  )
}

function RaisedLabel(props: { x?: string | number; y?: string | number; width?: string | number; value?: string | number }) {
  if (props.value == null || props.value === "") return null
  const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2
  const y = Number(props.y ?? 0) - 16
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={11} fill="#243044">
      {props.value}
    </text>
  )
}

function TopLabel(props: { x?: string | number; y?: string | number; width?: string | number; value?: string | number }) {
  if (props.value == null || props.value === "") return null
  const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2
  const y = Number(props.y ?? 0) - 6
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={10} fill="#243044">
      {props.value}
    </text>
  )
}

function RowsTip({
  active,
  label,
  rows,
}: {
  active?: boolean
  label?: string | number
  rows?: { name: string; value: string; color?: string }[]
}) {
  if (!active || !rows?.length) return null
  return <ChartTip label={String(label ?? "")} rows={rows} />
}

function HorizontalBars({
  rows,
  categoryKey,
  valueKey,
  labelKey,
  fillFor,
  axisUnit,
  tickFormat,
  tipFor,
  height,
  categoryWidth = 156,
  onPick,
}: {
  rows: Record<string, string | number | boolean | null>[]
  categoryKey: string
  valueKey: string
  labelKey: string
  fillFor: (row: Record<string, string | number | boolean | null>) => string
  axisUnit: string
  tickFormat: (value: number) => string
  tipFor: (row: Record<string, string | number | boolean | null>) => { name: string; value: string }[]
  height: number
  categoryWidth?: number
  onPick?: (row: Record<string, string | number | boolean | null>) => void
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 132, left: 8, bottom: 18 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => tickFormat(Number(value))} label={{ value: axisUnit, position: "insideBottom", offset: -14, fill: "#9A8B73", fontSize: 11 }} />
          <YAxis type="category" dataKey={categoryKey} width={categoryWidth} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip
            content={(props) => {
              const row = (props.payload?.[0] as { payload?: Record<string, string | number | boolean | null> } | undefined)?.payload
              if (!props.active || !row) return null
              return <RowsTip active label={String(row[categoryKey] ?? "")} rows={tipFor(row)} />
            }}
          />
          <Bar
            dataKey={valueKey}
            isAnimationActive={false}
            barSize={16}
            cursor={onPick ? "pointer" : undefined}
            onClick={(item) => {
              const row = chartRow<Record<string, string | number | boolean | null>>(item)
              if (row && onPick) onPick(row)
            }}
          >
            {rows.map((row, index) => (
              <Cell key={`${String(row[categoryKey])}-${index}`} fill={fillFor(row)} />
            ))}
            <LabelList dataKey={labelKey} content={(props) => <EndLabel {...props} value={props.value as string | number | undefined} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function StorySectionCharts({ step }: { step: string }) {
  if (step === "01") return <FrontDoor />
  if (step === "02") return <PayingCore />
  if (step === "03") return <Retreats />
  if (step === "04") return <Overlap />
  if (step === "05") return <Concentration />
  if (step === "06") return <Groups />
  return null
}

function FrontDoor() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const status = storyMembershipBars(data)
  const months = storySignupsByPlan(data)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame title="Customers by membership status" caption={storyMembershipCaption(data)} badge={statusBadge(data)}>
        {status.every((row) => row.customers === 0) ? (
          <EmptyChart />
        ) : (
          <HorizontalBars
            rows={status}
            categoryKey="status"
            valueKey="customers"
            labelKey="label"
            axisUnit="Customers"
            tickFormat={formatCount}
            tipFor={(row) => [
              { name: "Customers", value: formatCount(Number(row.customers ?? 0)) },
              { name: "Share", value: formatPct(typeof row.share === "number" ? row.share : null) },
            ]}
            height={Math.max(260, status.length * 38 + 36)}
            fillFor={(row) => (row.highlight ? ACCENT : MUTED)}
            onPick={(row) => open(breakdownStatus(data, String(row.status ?? "")))}
          />
        )}
      </ChartFrame>
      <ChartFrame title="New sign-ups by month" caption={storySignupsCaption(data)}>
        {months.length === 0 ? (
          <EmptyChart message={NO_SIGNUPS_IN_PERIOD} />
        ) : (
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} interval={0} angle={-35} textAnchor="end" height={56} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} label={{ value: "Customers", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
                <Tooltip content={(props) => <SignupTip active={props.active} payload={props.payload as { payload?: StorySignupMonth }[] | undefined} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="free" name="Free" stackId="plan" fill={ACCENT} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<StorySignupMonth>(item); if (row && row.free) open(breakdownSignupMonth(data, row.month, "free")) }} />
                <Bar dataKey="monthly" name="Monthly" stackId="plan" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<StorySignupMonth>(item); if (row && row.monthly) open(breakdownSignupMonth(data, row.month, "monthly")) }} />
                <Bar dataKey="annual" name="Annual" stackId="plan" fill="#685F41" isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<StorySignupMonth>(item); if (row && row.annual) open(breakdownSignupMonth(data, row.month, "annual")) }}>
                  <LabelList dataKey="total" content={(props) => <TopLabel {...props} value={formatCount(Number(props.value ?? 0))} />} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartFrame>
    </div>
  )
}

function SignupTip({ active, payload }: { active?: boolean; payload?: { payload?: StorySignupMonth }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={row.label}
      rows={[
        { name: "Free", value: formatCount(row.free), color: ACCENT },
        { name: "Monthly", value: formatCount(row.monthly), color: NAVY },
        { name: "Annual", value: formatCount(row.annual), color: "#685F41" },
        { name: "Paid share", value: formatPct(row.paidShare) },
      ]}
    />
  )
}

function PayingCore() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const streams = storyDetailedStreams(data)
  const tenure = monthlyMemberTenure(data)
  return (
    <div className="space-y-4">
      <ChartFrame title="Revenue by stream" caption={storyDetailedStreamCaption(data)}>
        {streams.every((row) => row.revenue === 0) ? (
          <EmptyChart />
        ) : (
          <HorizontalBars
            rows={streams}
            categoryKey="stream"
            valueKey="revenue"
            labelKey="label"
            axisUnit="£"
            tickFormat={formatMoneyCompact}
            tipFor={(row) => [
              { name: "Revenue", value: formatMoney(Number(row.revenue ?? 0)) },
              { name: "Share of total", value: formatPct(typeof row.share === "number" ? row.share : null) },
            ]}
            height={240}
            categoryWidth={176}
            fillFor={(row) => (row.highlight ? ACCENT : MUTED)}
            onPick={(row) => { const view = breakdownStream(data, String(row.stream ?? "")); if (view) open(view) }}
          />
        )}
      </ChartFrame>
      <Panel title="Monthly members: most leave within a few months" badge={allTimeBadge(data)}>
        <p className="mb-4 max-w-3xl text-[14px] leading-relaxed text-[#243044]">{monthlyTenureParagraph(tenure)}</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <TenureMonths buckets={tenure.buckets} />
          <PlanLapse bars={tenure.lapses} data={data} />
        </div>
      </Panel>
    </div>
  )
}

function TenureMonths({ buckets }: { buckets: MonthlyTenureBucket[] }) {
  return (
    <div>
      <h3 className="mb-2 font-serif text-[18px] leading-snug text-ink">Months paid by monthly members</h3>
      {buckets.every((row) => row.customers === 0) ? (
        <EmptyChart />
      ) : (
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets} margin={{ top: 22, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="bucket" tick={tick} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} label={{ value: "Customers", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
              <Tooltip
                content={(props) => {
                  const row = (props.payload?.[0] as { payload?: MonthlyTenureBucket } | undefined)?.payload
                  if (!props.active || !row) return null
                  return <RowsTip active label={`${row.bucket} months`} rows={[{ name: "Monthly payers", value: row.label }]} />
                }}
              />
              <Bar dataKey="customers" isAnimationActive={false} barSize={36}>
                {buckets.map((row) => (
                  <Cell key={row.bucket} fill={row.highlight ? ACCENT : MUTED} />
                ))}
                <LabelList dataKey="label" content={(props) => <TopLabel {...props} value={props.value as string | number | undefined} />} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-taupe">{monthlyTenureCaption()}</p>
    </div>
  )
}

function PlanLapse({ bars, data }: { bars: PlanLapseBar[]; data: WhqData }) {
  return (
    <div>
      <h3 className="mb-2 font-serif text-[18px] leading-snug text-ink">Plans lapsed since May 2026: monthly vs annual</h3>
      {bars.every((row) => row.total === 0) ? (
        <EmptyChart />
      ) : (
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bars} margin={{ top: 28, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="plan" tick={tick} axisLine={false} tickLine={false} />
              <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => formatPct(Number(value), 0)} domain={[0, 0.5]} ticks={[0, 0.1, 0.2, 0.3, 0.4, 0.5]} label={{ value: "% lapsed", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
              <Tooltip
                content={(props) => {
                  const row = (props.payload?.[0] as { payload?: PlanLapseBar } | undefined)?.payload
                  if (!props.active || !row) return null
                  return <RowsTip active label={row.plan} rows={[{ name: "Lapsed", value: row.label }, { name: "Share", value: formatPct(row.share) }]} />
                }}
              />
              <Bar dataKey="share" isAnimationActive={false} barSize={48}>
                {bars.map((row) => (
                  <Cell key={row.plan} fill={row.plan === "Monthly" ? NAVY : GOLD} />
                ))}
                <LabelList dataKey="label" content={(props) => <RaisedLabel {...props} value={props.value as string | number | undefined} />} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-taupe">{planLapseCaption(data)}</p>
    </div>
  )
}

function Retreats() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const mix = storyRetreatMix(data)
  const locations = storyLocationBars(data)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame title="Customers and revenue by bookings" caption={storyRetreatMixCaption(data)}>
        {mix.every((row) => row.customers === 0) ? (
          <EmptyChart />
        ) : (
          <>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mix.map((row) => ({ ...row, customerPercent: (row.customerShare ?? 0) * 100, revenuePercent: (row.revenueShare ?? 0) * 100 }))} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="bucket" tick={tick} axisLine={false} tickLine={false} />
                  <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} label={{ value: "%", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
                  <Tooltip content={(props) => <MixTip active={props.active} payload={props.payload as { payload?: (typeof mix)[number] }[] | undefined} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="customerPercent" name="% of customers" fill={ACCENT} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ bucket: string }>(item); if (row) open(breakdownBookingBucket(data, row.bucket, "mix")) }}>
                    {mix.map((row) => (
                      <Cell key={`customers-${row.bucket}`} fill={row.repeat ? ACCENT : MUTED} />
                    ))}
                    <LabelList dataKey="customerShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
                  </Bar>
                  <Bar dataKey="revenuePercent" name="% of revenue" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ bucket: string }>(item); if (row) open(breakdownBookingBucket(data, row.bucket, "mix")) }}>
                    {mix.map((row) => (
                      <Cell key={`revenue-${row.bucket}`} fill={row.repeat ? NAVY : "#E7E0D4"} />
                    ))}
                    <LabelList dataKey="revenueShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[13px] text-[#243044]">{storyRepeatAnnotation(data)}</p>
          </>
        )}
      </ChartFrame>
      <ChartFrame title="Retreat revenue by location" caption={storyLocationCaption(data)}>
        {locations.length === 0 ? (
          <EmptyChart />
        ) : (
          <LocationChart rows={locations} onPick={(location) => open(breakdownLocation(data, location))} />
        )}
      </ChartFrame>
    </div>
  )
}

function MixTip({ active, payload }: { active?: boolean; payload?: { payload?: ReturnType<typeof storyRetreatMix>[number] }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={`${row.bucket} retreats`}
      rows={[
        { name: "Customers", value: `${formatCount(row.customers)} (${formatPct(row.customerShare)})` },
        { name: "Retreat revenue", value: `${formatMoney(row.revenue)} (${formatPct(row.revenueShare)})` },
      ]}
    />
  )
}

function LocationChart({ rows, onPick }: { rows: (LocationRow & { label: string; unrecorded: boolean })[]; onPick?: (location: string) => void }) {
  return (
    <div style={{ height: Math.max(240, rows.length * 36 + 28) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 88, left: 8, bottom: 16 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoneyCompact(Number(value))} label={{ value: "£", position: "insideBottom", offset: -12, fill: "#9A8B73", fontSize: 11 }} />
          <YAxis type="category" dataKey="location" width={168} tick={{ ...tick, fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={(props) => <LocationTip active={props.active} payload={props.payload as { payload?: LocationRow }[] | undefined} />} />
          <Bar dataKey="revenue" isAnimationActive={false} barSize={16} cursor={onPick ? "pointer" : undefined} onClick={(item) => { const row = chartRow<LocationRow>(item); if (row && onPick) onPick(row.location) }}>
            {rows.map((row) => (
              <Cell key={row.location} fill={row.unrecorded ? MUTED : NAVY} />
            ))}
            <LabelList dataKey="label" content={(props) => <EndLabel {...props} value={props.value as string | undefined} />} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function LocationTip({ active, payload }: { active?: boolean; payload?: { payload?: LocationRow }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={row.location}
      rows={[
        { name: "Revenue", value: formatMoney(row.revenue) },
        { name: "Places", value: formatCount(row.places) },
        { name: "Customers", value: formatCount(row.customers) },
      ]}
    />
  )
}

function Overlap() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const cells = storyOverlap(data)
  const bookings = averageBookingsByMembershipHistory(data)
  const max = Math.max(...cells.map((cell) => cell.customers), 1)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame title="Membership and retreat overlap" caption={storyOverlapCaption(data)} badge={allTimeBadge(data)}>
        {cells.every((cell) => cell.customers === 0) ? (
          <EmptyChart />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className="px-2 py-2" />
                  <th className="px-3 py-2 font-medium text-[#243044]">Retreat customer</th>
                  <th className="px-3 py-2 font-medium text-[#243044]">Not a retreat customer</th>
                </tr>
              </thead>
              <tbody>
                {["Ever paid", "Never paid"].map((rowName) => (
                  <tr key={rowName}>
                    <th className="px-2 py-2 text-left font-medium text-[#243044]">{rowName}</th>
                    {["Retreat customer", "Not a retreat customer"].map((column) => {
                      const cell = cells.find((item) => item.row === rowName && item.column === column)
                      const weight = cell ? cell.customers / max : 0
                      return (
                        <td key={column} className={`px-3 py-3 align-top ${cell?.highlight ? "border-2 border-[#8B7E57]" : "border border-line"}`} style={{ background: `rgba(139, 126, 87, ${0.08 + weight * 0.45})` }}>
                          <button type="button" className="w-full text-left" onClick={() => open(breakdownOverlap(data, rowName, column))}>
                            <p className="font-serif text-[22px] leading-none text-ink">{formatCount(cell?.customers ?? 0)}</p>
                            {cell?.note ? <p className="mt-2 text-[12px] leading-snug text-[#243044]">{cell.note}</p> : null}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartFrame>
      <ChartFrame title="Average retreat bookings" caption={storyBookingCaption(data)} badge={allTimeBadge(data)}>
        {bookings.every((row) => row.customers === 0) ? (
          <EmptyChart />
        ) : (
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bookings} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="type" tick={tick} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={tick} axisLine={false} tickLine={false} label={{ value: "Bookings", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
                <Tooltip content={(props) => <BookingTip active={props.active} payload={props.payload as { payload?: (typeof bookings)[number] }[] | undefined} />} />
                <Bar dataKey="average" name="Average bookings" fill={ACCENT} isAnimationActive={false} barSize={48} cursor="pointer" onClick={(item) => { const row = chartRow<{ type: string }>(item); if (row) open(breakdownBookingGroup(data, row.type)) }}>
                  <LabelList dataKey="average" content={(props) => <TopLabel {...props} value={formatDecimal(typeof props.value === "number" ? props.value : null)} />} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartFrame>
    </div>
  )
}

function BookingTip({ active, payload }: { active?: boolean; payload?: { payload?: { type: string; customers: number; average: number | null } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={row.type}
      rows={[
        { name: "Average bookings", value: formatDecimal(row.average) },
        { name: "Customers", value: formatCount(row.customers) },
      ]}
    />
  )
}

function Concentration() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const segments = revenueSegments(data).map((row) => ({
    ...row,
    customerPercent: (row.customerShare ?? 0) * 100,
    revenuePercent: (row.revenueShare ?? 0) * 100,
  }))
  const former = storyFormerPayerBars(data)
  const expiry = storyExpiryBars(data)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame title="Customers and revenue by segment" caption={storySegmentCaption(data)} badge={allTimeBadge(data)}>
        {segments.every((row) => row.customers === 0) ? (
          <EmptyChart />
        ) : (
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments} margin={{ top: 18, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="segment" tick={tick} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} label={{ value: "%", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
                <Tooltip content={(props) => <SegmentTip active={props.active} payload={props.payload as { payload?: (typeof segments)[number] }[] | undefined} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="customerPercent" name="% of customers" fill={ACCENT} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ segment: string }>(item); if (row) open(breakdownSegment(data, row.segment)) }}>
                  {segments.map((row) => (
                    <Cell key={`customers-${row.segment}`} fill={row.segment === "A" ? ACCENT : MUTED} />
                  ))}
                  <LabelList dataKey="customerShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
                </Bar>
                <Bar dataKey="revenuePercent" name="% of revenue" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ segment: string }>(item); if (row) open(breakdownSegment(data, row.segment)) }}>
                  {segments.map((row) => (
                    <Cell key={`revenue-${row.segment}`} fill={row.segment === "A" ? NAVY : "#E7E0D4"} />
                  ))}
                  <LabelList dataKey="revenueShare" content={(props) => <TopLabel {...props} value={formatPct(typeof props.value === "number" ? props.value : null)} />} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartFrame>
      <ChartFrame title="Former payers by membership" caption={storyFormerPayerCaption(data)} badge={allTimeBadge(data)}>
        {former.length === 0 ? (
          <EmptyChart />
        ) : (
          <HorizontalBars
            rows={former}
            categoryKey="status"
            valueKey="customers"
            labelKey="label"
            axisUnit="Customers"
            tickFormat={formatCount}
            tipFor={(row) => [
              { name: "Customers", value: formatCount(Number(row.customers ?? 0)) },
              { name: "Share of former payers", value: formatPct(typeof row.share === "number" ? row.share : null) },
            ]}
            height={Math.max(220, former.length * 44 + 36)}
            fillFor={() => ACCENT}
            onPick={(row) => open(breakdownFormerStatus(data, String(row.status ?? "")))}
          />
        )}
      </ChartFrame>
      <div className="lg:col-span-2">
        <ChartFrame title="Auto-renew off by expiry month" caption={storyExpiryCaption(data)} badge={statusBadge(data)}>
          {expiry.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expiry} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={{ ...tick, fontSize: 10 }} interval={0} angle={-40} textAnchor="end" height={64} axisLine={false} tickLine={false} />
                  <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} label={{ value: "Members", angle: -90, position: "insideLeft", fill: "#9A8B73", fontSize: 11 }} />
                  <Tooltip content={(props) => <ExpiryTip active={props.active} payload={props.payload as { payload?: (typeof expiry)[number] }[] | undefined} />} />
                  <Bar dataKey="count" name="Members" isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ month: string }>(item); if (row) open(breakdownExpiryMonth(data, row.month)) }}>
                    {expiry.map((row) => (
                      <Cell key={row.month || row.label} fill={row.withinCutoff ? ACCENT : MUTED} />
                    ))}
                    <LabelList dataKey="labelText" content={(props) => <TopLabel {...props} value={props.value as string | undefined} />} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartFrame>
      </div>
    </div>
  )
}

function SegmentTip({ active, payload }: { active?: boolean; payload?: { payload?: { segment: string; customers: number; customerShare: number | null; revenue: number; revenueShare: number | null } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={`Segment ${row.segment}`}
      rows={[
        { name: "Customers", value: `${formatCount(row.customers)} (${formatPct(row.customerShare)})` },
        { name: "Revenue", value: `${formatMoney(row.revenue)} (${formatPct(row.revenueShare)})` },
      ]}
    />
  )
}

function ExpiryTip({ active, payload }: { active?: boolean; payload?: { payload?: { label: string; count: number; withinCutoff: boolean } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={row.label}
      rows={[
        { name: "Members", value: formatCount(row.count) },
        { name: "On or before Feb 2027", value: row.withinCutoff ? "Yes" : "No" },
      ]}
    />
  )
}

function Groups() {
  const data = useWhq()
  const open = useOpenBreakdown()
  const groups = storyGroupBars(data)
  return (
    <ChartFrame title="Existing customer groups" caption={storyGroupCaption(data)} badge={allTimeBadge(data)}>
      {groups.length === 0 ? (
        <EmptyChart />
      ) : (
        <div style={{ height: Math.max(280, groups.length * 48 + 28) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={groups} layout="vertical" margin={{ top: 4, right: 56, left: 8, bottom: 16 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={tick} axisLine={false} tickLine={false} label={{ value: "Customers", position: "insideBottom", offset: -12, fill: "#9A8B73", fontSize: 11 }} />
              <YAxis type="category" dataKey="group" width={210} tick={<GroupTick />} axisLine={false} tickLine={false} />
              <Tooltip content={(props) => <GroupTip active={props.active} payload={props.payload as { payload?: (typeof groups)[number] }[] | undefined} />} />
              <Bar dataKey="customers" isAnimationActive={false} barSize={16} cursor="pointer" onClick={(item) => { const row = chartRow<{ group: string }>(item); if (row) open(breakdownGroup(data, row.group)) }}>
                {groups.map((row) => (
                  <Cell key={row.group} fill={row.highlight ? ACCENT : MUTED} />
                ))}
                <LabelList dataKey="label" content={(props) => <EndLabel {...props} value={props.value as string | undefined} />} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartFrame>
  )
}

function GroupTick(props: { x?: number; y?: number; payload?: { value?: string } }) {
  const text = String(props.payload?.value ?? "")
  const lines: string[] = []
  let line = ""
  text.split(" ").forEach((word) => {
    const next = line ? `${line} ${word}` : word
    if (next.length > 28 && line) {
      lines.push(line)
      line = word
    } else line = next
  })
  if (line) lines.push(line)
  const x = Number(props.x ?? 0)
  const y = Number(props.y ?? 0) - ((lines.length - 1) * 12) / 2
  return (
    <text x={x} y={y} textAnchor="end" fill="#9A8B73" fontSize={10}>
      {lines.map((item, index) => (
        <tspan key={item} x={x} dy={index === 0 ? 0 : 12}>
          {item}
        </tspan>
      ))}
    </text>
  )
}

function GroupTip({ active, payload }: { active?: boolean; payload?: { payload?: { group: string; customers: number; revenue: number; average: number | null } }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <RowsTip
      active
      label={row.group}
      rows={[
        { name: "Customers", value: formatCount(row.customers) },
        { name: "Total revenue", value: formatMoney(row.revenue) },
        { name: "Average revenue", value: formatMoney(row.average ?? 0) },
      ]}
    />
  )
}
