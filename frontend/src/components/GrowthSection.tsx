import { useState, type ReactNode } from "react"
import { Bar, CartesianGrid, ComposedChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ANNUAL_LIST_PRICE, ANNUAL_ONE_PAYMENT_BELOW, GROWTH_YEAR_1, GROWTH_YEAR_2, MONTHLY_LIST_PRICE, averageOrderValue, formatCount, formatMoney, formatPct, formatSignedPct, formatUkDate, getWhq, giftedComplimentaryNote, growthComparison, membershipReceivedExample, membershipReceivedForCustomer, retreatYearComparison, scopeByDate, type FlowMonth, type PayingPoint } from "../lib/whq-data"
import { useScope } from "../lib/whq-scope"
import { WhqTip } from "./WhqTip"
import { GOLD, GRID, NAVY, Panel, axisTick, deltaClass } from "./widgets"

function changeDirection(current: number, previous: number): "up" | "down" | "flat" {
  if (previous === 0) return "flat"
  const change = (current - previous) / previous
  if (Math.abs(change) < 0.0005) return "flat"
  return change > 0 ? "up" : "down"
}

function signedChange(delta: number, kind: "money" | "count"): string {
  if (kind === "money") return delta > 0 ? `+${formatMoney(delta)}` : formatMoney(delta)
  if (delta > 0) return `+${formatCount(delta)}`
  if (delta < 0) return `−${formatCount(Math.abs(delta))}`
  return formatCount(0)
}

function YearTile({ label, before, after, previous, current, detail, when, absolute }: { label: string; before: string; after: string; previous: number; current: number; detail?: string; when?: ReactNode; absolute?: "money" | "count" }) {
  const direction = changeDirection(current, previous)
  const arrow = direction === "up" ? "▲" : direction === "down" ? "▼" : "–"
  const percent = formatSignedPct(previous === 0 ? null : (current - previous) / previous)
  const change = absolute ? `${signedChange(current - previous, absolute)} (${percent})` : percent
  return (
    <article className="h-full border border-line bg-paper px-4 py-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#968963]">{label}</p>
      <p className="mt-2 font-serif text-[22px] leading-tight text-ink">
        {before} <span className="text-taupe">→</span> {after}
      </p>
      <p className={`mt-2 text-[13px] ${deltaClass(direction)}`}>
        {arrow} {change}
      </p>
      {detail ? <p className="mt-1 text-[13px] text-[#243044]">{detail}</p> : null}
      <p className="mt-2 text-[12px] leading-relaxed text-taupe">{when ?? `${GROWTH_YEAR_1.label} against ${GROWTH_YEAR_2.label}`}</p>
    </article>
  )
}

function signedCount(value: number): string {
  if (value > 0) return `+${formatCount(value)}`
  return formatCount(value)
}

