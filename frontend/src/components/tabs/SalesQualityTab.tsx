import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import { inFocusPeriod, orderedAgain } from "../../data/sales"
import { chartYearLabel, formatChartLabel, formatCompact, formatPounds, formatShare, pctChange } from "../../lib/money"
import { bigDealsFinding, bigInvoiceRowFinding, concentrationFinding, customerChangeFinding, monthlyPeaksFinding, quarterFinding, runRateFinding } from "../finding"
import { ChartTip, DataTable, GOLD, GOLD_DEEP, GRID, KpiCard, NAVY, Note, Panel, RED, axisTick, deltaFrom, signed } from "../widgets"

function BuyerTick({
  x = 0,
  y = 0,
  payload,
  rows,
}: {
  x?: number
  y?: number
  payload?: { value?: string }
  rows: { name: string; pureFinance: boolean }[]
}) {
  const name = String(payload?.value ?? "")
  const pure = rows.some((row) => row.name === name && row.pureFinance)
  const badge = 54
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={pure ? -(badge + 6) : 0} y={0} dy={4} textAnchor="end" fill="#243044" fontSize={11}>
        <title>{name}</title>
        {name}
      </text>
      {pure && (
        <g>
          <title>Leasing company paying for a bakery's machine</title>
          <rect x={-badge} y={-8} width={badge} height={14} rx={2} fill="#F4F2EC" stroke="#8B7E57" />
          <text x={-badge / 2} y={3} textAnchor="middle" fill="#685F41" fontSize={9}>
            Finance
          </text>
        </g>
      )}
    </g>
  )
}

