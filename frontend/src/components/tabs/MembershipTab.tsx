import { useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  acquisitionChannelOptions,
  autoRenewCaption,
  annualAutoRenewOffByExpiryMonth,
  conversionByChannel,
  conversionBySignupGoal,
  formatCount,
  formatPct,
  membershipKpis,
  signupsOutOfRange,
  NO_SIGNUPS_IN_PERIOD,
  membershipStatusBreakdown,
  newSignupsByMonth,
  statusBadge,
  signupPlanOptions,
  withSignupFilters,
  type ChannelConversion,
  type ExpiryMonth,
  type GoalConversion,
  type SignupMonth,
  type StatusRow,
} from "../../lib/whq-data"
import { breakdownChannel, breakdownExpiryMonth, breakdownForKpi, breakdownGoal, breakdownSignupMonth, breakdownStatus } from "../../lib/whq-breakdown"
import { useScope } from "../../lib/whq-scope"
import { chartRow, useOpenBreakdown } from "../BreakdownDialog"
import { HeadlineFindings } from "../HeadlineFindings"
import { MultiSelect, ResetButton } from "../FilterBar"
import { WhqTip } from "../WhqTip"
import { GOLD, GREY, GRID, KpiCard, NAVY, Panel, axisTick, DataTable } from "../widgets"

export function MembershipTab() {
  const scope = useScope()
  const [channels, setChannels] = useState<string[]>([])
  const [plans, setPlans] = useState<string[]>([])
  const data = withSignupFilters(scope.data, channels, plans)
  const previous = scope.previous ? withSignupFilters(scope.previous, channels, plans) : null
  const open = useOpenBreakdown()
  const signupsBlocked = signupsOutOfRange(data)
  const signups = newSignupsByMonth(data)
  const expiry = annualAutoRenewOffByExpiryMonth(data)
  const status = membershipStatusBreakdown(data).map((row, index) => ({ ...row, sequence: index }))
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <MultiSelect label="Channel" options={acquisitionChannelOptions(scope.data)} selected={channels} onChange={setChannels} />
        <MultiSelect label="Plan" options={signupPlanOptions()} selected={plans} onChange={setPlans} />
        <ResetButton onClick={() => { setChannels([]); setPlans([]) }} />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {membershipKpis(data, previous).map((kpi) => (
          <KpiCard key={kpi.key ?? kpi.label} label={kpi.label} value={kpi.value} lines={kpi.lines} caption={kpi.caption} tone={kpi.tone} badge={kpi.badge} onClick={kpi.key === "signups" && signupsBlocked ? undefined : () => { const view = breakdownForKpi(data, kpi.key ?? kpi.label); if (view) open(view) }} />
        ))}
      </div>
      <HeadlineFindings only={["bursary-annual"]} heading={null} />

      <Panel title="Membership status" aside="Every customer" badge={statusBadge(scope.data)}>
        <DataTable
          rows={status}
          filename="membership-status.csv"
          searchText={(row) => row.status}
          initialSort="sequence"
          initialAscending
          onRow={(row) => open(breakdownStatus(data, row.status))}
          columns={[
            { key: "sequence", header: "Status", sort: (row: StatusRow & { sequence: number }) => row.sequence, csv: (row) => row.status, render: (row) => row.status },
            { key: "customers", header: "Customers", align: "right", sort: (row: StatusRow & { sequence: number }) => row.customers, render: (row) => formatCount(row.customers) },
            { key: "share", header: "Share", align: "right", sort: (row: StatusRow & { sequence: number }) => row.share ?? -1, render: (row) => formatPct(row.share) },
          ]}
        />
      </Panel>

      {signupsBlocked ? <p className="text-[14px] leading-relaxed text-[#243044]">{NO_SIGNUPS_IN_PERIOD}</p> : (
      <Panel title="New sign-ups by month" aside="Since May 2026">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={signups} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="free" name="Free" stackId="signups" fill={GREY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<SignupMonth>(item); if (row && row.free) open(breakdownSignupMonth(data, row.month, "free")) }} />
              <Bar dataKey="paid" name="Monthly or annual" stackId="signups" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<SignupMonth>(item); if (row && row.paid) open(breakdownSignupMonth(data, row.month, "paid")) }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      )}

      {signupsBlocked ? null : (
      <Panel title="Conversion by channel" aside="New sign-ups">
        <DataTable
          rows={conversionByChannel(data)}
          filename="conversion-by-channel.csv"
          searchText={(row) => row.channel}
          initialSort="signups"
          onRow={(row) => open(breakdownChannel(data, row.channel))}
          columns={[
            { key: "channel", header: "Channel", sort: (row: ChannelConversion) => row.channel, render: (row) => row.channel },
            { key: "signups", header: "Sign-ups", align: "right", sort: (row: ChannelConversion) => row.signups, render: (row) => formatCount(row.signups) },
            { key: "paid", header: "Paid", align: "right", sort: (row: ChannelConversion) => row.paid, render: (row) => formatCount(row.paid) },
            { key: "conversion", header: "Conversion", align: "right", sort: (row: ChannelConversion) => row.conversion ?? -1, render: (row) => formatPct(row.conversion) },
          ]}
        />
      </Panel>
      )}

      <Panel title="Annual auto-renew off, by expiry" badge={statusBadge(scope.data)}>
        <p className="mb-4 max-w-3xl text-[14px] leading-relaxed text-[#243044]">{autoRenewCaption(data)}</p>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={expiry} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={{ ...axisTick, fontSize: 10 }} interval={0} angle={-40} textAnchor="end" height={64} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
              <Bar dataKey="count" name="Members" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<ExpiryMonth>(item); if (row) open(breakdownExpiryMonth(data, row.month)) }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {signupsBlocked ? null : (
      <Panel title="Sign-up goal" aside="New sign-ups, blank answers grouped">
        <DataTable
          rows={conversionBySignupGoal(data)}
          filename="conversion-by-goal.csv"
          searchText={(row) => row.goal}
          initialSort="signups"
          onRow={(row) => open(breakdownGoal(data, row.goal))}
          columns={[
            { key: "goal", header: "Goal", sort: (row: GoalConversion) => row.goal, render: (row) => row.goal },
            { key: "signups", header: "Sign-ups", align: "right", sort: (row: GoalConversion) => row.signups, render: (row) => formatCount(row.signups) },
            { key: "paid", header: "Paid", align: "right", sort: (row: GoalConversion) => row.paid, render: (row) => formatCount(row.paid) },
            { key: "conversion", header: "Conversion", align: "right", sort: (row: GoalConversion) => row.conversion ?? -1, render: (row) => formatPct(row.conversion) },
          ]}
        />
      </Panel>
      )}
    </div>
  )
}
