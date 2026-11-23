import { Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import { chartYearLabel, formatChartLabel, formatCompact, formatPounds, formatRate, formatShare, pctChange } from "../../lib/money"
import { activeCustomersFinding, attachFinding, lapsedListFinding, netSalesFinding, ordersFinding, rollingFinding, runRateFinding, yearBarFinding } from "../finding"
import { Chapter, ChartTip, deltaFrom, GOLD, GREY, GRID, KpiCard, NAVY, Note, Panel, axisTick, signed } from "../widgets"

export function OverviewTab() {
  const { model, trust, openTab, openFinding } = useSales()
  const current = model.focusYear
  const previous = model.baseYear
  const base = model.year2024
  const runVsBase = pctChange(current.runRate, previous.runRate)
  const runVs2024 = pctChange(current.runRate, base.runRate)
  const customersVsBase = pctChange(current.customers, previous.customers)
  const customersVs2024 = pctChange(current.customers, base.customers)
  const consumablesVs2024 = pctChange(current.consumables, base.consumables)
  const bigShare = (year: number) => {
    const point = model.years.find((item) => item.year === year)
    return point && point.total ? point.big / point.total : null
  }
  const names = model.lapsed.slice(0, 3).map((row) => row.name).join(", ")
  const finance2024 = model.financeFull.find((item) => item.year === 2024)?.full ?? 0
  const financeNow = model.financeFull.find((item) => item.year === model.focus)?.ytd ?? 0
  const listFocus = model.priceIndex.find((item) => item.year === model.focus)?.list
  const realisedFocus = model.priceIndex.find((item) => item.year === model.focus)?.realised

  const ordersVsBase = pctChange(current.orders, previous.orders)
  const aovVsBase = pctChange(current.aov, previous.aov)
  const everydayOrdersVs = pctChange(current.everydayOrders, previous.everydayOrders)
  const everydayAovVs = pctChange(current.everydayAov, previous.everydayAov)
  const salesNow = model.overall ? model.period.total : current.total
  const ordersNow = model.overall ? model.period.orders : current.orders
  const aovNow = model.overall ? model.period.aov : current.aov
  const everydayOrdersNow = model.overall ? model.period.everydayOrders : current.everydayOrders
  const everydayAovNow = model.overall ? model.period.everydayAov : current.everydayAov

  const findings = [
    model.overall
      ? `${ordersNow.toLocaleString("en-GB")} orders across ${model.span}, averaging ${formatPounds(aovNow)}.`
      : `${model.monthsLabel} ${current.year} was ${ordersNow.toLocaleString("en-GB")} orders at ${formatPounds(aovNow)}: ${signed(ordersVsBase)} on orders and ${signed(aovVsBase)} on the average versus ${previous.year}. Sales moved with the number of invoices.`,
    `Big invoices were ${model.years.map((year) => `${formatShare(bigShare(year.year))} of ${model.monthsLabel} ${year.year} (${year.bigCount})`).join(" · ")}. The headline trend is mostly deal timing.`,
    `Excluding them, ${current.year} run-rate sales are ${signed(runVsBase)} on ${previous.year}${current.year !== 2024 && previous.year !== 2024 ? ` and ${signed(runVs2024)} on 2024` : ""}.`,
    `Sundries sales are ${signed(consumablesVs2024)} on 2024. Spend per customer is ${formatPounds(current.spendPerCustomer)} against ${formatPounds(base.spendPerCustomer)} in 2024, so the drop is lost customers, not smaller baskets.`,
    `${model.lapsed.length.toLocaleString("en-GB")} regular buyers have gone quiet (${formatCompact(model.lapsedValue)} a year)${names ? `, led by ${names}` : ""}.`,
    `On the top sundries, the ${model.monthsLabel} ${model.focus} list-price index is ${listFocus == null ? "—" : listFocus.toFixed(1)} and the realised-price index is ${realisedFocus == null ? "—" : realisedFocus.toFixed(1)} (${model.monthsLabel} ${model.base} = 100). ${model.listUnchangedShare == null ? "" : `${formatShare(model.listUnchangedShare)} of those list prices moved by 1% or less.`}`,
    `${formatRate(model.attach.rate)} of machine buyers order sundries in the next 12 months (${model.attach.hits} of ${model.attach.buyers}).`,
    `Sales through finance houses were ${formatCompact(finance2024)} in 2024 and ${formatCompact(financeNow)} in ${model.monthsLabel} ${model.focus}. The bakery using the kit is not recorded.`,
  ]

  const actions = [
    { priority: "High", title: `Call the ${model.lapsed.length.toLocaleString("en-GB")} lapsed regulars, largest first.`, impact: `${formatCompact(model.lapsedValue)}/yr`, tab: "customers" as const },
    { priority: "High", title: "Add a sundries starter pack and reorder reminder to every machine quote.", impact: `${formatCompact(model.attach.upsideAt75)}/yr at 75% attach`, tab: "equipment" as const },
    { priority: "High", title: "Forecast deals of £20k+ as a pipeline, and build the Q4 forecast from the bottom up.", impact: `Q4 2025 was ${formatCompact(model.q4Gap)} below Q4 2024`, tab: "quality" as const },
    { priority: "Medium", title: "Record the end bakery on every leased machine, and ask finance partners why volume fell.", impact: `${formatCompact(finance2024)} → ${formatCompact(financeNow)}`, tab: "equipment" as const },
    { priority: "Medium", title: "Annual list-price review, gentler on commodity lines where volume fell.", impact: "See Products & pricing", tab: "products" as const },
  ]

  const orderBars = model.years.map((year) => ({
    year: year.year,
    label: `${model.monthsLabel} ${year.year}`,
    orders: year.orders,
    aov: year.aov,
  }))

  const bars = model.chartYears.map((year) => ({
    year: year.year,
    label: model.throughMonth >= 12 ? `${model.monthsLabel} ${year.year}` : chartYearLabel(year.year),
    runRate: year.runRate,
    big: year.big,
    deals: year.bigCount,
    total: year.total,
    share: year.total ? year.big / year.total : 0,
  }))

  const scoreRows = model.years.map((year) => ({
    label: `${model.monthsLabel} ${year.year}`,
    sales: year.total,
    orders: year.orders,
    aov: year.aov,
    everydayOrders: year.everydayOrders,
    everydayAov: year.everydayAov,
    customers: year.customers,
  }))

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            label={model.overall ? `Net sales, ${model.span}` : `Net sales, ${model.monthsLabel} ${current.year}`}
            value={formatPounds(salesNow)}
            lines={
              model.overall
                ? [{ text: "Whole register, including Oct–Dec", direction: "flat" }]
                : [{ text: `${signed(pctChange(current.total, previous.total))} vs ${model.monthsLabel} ${previous.year}`, direction: deltaFrom(pctChange(current.total, previous.total)) }]
            }
            caption="Headline, includes big deals"
            onClick={() => openFinding(netSalesFinding(model))}
          />
          <KpiCard
            label={model.overall ? `Orders, ${model.span}` : `Orders, ${model.monthsLabel} ${current.year}`}
            value={ordersNow.toLocaleString("en-GB")}
            lines={
              model.overall
                ? [{ text: "Invoices above £0", direction: "flat" }]
                : [{ text: `${signed(ordersVsBase)} vs ${model.monthsLabel} ${previous.year}`, direction: deltaFrom(ordersVsBase) }]
            }
            caption="Invoices above £0"
            onClick={() => openFinding(ordersFinding(model))}
          />
          <KpiCard
            label="Average order value"
            value={formatPounds(aovNow)}
            lines={
              model.overall
                ? [{ text: "Net sales ÷ orders", direction: "flat" }]
                : [{ text: `${signed(aovVsBase)} vs ${model.monthsLabel} ${previous.year}`, direction: deltaFrom(aovVsBase) }]
            }
            caption="Net sales ÷ orders"
            onClick={() => openFinding(ordersFinding(model))}
          />
          <KpiCard
            tone={model.overall ? undefined : "red"}
            label={model.overall ? `Customers, ${model.span}` : "Customers, sundries"}
            value={(model.overall ? model.period.customers : current.customers).toLocaleString("en-GB")}
            lines={
              model.overall
                ? [{ text: "Accounts buying sundries", direction: "flat" }]
                : [
                    { text: `${signed(customersVsBase)} vs ${previous.year}`, direction: deltaFrom(customersVsBase) },
                    ...(current.year === 2024 || previous.year === 2024 ? [] : [{ text: `${signed(customersVs2024)} vs 2024`, direction: deltaFrom(customersVs2024) }]),
                  ]
            }
            caption="Fewer customers, not smaller baskets"
            onClick={() => openFinding(activeCustomersFinding(model))}
          />
        </div>
        <div className="overflow-x-auto border border-line bg-paper">
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.08em] text-taupe">
                <th className="px-4 py-3 font-medium">{model.throughMonth >= 12 ? "January–December" : "January–September"}</th>
                {scoreRows.map((row) => (
                  <th key={row.label} className="px-4 py-3 text-right font-medium">{row.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Net sales", (row: (typeof scoreRows)[number]) => formatPounds(row.sales)],
                  ["Orders", (row: (typeof scoreRows)[number]) => row.orders.toLocaleString("en-GB")],
                  ["Average order value", (row: (typeof scoreRows)[number]) => formatPounds(row.aov)],
                  ["Everyday orders", (row: (typeof scoreRows)[number]) => row.everydayOrders.toLocaleString("en-GB")],
                  ["Everyday average", (row: (typeof scoreRows)[number]) => formatPounds(row.everydayAov)],
                  ["Customers", (row: (typeof scoreRows)[number]) => row.customers.toLocaleString("en-GB")],
                ] as const
              ).map(([label, cell]) => (
                <tr key={label} className="border-t border-line">
                  <th className="px-4 py-2.5 text-left font-medium text-[#243044]">{label}</th>
                  {scoreRows.map((row) => (
                    <td key={row.label} className="px-4 py-2.5 text-right text-ink">{cell(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Panel title="Orders and average order value" aside={model.throughMonth >= 12 ? "January–December" : "January–September"}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={orderBars} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis yAxisId="orders" tick={axisTick} axisLine={false} tickLine={false} width={48} />
                <YAxis yAxisId="aov" orientation="right" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={58} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof orderBars)[number]
                    return (
                      <ChartTip
                        label={row.label}
                        rows={[
                          { name: "Orders", value: row.orders.toLocaleString("en-GB"), color: NAVY },
                          { name: "Average order", value: formatPounds(row.aov), color: GOLD },
                        ]}
                      />
                    )
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="orders"
                  dataKey="orders"
                  name="Orders"
                  fill={NAVY}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(data, _index, event) => {
                    event.stopPropagation()
                    openFinding(ordersFinding(model))
                  }}
                />
                <Line yAxisId="aov" dataKey="aov" name="Average order" stroke={GOLD} strokeWidth={2} dot={{ r: 3, fill: GOLD }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </section>

      <Chapter step="2" title="Everyday orders and the large invoices">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            label="Run-rate sales"
            value={formatPounds(model.overall ? model.period.runRate : current.runRate)}
            lines={
              model.overall
                ? [{ text: model.span, direction: "flat" }]
                : [
                    { text: `${signed(runVsBase)} vs ${previous.year}`, direction: deltaFrom(runVsBase) },
                    ...(current.year === 2024 || previous.year === 2024 ? [] : [{ text: `${signed(runVs2024)} vs 2024`, direction: deltaFrom(runVs2024) }]),
                  ]
            }
            caption="Invoices of £20k or more taken out"
            onClick={() => openFinding(runRateFinding(model))}
          />
          <KpiCard
            label={model.overall ? "Everyday orders" : `Everyday orders, ${model.monthsLabel} ${current.year}`}
            value={everydayOrdersNow.toLocaleString("en-GB")}
            lines={model.overall ? [{ text: "Invoices under £20k", direction: "flat" }] : [{ text: `${signed(everydayOrdersVs)} vs ${previous.year}`, direction: deltaFrom(everydayOrdersVs) }]}
            caption="Invoices under £20,000"
            onClick={() => openFinding(ordersFinding(model))}
          />
          <KpiCard
            label="Average everyday order"
            value={formatPounds(everydayAovNow)}
            lines={model.overall ? [{ text: "Those invoices only", direction: "flat" }] : [{ text: `${signed(everydayAovVs)} vs ${previous.year}`, direction: deltaFrom(everydayAovVs) }]}
            caption="Under £20,000, before credits"
            onClick={() => openFinding(ordersFinding(model))}
          />
          <KpiCard
            tone="red"
            label="Sundries, rolling 12 months"
            value={formatPounds(model.endRolling)}
            lines={[{ text: `${signed(pctChange(model.endRolling, model.peakRolling))} vs peak ${formatCompact(model.peakRolling)}`, direction: deltaFrom(pctChange(model.endRolling, model.peakRolling)) }]}
            caption="The repeat book, still sliding"
            onClick={() => openFinding(rollingFinding(model))}
          />
        </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Big deals swing the total; the run-rate is steadier" aside={model.throughMonth >= 12 ? `${model.monthsLabel} ${model.base} · ${model.monthsLabel} ${model.focus}` : "Full year · 2026 to September"}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={bars} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={58} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof bars)[number]
                    return (
                      <ChartTip
                        label={row.label}
                        rows={[
                          { name: "Run-rate", value: formatPounds(row.runRate), color: GOLD },
                          { name: "Big invoices", value: `${formatPounds(row.big)} (${row.deals})`, color: NAVY },
                          { name: "Big share", value: formatShare(row.share) },
                        ]}
                      />
                    )
                  }}
                />
                <Legend />
                <Bar
                  dataKey="runRate"
                  name="Run-rate"
                  stackId="sales"
                  fill={GOLD}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(data, _index, event) => {
                    event.stopPropagation()
                    openFinding(yearBarFinding(model, Number(data.payload.year)))
                  }}
                />
                <Bar
                  dataKey="big"
                  name="Big invoices"
                  stackId="sales"
                  fill={NAVY}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(data, _index, event) => {
                    event.stopPropagation()
                    openFinding(yearBarFinding(model, Number(data.payload.year)))
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">
            Click a year. Gold is everyday sales; dark blue is invoices of £20,000 or more. {model.throughMonth >= 12 ? "Both years are January–December." : "2024 and 2025 are the full year. 2026 stops at September."} Deal counts: {bars.map((bar) => `${bar.label} ${bar.deals}`).join(" · ")}.
          </p>
        </Panel>

        <Panel title="The repeat base has slid since early 2025" aside="Finance houses excluded">
          <div className="h-72 cursor-pointer" onClick={() => openFinding(rollingFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={model.rolling} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={3} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={58} domain={["auto", "auto"]} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof model.rolling)[number]
                    return (
                      <ChartTip
                        label={`12 months to ${row.label}`}
                        rows={[
                          { name: "Sundries", value: formatPounds(row.value), color: NAVY },
                          { name: "Vs peak", value: signed((row.vsPeak ?? 0) * 100) },
                        ]}
                      />
                    )
                  }}
                />
                <ReferenceLine y={model.peakRolling} stroke={GREY} strokeDasharray="4 4" />
                <Line dataKey="value" name="Rolling 12 months" stroke={NAVY} strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">
            Peak {formatCompact(model.peakRolling)} in the 12 months to {model.peakLabel}. Latest {formatCompact(model.endRolling)}.
          </p>
        </Panel>
      </div>
      </Chapter>

      <Chapter step="3" title="Win-back and cross-sell">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            label="Lapsed regulars"
            value={`${model.lapsed.length.toLocaleString("en-GB")} · ${formatCompact(model.lapsedValue)}/yr`}
            lines={[]}
            caption="Named win-back list →"
            onCaption={() => openTab("customers")}
            onClick={() => openFinding(lapsedListFinding(model))}
          />
          <KpiCard
            label="Machine buyers who reorder sundries"
            value={formatRate(model.attach.rate)}
            lines={[{ text: `${model.attach.hits} of ${model.attach.buyers}`, direction: "flat" }]}
            caption="Half the cross-sell is missed →"
            onCaption={() => openTab("equipment")}
            onClick={() => openFinding(attachFinding(model))}
          />
        </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="The story, in order" aside="From the sales lines">
          <ol className="space-y-3">
            {findings.map((finding, index) => (
              <li key={finding} className="flex gap-3 text-[14px] leading-snug text-ink">
                <span className="font-bold text-[#243044]">{index + 1}</span>
                <span>{finding}</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Actions, next 90 days">
          <ol className="space-y-4">
            {actions.map((action, index) => (
              <li key={action.title} className="text-[14px] leading-snug text-ink">
                <p>
                  <span className={`mr-2 inline-block border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] ${action.priority === "High" ? "border-[#B4453A] text-down" : "border-[#968963] text-[#968963]"}`}>
                    {action.priority}
                  </span>
                  <span className="font-bold text-[#243044]">{index + 1}. </span>
                  {action.title}{" "}
                  <button type="button" className="underline decoration-[#968963] underline-offset-2" onClick={() => openTab(action.tab)}>
                    Open
                  </button>
                </p>
                <p className="mt-1 text-[12px] text-taupe">Owner: TBC · {action.impact}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
      </Chapter>

      <p className="border border-line bg-paper px-5 py-3 text-[13px] leading-relaxed text-ink">
        <span className="font-medium text-[#243044]">How far to trust this. </span>
        {formatShare(trust.within5pShare)} of invoices tie to the register within 5p · {formatShare(trust.estimatedShare)} of sales estimated · no cost data, so no margin views · product types are approximate.
      </p>
      <Note
        soWhat="The year is a smaller order book at a steady average. Judge it on orders and the run-rate, not on the handful of machines that move the headline."
        dataNote={model.throughMonth >= 12 ? "Orders are invoices above £0. Average order value is net sales divided by that count. This view is January–December 2024 against January–December 2025. Run-rate excludes invoices of £20,000 or more. Rolling sundries, customers and lapsed regulars exclude finance houses." : "Orders are invoices above £0. Average order value is net sales divided by that count. The scoreboard is January–September in every year. The sales chart is the full year for 2024 and 2025, and stops in September 2026. Run-rate excludes invoices of £20,000 or more. Rolling sundries, customers and lapsed regulars exclude finance houses. Interfood is included (£11,918 in 2026)."}
      />
    </div>
  )
}