export function SalesQualityTab() {
  const { model, openFinding } = useSales()
  const current = model.focusYear
  const previous = model.baseYear
  const base = model.year2024
  const share = current.total ? current.big / current.total : null
  const share2025 = model.years.find((year) => year.year === 2025)
  const share2024 = model.years.find((year) => year.year === 2024)
  const follow = model.bigFollowUp
  const shareLine = `2024 ${formatShare(share2024 && share2024.total ? share2024.big / share2024.total : null)} · 2025 ${formatShare(share2025 && share2025.total ? share2025.big / share2025.total : null)}`
  const registerRows = model.bigInvoices.filter((row) => inFocusPeriod(row.date, model.focus, model.overall, model.throughMonth))
  const registerFinance = registerRows.length ? registerRows.filter((row) => row.finance).length / registerRows.length : null
  const registerNote = model.overall
    ? `${follow.count.toLocaleString("en-GB")} invoices of £20k or more (${formatShare(follow.financeShare)} finance-funded). Of direct buyers with a full year of follow-up, ${formatShare(follow.comeback)} ordered again. Most follow-ups are small (median ${follow.medianLater == null ? "—" : formatPounds(follow.medianLater)}), but ${formatShare(follow.repeatBigShare)} of returning buyers placed another £20k+ invoice within a year, so treat big buyers as accounts to manage, not one-offs.`
    : `${registerRows.length.toLocaleString("en-GB")} invoices of £20k or more in ${model.monthsLabel} ${model.focus} (${formatShare(registerFinance)} finance-funded). One row is one invoice. Invoices since counts later invoices from the same account, within a year of that date.`

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label={model.overall ? `Big invoices, ${model.span}` : `Big invoices, ${model.monthsLabel} ${current.year}`}
          value={model.overall ? `${model.period.bigCount.toLocaleString("en-GB")} · ${formatPounds(model.period.big)}` : `${current.bigCount.toLocaleString("en-GB")} · ${formatPounds(current.big)}`}
          lines={[]}
          caption="big invoices of £20k or more"
          onClick={() => openFinding(bigDealsFinding(model))}
        />
        <KpiCard
          label="Big-invoice share of sales"
          value={formatShare(model.overall ? (model.period.total ? model.period.big / model.period.total : null) : share)}
          lines={model.overall ? [{ text: model.span, direction: "flat" }] : [{ text: shareLine, direction: "flat" }]}
          caption="Deal timing, not the run-rate"
          onClick={() => openFinding(bigDealsFinding(model))}
        />
        <KpiCard
          label={model.overall ? "Run-rate, whole period" : "Run-rate change"}
          value={model.overall ? formatPounds(model.period.runRate) : `${signed(pctChange(current.runRate, previous.runRate))} vs ${previous.year}`}
          lines={model.overall || previous.year === base.year ? (model.overall ? [{ text: model.span, direction: "flat" as const }] : []) : [{ text: `${signed(pctChange(current.runRate, base.runRate))} vs 2024`, direction: deltaFrom(pctChange(current.runRate, base.runRate)) }]}
          caption="Everyday sales, big invoices out"
          onClick={() => openFinding(runRateFinding(model))}
        />
        <KpiCard
          label="Top 10 customers' share"
          value={formatShare(model.overall ? model.period.top10Share : current.top10Share)}
          lines={model.overall ? [{ text: model.span, direction: "flat" }] : [{ text: `2024 ${formatShare(base.top10Share)}`, direction: deltaFrom(pctChange(current.top10Share ?? 0, base.top10Share ?? 0)) }]}
          caption={(model.overall ? model.period.top1Name : current.top1Name) ? `Largest is ${model.overall ? model.period.top1Name : current.top1Name}` : model.monthsLabel}
          onClick={() => openFinding(concentrationFinding(model))}
        />
      </div>

      <Panel title="Monthly peaks are single big invoices" aside="Jan 2024 – Sep 2026">
        <div className="h-80 cursor-pointer" onClick={() => openFinding(monthlyPeaksFinding(model))}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={model.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="label"
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                interval={2}
                tickFormatter={(value) => {
                  const [month, year] = String(value).split(" ")
                  return year ? `${month} '${year.slice(2)}` : String(value)
                }}
              />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as (typeof model.monthly)[number]
                  return (
                    <ChartTip
                      label={row.label}
                      rows={[
                        { name: "Total", value: formatPounds(row.runRate + row.big) },
                        { name: "Under £20k", value: formatPounds(row.runRate), color: GOLD },
                        { name: "Big invoices", value: row.bigDetail || formatPounds(row.big), color: NAVY },
                        { name: "3-month average", value: row.average == null ? "—" : formatPounds(row.average), color: GOLD_DEEP },
                      ]}
                    />
                  )
                }}
              />
              <Legend />
              <Bar dataKey="runRate" name="Under £20k" stackId="m" fill={GOLD} isAnimationActive={false} />
              <Bar dataKey="big" name="£20k and over" stackId="m" fill={NAVY} isAnimationActive={false} />
              <Line dataKey="average" name="3-month average of under £20k" stroke={GOLD_DEEP} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[12px] text-taupe">Without the big invoices, the monthly line is far flatter.</p>
      </Panel>

      <Panel title="Big one-off buyers dominate both sides of the change" aside={`${model.monthsLabel} ${model.focus} vs ${model.monthsLabel} ${model.base}`}>
        <div className="h-[460px] cursor-pointer" onClick={() => openFinding(customerChangeFinding(model))}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={model.customerChange} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} />
              <YAxis type="category" dataKey="name" width={210} tick={<BuyerTick rows={model.customerChange} />} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as (typeof model.customerChange)[number]
                  return (
                    <ChartTip
                      label={row.name}
                      rows={
                        row.kind === "other"
                          ? [{ name: "Change", value: formatPounds(row.change) }]
                          : [
                              { name: String(model.base), value: formatPounds(row.before) },
                              { name: String(model.focus), value: formatPounds(row.after) },
                              { name: "Change", value: formatPounds(row.change) },
                            ]
                      }
                    />
                  )
                }}
              />
              <Bar dataKey="change" isAnimationActive={false}>
                {model.customerChange.map((row) => (
                  <Cell key={row.name} fill={row.kind === "gain" ? NAVY : row.kind === "fall" ? RED : GOLD} />
                ))}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Q4 can't be banked on" aside="Big invoices in dark blue">
          <div className="h-64 cursor-pointer" onClick={() => openFinding(quarterFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={model.quarters} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof model.quarters)[number]
                    return <ChartTip label={row.label} rows={[{ name: "Total", value: formatPounds(row.total) }, { name: "Big invoices", value: formatPounds(row.big), color: NAVY }]} />
                  }}
                />
                <Bar dataKey="runRate" stackId="q" isAnimationActive={false}>
                  {model.quarters.map((row) => (
                    <Cell key={row.label} fill={row.quarter === 4 ? GOLD : GOLD_DEEP} />
                  ))}
                </Bar>
                <Bar dataKey="big" stackId="q" fill={NAVY} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">
            Q4 2024 {formatCompact(model.quarters.find((row) => row.label === "2024 Q4")?.total ?? 0)} · Q4 2025 {formatCompact(model.quarters.find((row) => row.label === "2025 Q4")?.total ?? 0)}.
          </p>
        </Panel>
        <Panel title="Revenue is concentrating" aside={model.throughMonth >= 12 ? `${model.monthsLabel} ${model.base} · ${model.monthsLabel} ${model.focus}` : "Full year · 2026 to September"}>
          <div className="h-64 cursor-pointer" onClick={() => openFinding(concentrationFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={model.chartYears.map((year) => ({ ...year, label: model.throughMonth >= 12 ? `${model.monthsLabel} ${year.year}` : chartYearLabel(year.year) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} width={40} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof model.years)[number]
                    return (
                      <ChartTip
                        label={chartYearLabel(row.year)}
                        rows={[
                          { name: "Largest customer", value: formatShare(row.top1Share), color: NAVY },
                          { name: "Top 10", value: formatShare(row.top10Share), color: GOLD },
                        ]}
                      />
                    )
                  }}
                />
                <Legend />
                <Line dataKey={(row) => (row.top1Share ?? 0) * 100} name="Largest customer" stroke={NAVY} strokeWidth={1.5} dot={{ r: 3 }} isAnimationActive={false} />
                <Line dataKey={(row) => (row.top10Share ?? 0) * 100} name="Top 10" stroke={GOLD} strokeWidth={1.5} dot={{ r: 3 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel title="Big-invoice register: do these customers come back?" aside={model.overall ? model.span : `${model.monthsLabel} ${model.focus}`}>
        <p className="mb-3 text-[13px] text-taupe">{registerNote}</p>
        <DataTable
          rows={registerRows}
          filename="creeds-big-invoices.csv"
          initialSort="net"
          searchText={(row) => `${row.customer} ${row.mainItem} ${row.invoiceNumber}`}
          onRow={(row) => openFinding(bigInvoiceRowFinding(model, row))}
          rowMuted={(row) => row.net < 0}
          columns={[
            { key: "date", header: "Date", sort: (row) => row.date, render: (row) => row.date },
            { key: "customer", header: "Customer", sort: (row) => row.customer, render: (row) => row.customer },
            { key: "item", header: "Main item", sort: (row) => row.mainItem, render: (row) => row.mainItem },
            { key: "net", header: "Invoice £", align: "right", sort: (row) => row.net, csv: (row) => Math.round(row.net), render: (row) => formatPounds(row.net) },
            {
              key: "type",
              header: "Type",
              sort: (row) => (row.net < 0 ? "Cancellation" : row.finance ? "Finance-funded" : "Direct"),
              render: (row) => {
                const label = row.net < 0 ? "Cancellation" : row.finance ? "Finance-funded" : "Direct"
                const tone = row.net < 0 ? "border-line text-taupe" : row.finance ? "border-[#968963] text-[#968963]" : "border-line text-taupe"
                return <span className={`border px-1.5 py-0.5 text-[11px] ${tone}`}>{label}</span>
              },
            },
            { key: "next", header: "Invoices since", align: "right", sort: (row) => row.ordersNextYear ?? -1, render: (row) => (row.ordersNextYear == null ? "—" : row.ordersNextYear) },
            { key: "largest", header: "Largest later invoice £", align: "right", sort: (row) => row.largestLater ?? -1, csv: (row) => (row.largestLater == null ? "" : Math.round(row.largestLater)), render: (row) => (row.largestLater == null ? "—" : formatPounds(row.largestLater)) },
            {
              key: "back",
              header: "Ordered again?",
              sort: (row) => orderedAgain(row),
              render: (row) => {
                const state = orderedAgain(row)
                if (state === "na") return "—"
                const label = state === "yes" ? "Yes" : state === "no" ? "No" : "Too soon"
                const tone = state === "yes" ? "border-[#3E7C4A] text-up" : state === "no" ? "border-[#B4453A] text-down" : "border-line text-taupe"
                return <span className={`border px-1.5 py-0.5 text-[11px] ${tone}`}>{label}</span>
              },
            },
          ]}
        />
      </Panel>

      <Note
        soWhat="Forecast big deals from the pipeline and the run-rate from the trend. Judge performance on the run-rate."
        dataNote="A big invoice is one whose lines sum to £20,000 or more in absolute value. Credit notes reduce the month they fall in. Came-back counts later positive invoices from the same account within 365 days. Finance-funded = the invoice is addressed to a leasing or asset-finance company; the account still shows which bakery got the machine, except for 10 accounts that are finance companies only."
      />
    </div>
  )
}