export function GrowthSection() {
  const { data } = useScope()
  const growth = growthComparison(data)
  const full = getWhq()
  const retreats = retreatYearComparison(full)
  const aov1 = averageOrderValue(scopeByDate(full, { start: GROWTH_YEAR_1.start, end: GROWTH_YEAR_1.end })) ?? 0
  const aov2 = averageOrderValue(scopeByDate(full, { start: GROWTH_YEAR_2.start, end: GROWTH_YEAR_2.end })) ?? 0
  const [split, setSplit] = useState(false)
  const on31Oct = "31 Oct 2025 against 31 Oct 2026"
  const whole1 = growth.shop1 + growth.received1.mid
  const whole2 = growth.shop2 + growth.received2.mid
  const receivedRange = (
    <>
      Range <span className="whitespace-nowrap">{formatMoney(growth.received1.low)}–{formatMoney(growth.received1.high)}</span>
      {" → "}
      <span className="whitespace-nowrap">{formatMoney(growth.received2.low)}–{formatMoney(growth.received2.high)}</span>
      . Exact for {formatPct(growth.receivedExactShare)} of the money; for the rest we know how many payments were made but not which months were skipped.
    </>
  )
  const example = membershipReceivedExample(membershipReceivedForCustomer("U12704"))
  const methodSplit = growth.receivedSplit
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-[26px] leading-tight text-ink">Is the business growing?</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <YearTile
          label="Whole business revenue"
          before={formatMoney(whole1)}
          after={formatMoney(whole2)}
          previous={whole1}
          current={whole2}
          absolute="money"
          when="Shop and membership money received in each 12-month period."
        />
        <YearTile
          label="Membership money received"
          before={formatMoney(growth.received1.mid)}
          after={formatMoney(growth.received2.mid)}
          previous={growth.received1.mid}
          current={growth.received2.mid}
          absolute="money"
          when={receivedRange}
        />
        <YearTile label="Shop revenue" before={formatMoney(growth.shop1)} after={formatMoney(growth.shop2)} previous={growth.shop1} current={growth.shop2} absolute="money" />
        <YearTile
          label="Retreat customers"
          before={formatCount(retreats.customers1)}
          after={formatCount(retreats.customers2)}
          previous={retreats.customers1}
          current={retreats.customers2}
          absolute="count"
          detail={`${formatCount(retreats.places1)} → ${formatCount(retreats.places2)} places`}
        />
        <YearTile label="Average order value" before={formatMoney(aov1)} after={formatMoney(aov2)} previous={aov1} current={aov2} absolute="money" />
        <YearTile label="Paying members on 31 Oct" before={formatCount(growth.members1)} after={`${formatCount(growth.members2)} (31 Oct 2026)`} previous={growth.members1} current={growth.members2} absolute="count" when={on31Oct} />
      </div>
      <details className="border border-line bg-paper px-4 py-3">
        <summary className="cursor-pointer text-[13px] font-medium text-[#243044]">How we worked out membership money</summary>
        <div className="mt-3 max-w-3xl space-y-3 text-[13px] leading-relaxed text-[#243044]">
          <p>Each customer's recorded membership payments are placed into calendar months. Year 1 is {GROWTH_YEAR_1.label}. Year 2 is {GROWTH_YEAR_2.label}. The figure on the tile is the midpoint of the low and the high.</p>
          <p>Memberpress annual-only: the number of payments is the total divided by {formatMoney(ANNUAL_LIST_PRICE)}, rounded, and at least one. A total under {formatMoney(ANNUAL_ONE_PAYMENT_BELOW)} counts as one payment. Payments sit on the first transaction month and every 12 months after it. When there is more than one, the last payment is moved to the last transaction month. Each payment is an equal share of the total. This is exact.</p>
          <p>Memberpress monthly-only: the number of payments is the total divided by {formatMoney(MONTHLY_LIST_PRICE)}, rounded, and at least one. When that covers every month from the first transaction to the last, there is one payment in each of those months, and that is exact. When some months were skipped, we don't know which. We average a gap at the end and a gap at the start, and keep the lower and higher year as the range.</p>
          <p>Memberpress, both plans: the total is spread evenly over every month from the first transaction to the last.</p>
          <p>Memberful Monthly or Annual: the number of payments is the total divided by {formatMoney(MONTHLY_LIST_PRICE)} or {formatMoney(ANNUAL_LIST_PRICE)}, rounded, and at least one. Payments are counted backwards from the expiry month, one month at a time for Monthly and 12 months for Annual. Bursary donations are left out. This is exact.</p>
          <p>Memberpress money: exact {formatMoney(methodSplit.exactMoney)} ({formatCount(methodSplit.exactCustomers)} customers), range {formatMoney(methodSplit.rangeMoney)} ({formatCount(methodSplit.rangeCustomers)} customers), spread {formatMoney(methodSplit.spreadMoney)} ({formatCount(methodSplit.spreadCustomers)} customers).</p>
          <p>For example, customer U12704: {example}</p>
        </div>
      </details>
      <p className="text-[12px] leading-relaxed text-taupe">
        Paid plans with no recorded payment ({formatCount(growth.excludedUnpaid)} on {formatUkDate(GROWTH_YEAR_2.end)}, mostly Gold Star bursary years moved over as Annual) are left out, so both years are counted the same way.
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Paying members by month" aside="Chart A">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setSplit((value) => !value)}
              className={`border px-2.5 py-1 text-[12px] ${split ? "border-[#8B7E57] bg-paper text-ink" : "border-line text-[#243044]"}`}
            >
              {split ? "Showing monthly and annual" : "Split by plan"}
            </button>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growth.payingMonths} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={2} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={(props) => <PayingTip active={props.active} payload={props.payload as { payload?: PayingPoint }[] | undefined} split={split} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {split ? (
                  <>
                    <Line type="linear" dataKey="estimateMonthly" name="Monthly estimate" stroke={NAVY} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="estimateAnnual" name="Annual estimate" stroke={GOLD} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="exactMonthly" name="Monthly exact" stroke={NAVY} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="exactAnnual" name="Annual exact" stroke={GOLD} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                  </>
                ) : (
                  <>
                    <Line type="linear" dataKey="estimate" name="Estimate (Memberpress)" stroke={NAVY} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="exact" name="Exact (Memberful)" stroke="#243044" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-taupe">
            Each point is the last day of the month. The dashed line is the Memberpress estimate: annual only when the customer has been annual and never monthly, and everyone else who has spent more than £0 is monthly. They are active when the first payment is on or before that day and the last payment plus 365 days (annual) or 31 days (monthly) is on or after it. The solid line counts a Memberful Monthly or Annual plan only when it was created on or before that day, expires on or after it, and recorded Memberpress plus Memberful spend is above £0. April 2026 is left blank because the Memberpress export ends 7 May 2026. Nov 2024 and Nov 2026 are left out.
          </p>
        </Panel>
        <Panel title="New vs lapsed paying members per month" aside="Chart B">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={growth.flowMonths} margin={{ top: 16, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={(props) => <FlowTip active={props.active} payload={props.payload as { payload?: FlowMonth }[] | undefined} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="newPaying" name="New paying" fill={NAVY} isAnimationActive={false} />
                <Bar dataKey="lapsed" name="Lapsed" fill="#B4453A" isAnimationActive={false} />
                <Line type="linear" dataKey="net" name="Net (new − lapsed)" stroke="#243044" strokeWidth={1.5} dot={{ r: 3 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-taupe">
            New paying is {formatCount(growth.newPaying)}: a Memberful sign-up after the 8 May 2026 migration, on Monthly or Annual, with a recorded payment. Lapsed is {formatCount(growth.lapsed)}: a Monthly or Annual plan that is no longer active, counted in the expiry month, with a recorded payment. The line is new minus lapsed. * Nov 2026 is a part month (export ends 27 Nov). Within Year 2 (May–Oct 2026): {formatCount(growth.newPayingYear2)} new vs {formatCount(growth.lapsedYear2)} lapsed. New paying: {giftedComplimentaryNote(growth.newLeftOut)} Lapsed: {giftedComplimentaryNote(growth.lapsedLeftOut)}
          </p>
        </Panel>
      </div>
    </section>
  )
}

function PayingTip({ active, payload, split }: { active?: boolean; payload?: { payload?: PayingPoint }[]; split: boolean }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  if (row.gap) {
    return <WhqTip active label={row.label} format={formatCount} payload={[{ name: "Left out", value: "Memberpress export ends 7 May 2026" }]} />
  }
  const rows = split
    ? [
        { name: "Monthly estimate", value: row.estimateMonthly == null ? "—" : formatCount(row.estimateMonthly), color: NAVY },
        { name: "Annual estimate", value: row.estimateAnnual == null ? "—" : formatCount(row.estimateAnnual), color: GOLD },
        { name: "Monthly exact", value: row.exactMonthly == null ? "—" : formatCount(row.exactMonthly), color: NAVY },
        { name: "Annual exact", value: row.exactAnnual == null ? "—" : formatCount(row.exactAnnual), color: GOLD },
      ]
    : [
        { name: "Estimate (Memberpress)", value: row.estimate == null ? "—" : formatCount(row.estimate), color: NAVY },
        { name: "Exact (Memberful)", value: row.exact == null ? "—" : formatCount(row.exact) },
      ]
  return <WhqTip active label={row.label} format={formatCount} payload={rows} />
}

function FlowTip({ active, payload }: { active?: boolean; payload?: { payload?: FlowMonth }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <WhqTip
      active
      label={row.partMonth ? `${row.label} part month` : row.label}
      format={formatCount}
      payload={[
        { name: "New paying", value: formatCount(row.newPaying), color: NAVY },
        { name: "Lapsed", value: formatCount(row.lapsed), color: "#B4453A" },
        { name: "Net", value: signedCount(row.net) },
      ]}
    />
  )
}
