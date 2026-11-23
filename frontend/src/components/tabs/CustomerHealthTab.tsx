import { useMemo, useState } from "react"
import { Bar, CartesianGrid, Cell, ComposedChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import type { BridgeStepId, LapsedRow } from "../../data/sales"
import { formatChartLabel, formatCompact, formatPounds, pctChange } from "../../lib/money"
import { basketFinding, bridgeCustomerFinding, bridgeSegmentFinding, lapsedListFinding, lapsedRowFinding, newCustomersFinding } from "../finding"
import { ChartTip, DataTable, GOLD, GRID, KpiCard, NAVY, Note, Panel, RED, axisTick, deltaFrom, signed } from "../widgets"

export function CustomerHealthTab() {
  const { model, openFinding, pushFinding } = useSales()
  const [search, setSearch] = useState("")
  const labelled = useMemo(() => new Set(model.lapsed.slice(0, 10).map((row) => row.accountRef)), [model.lapsed])
  const earlierCustomers = model.bridgeCustomers.filter((row) => row.prior > 0)
  const laterCustomers = model.bridgeCustomers.filter((row) => row.latest > 0)
  const per = (rows: typeof earlierCustomers, invoices: "priorInvoices" | "latestInvoices") => (rows.length ? rows.reduce((total, row) => total + row[invoices], 0) / rows.length : 0)
  const each = (rows: typeof earlierCustomers, money: "prior" | "latest") => (rows.length ? rows.reduce((total, row) => total + row[money], 0) / rows.length : 0)
  const openBar = (id: BridgeStepId) => openFinding(bridgeSegmentFinding(model, id, (accountRef) => pushFinding(bridgeCustomerFinding(model, accountRef))))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          tone="red"
          label={`Active sundries customers, ${model.bridgeLatestLabel}`}
          value={laterCustomers.length.toLocaleString("en-GB")}
          lines={[{ text: `${signed(pctChange(laterCustomers.length, earlierCustomers.length))} vs ${model.bridgePriorLabel}`, direction: deltaFrom(pctChange(laterCustomers.length, earlierCustomers.length)) }]}
          caption={model.bridgePriorLabel}
          onClick={() => openBar("latest")}
        />
        <KpiCard
          label="Customers lost / won"
          value={`${model.lostCustomers.toLocaleString("en-GB")} / ${model.wonCustomers.toLocaleString("en-GB")}`}
          lines={[{ text: `${formatCompact(model.lostValue)} lost · ${formatCompact(model.wonValue)} won`, direction: "flat" }]}
          caption={`${model.bridgePriorLabel} vs ${model.bridgeLatestLabel}`}
          onClick={() => openBar("lost")}
        />
        <KpiCard
          label="Lapsed regulars"
          value={`${model.lapsed.length.toLocaleString("en-GB")} · ${formatCompact(model.lapsedValue)}`}
          lines={[]}
          caption="Value per year, last 24 months ÷ 2"
          onClick={() => openFinding(lapsedListFinding(model))}
        />
        <KpiCard
          tone="red"
          label={`Sundries, ${model.bridgeLatestLabel}`}
          value={formatPounds(model.latest12)}
          lines={[{ text: `${signed(pctChange(model.latest12, model.prior12))} vs ${model.bridgePriorLabel}`, direction: deltaFrom(pctChange(model.latest12, model.prior12)) }]}
          caption={formatPounds(model.prior12)}
          onClick={() => openBar("latest")}
        />
      </div>

      <Panel title="New customers don't replace the ones being lost" aside={`${model.bridgePriorLabel} vs ${model.bridgeLatestLabel}`}>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={model.bridge} margin={{ top: 8, right: 8, left: 0, bottom: 36 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#9A8B73" }} interval={0} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as (typeof model.bridge)[number]
                  return <ChartTip label={row.name} rows={[{ name: "£", value: formatPounds(row.kind === "total" ? row.delta : row.delta) }, { name: "Customers", value: row.customers.toLocaleString("en-GB") }]} />
                }}
              />
              <Bar
                dataKey="base"
                stackId="w"
                fill="transparent"
                isAnimationActive={false}
                legendType="none"
                cursor="pointer"
                onClick={(data, _index, event) => {
                  event.stopPropagation()
                  openBar((data.payload as (typeof model.bridge)[number]).id)
                }}
              />
              <Bar
                dataKey="height"
                stackId="w"
                isAnimationActive={false}
                cursor="pointer"
                onClick={(data, _index, event) => {
                  event.stopPropagation()
                  openBar((data.payload as (typeof model.bridge)[number]).id)
                }}
              >
                {model.bridge.map((step) => (
                  <Cell key={step.name} fill={step.kind === "total" ? GOLD : step.kind === "down" ? RED : NAVY} />
                ))}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Fewer customers, same basket" aside={`${model.bridgePriorLabel} vs ${model.bridgeLatestLabel}`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <MiniBars title="Active customers" data={[{ year: model.bridgePriorYear, label: model.bridgePriorLabel, value: earlierCustomers.length }, { year: model.bridgeLatestYear, label: model.bridgeLatestLabel, value: laterCustomers.length }]} format={(value) => value.toLocaleString("en-GB")} onOpen={() => openBar("latest")} />
          <MiniBars
            title="Orders per customer"
            data={[{ year: model.bridgePriorYear, label: model.bridgePriorLabel, value: per(earlierCustomers, "priorInvoices") }, { year: model.bridgeLatestYear, label: model.bridgeLatestLabel, value: per(laterCustomers, "latestInvoices") }]}
            format={(value) => value.toFixed(2)}
            onOpen={() => openFinding(basketFinding(model))}
          />
          <MiniBars
            title="Spend per customer"
            data={[{ year: model.bridgePriorYear, label: model.bridgePriorLabel, value: each(earlierCustomers, "prior") }, { year: model.bridgeLatestYear, label: model.bridgeLatestLabel, value: each(laterCustomers, "latest") }]}
            format={(value) => formatPounds(value)}
            onOpen={() => openFinding(basketFinding(model))}
          />
        </div>
        <p className="mt-3 text-[12px] text-taupe">The decline is customer count and frequency, not basket size.</p>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Who is most overdue" aside="Click a point to find them in the list">
          <div className="h-80 cursor-pointer" onClick={() => openFinding(lapsedListFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} />
                <XAxis dataKey="silentDays" name="Days silent" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis dataKey="valuePerYear" name="Value per year" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
                <ZAxis dataKey="orders" range={[40, 220]} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as LapsedRow
                    return <ChartTip label={row.name} rows={[{ name: "Days silent", value: String(row.silentDays) }, { name: "Value per year", value: formatPounds(row.valuePerYear) }, { name: "Orders", value: String(row.orders) }]} />
                  }}
                />
                <Scatter
                  data={model.lapsed}
                  isAnimationActive={false}
                  onClick={(point, _index, event) => {
                    event?.stopPropagation?.()
                    const row = point as LapsedRow
                    setSearch(row.name)
                    openFinding(lapsedRowFinding(model, row))
                  }}
                >
                  {model.lapsed.map((row) => (
                    <Cell key={row.accountRef} fill={row.overdue >= 10 ? RED : NAVY} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-taupe">
            Largest quiet accounts: {model.lapsed.slice(0, 10).map((row) => row.name).join(" · ") || "None in this view."}
            {labelled.size ? "" : ""}
          </p>
        </Panel>
        <Panel title="New-customer intake is falling" aside="From 2024 Q3">
          <div className="h-80 cursor-pointer" onClick={() => openFinding(newCustomersFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={model.newCustomers} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} />
                <Tooltip content={({ active, payload }) => (!active || !payload?.length ? null : <ChartTip label={String(payload[0].payload.label)} rows={[{ name: "New customers", value: String(payload[0].payload.count) }]} />)} />
                <Bar dataKey="count" name="New customers" fill={NAVY} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">Earlier quarters are hidden: history starts in January 2024, so every existing customer looks new.</p>
        </Panel>
      </div>

      <Panel title="Win-back list">
        <DataTable
          rows={model.lapsed}
          filename="creeds-win-back.csv"
          initialSort="value"
          search={search}
          onSearch={setSearch}
          searchText={(row) => `${row.accountRef} ${row.name} ${row.usuallyBuys}`}
          onRow={(row) => openFinding(lapsedRowFinding(model, row))}
          columns={[
            { key: "account", header: "Account", sort: (row) => row.accountRef, render: (row) => row.accountRef },
            { key: "customer", header: "Customer", sort: (row) => row.name, render: (row) => row.name },
            { key: "last", header: "Last order", sort: (row) => row.lastDate, render: (row) => row.lastDate },
            { key: "gap", header: "Usual gap (days)", align: "right", sort: (row) => row.gapDays, render: (row) => row.gapDays },
            { key: "silent", header: "Days silent", align: "right", sort: (row) => row.silentDays, render: (row) => row.silentDays },
            { key: "overdue", header: "Overdue ×", align: "right", sort: (row) => row.overdue, render: (row) => <span className={row.overdue >= 10 ? "border border-[#B4453A] px-1.5 py-0.5 text-down" : ""}>{row.overdue.toFixed(1)}</span> },
            { key: "orders", header: "Orders", align: "right", sort: (row) => row.orders, render: (row) => row.orders },
            { key: "value", header: "Value per year", align: "right", sort: (row) => row.valuePerYear, csv: (row) => Math.round(row.valuePerYear), render: (row) => formatPounds(row.valuePerYear) },
            { key: "buys", header: "Usually buys", sort: (row) => row.usuallyBuys, render: (row) => row.usuallyBuys },
          ]}
        />
      </Panel>
      <Note
        soWhat="These customers already know Creeds and have a buying rhythm. Calls and reorder reminders are the cheapest growth available."
        dataNote="Finance houses are excluded because the real buyer is hidden. A regular has lapsed when they ordered on at least four dates, have been silent for 90 days, and that silence is at least three times their usual gap. Value per year is sundries spend in the last 24 months, divided by two."
      />
    </div>
  )
}

function MiniBars({
  title,
  data,
  format,
  onOpen,
}: {
  title: string
  data: { year: number; label?: string; value: number }[]
  format: (value: number) => string
  onOpen?: () => void
}) {
  const first = data[0]?.value ?? 0
  const last = data.length - 1
  return (
    <div className={onOpen ? "cursor-pointer" : ""} onClick={onOpen}>
      <p className="mb-2 text-[13px] text-[#243044]">{title}</p>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis hide domain={[0, "auto"]} />
            <Tooltip content={({ active, payload }) => (!active || !payload?.length ? null : <ChartTip label={String(payload[0].payload.label ?? payload[0].payload.year)} rows={[{ name: title, value: format(Number(payload[0].value)) }]} />)} />
            <Bar dataKey="value" isAnimationActive={false} label={{ position: "top", fontSize: 11, fill: "#243044", formatter: (value) => format(Number(value)) }}>
              {data.map((point, index) => {
                const dropped = point.year < 2026 && index === last && first > 0 && (point.value - first) / first <= -0.05
                return <Cell key={point.year} fill={dropped ? RED : GOLD} />
              })}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
