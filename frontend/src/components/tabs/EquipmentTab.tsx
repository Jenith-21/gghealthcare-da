import { useState } from "react"
import { Bar, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import { chartYearLabel, formatChartLabel, formatCompact, formatPounds, formatRate, formatShare } from "../../lib/money"
import { attachFinding, buyerRowFinding, creditFinding, equipmentMixFinding, financeFinding, supplierFinding } from "../finding"
import { ChartTip, DataTable, GOLD, GOLD_DEEP, GRID, KpiCard, NAVY, NAVY_DEEP, Note, Panel, axisTick } from "../widgets"

export function EquipmentTab() {
  const { model, openFinding } = useSales()
  const [target, setTarget] = useState(75)
  const rate = model.attach.rate ?? 0
  const extra = Math.max(0, target / 100 - rate) * model.attach.perYear * model.attach.averageSpend
  const unattached = model.buyers.filter((buyer) => buyer.firstUtc <= Date.UTC(2025, 8, 30) && !buyer.attached)
  const finance = model.financeFull
  const credit = model.chartYears.map((year) => ({ year: year.year, label: model.throughMonth >= 12 ? `${model.monthsLabel} ${year.year}` : chartYearLabel(year.year), rate: year.creditRate * 100 }))
  const mix = model.chartYears.map((year) => {
    const row: Record<string, string | number> = { year: year.year, label: model.throughMonth >= 12 ? `${model.monthsLabel} ${year.year}` : chartYearLabel(year.year) }
    for (const category of model.equipmentCategories) {
      row[category] = model.equipmentMix.find((item) => item.year === year.year && item.category === category)?.value ?? 0
    }
    return row
  })
  const palette = [NAVY, GOLD, "#6F6548", GOLD_DEEP, NAVY_DEEP, "#3D4F66", "#A89870"]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label="Attach rate"
          value={formatRate(model.attach.rate)}
          lines={[{ text: `${model.attach.hits} of ${model.attach.buyers}`, direction: "flat" }]}
          caption="First machine on or before 30 Sep 2025"
          onClick={() => openFinding(attachFinding(model))}
        />
        <KpiCard
          label="Sundries spend after a machine"
          value={formatPounds(model.attach.averageSpend)}
          lines={[]}
          caption="Average over the next 12 months, attached buyers"
          onClick={() => openFinding(attachFinding(model))}
        />
        <KpiCard
          label={model.overall ? `Finance-house sales, ${model.span}` : `Finance-house sales, ${model.monthsLabel} ${model.focus}`}
          value={formatCompact(model.overall ? model.period.finance : model.focusYear.finance)}
          lines={[{ text: `2024 full year ${formatCompact(model.financeFull.find((item) => item.year === 2024)?.full ?? 0)}`, direction: "flat" }]}
          caption="The end bakery is not on the invoice"
          onClick={() => openFinding(financeFinding(model))}
        />
        <KpiCard
          label={model.overall ? `Credit notes, ${model.span}` : "Credit notes, % of sales"}
          value={formatRate(model.overall ? model.period.creditRate : model.focusYear.creditRate)}
          lines={model.chartYears.filter((year) => year.year !== model.focus).map((year) => ({ text: `${chartYearLabel(year.year)} ${formatRate(year.creditRate)}`, direction: "flat" as const }))}
          caption="Credits divided by positive sales"
          onClick={() => openFinding(creditFinding(model))}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Half of machine buyers never reorder sundries">
          <div className="cursor-pointer space-y-3" onClick={() => openFinding(attachFinding(model))}>
            <Funnel label="Equipment buyers" value={model.attach.buyers} max={model.attach.buyers} color={NAVY} />
            <Funnel label="Bought sundries within a year" value={model.attach.hits} max={model.attach.buyers} color={GOLD} />
          </div>
          <label className="mt-5 block text-[13px] text-[#243044]">
            Target attach rate {target}%
            <input type="range" min={50} max={95} step={5} value={target} onChange={(event) => setTarget(Number(event.target.value))} className="mt-2 w-full accent-[#968963]" />
          </label>
          <p className="mt-3 text-[14px] text-ink">Extra sundries sales: {formatPounds(extra)} a year</p>
          <p className="mt-1 text-[12px] text-taupe">
            {model.attach.perYear.toFixed(0)} buyers a year = {model.attach.buyers} buyers over 21 months, at {formatPounds(model.attach.averageSpend)} each.
          </p>
        </Panel>
        <Panel title="Leased equipment deals are drying up" aside="Finance houses">
          <div className="h-64 cursor-pointer" onClick={() => openFinding(financeFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={finance} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="year" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
                <Tooltip content={({ active, payload }) => (!active || !payload?.length ? null : <ChartTip label={String(payload[0].payload.year)} rows={model.throughMonth >= 12 ? [{ name: "Jan–Dec", value: formatPounds(payload[0].payload.full), color: GOLD }] : [{ name: "Full year", value: formatPounds(payload[0].payload.full), color: GOLD }, { name: "Jan–Sep", value: formatPounds(payload[0].payload.ytd), color: NAVY }]} />)} />
                <Legend />
                <Bar dataKey="full" name={model.throughMonth >= 12 ? "Jan–Dec" : "Full year"} fill={GOLD} isAnimationActive={false} />
                {model.throughMonth < 12 && <Bar dataKey="ytd" name="Jan–Sep" fill={NAVY} isAnimationActive={false} />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">The bakery that receives a leased machine is not recorded.</p>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Ovens and mixers drive equipment sales (approx.)" aside={model.throughMonth >= 12 ? `${model.monthsLabel} ${model.base} · ${model.monthsLabel} ${model.focus}` : "Full year · 2026 to September"}>
          <div className="h-72 cursor-pointer" onClick={() => openFinding(equipmentMixFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={mix} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatChartLabel(Number(value))} width={52} />
                <Tooltip content={({ active, payload, label }) => (!active || !payload?.length ? null : <ChartTip label={String(label)} rows={payload.map((item) => ({ name: String(item.name), value: formatCompact(Number(item.value)), color: item.color }))} />)} />
                <Legend />
                {model.equipmentCategories.map((category, index) => (
                  <Bar key={category} dataKey={category} stackId="mix" fill={palette[index % palette.length]} isAnimationActive={false} />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Supplier share of equipment sales (approx.)" aside="Jan 2024 – Sep 2026">
          <div className="h-72 cursor-pointer" onClick={() => openFinding(supplierFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={model.suppliers} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value * 100)}%`} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#243044" }} axisLine={false} tickLine={false} />
                <Tooltip content={({ active, payload }) => (!active || !payload?.length ? null : <ChartTip label={String(payload[0].payload.name)} rows={[{ name: "Share", value: formatShare(payload[0].payload.share) }, { name: "Sales", value: formatPounds(payload[0].payload.value) }]} />)} />
                <Bar dataKey="share" fill={GOLD} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Credit notes run at about 5% of sales" aside={model.throughMonth >= 12 ? `${model.monthsLabel} ${model.base} · ${model.monthsLabel} ${model.focus}` : "Full year · 2026 to September"}>
          <div className="h-56 cursor-pointer" onClick={() => openFinding(creditFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={credit} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} width={40} />
                <Tooltip content={({ active, payload }) => (!active || !payload?.length ? null : <ChartTip label={String(payload[0].payload.year)} rows={[{ name: "Credit notes", value: `${Number(payload[0].value).toFixed(1)}%` }]} />)} />
                <Bar dataKey="rate" name="Credit notes" fill={NAVY} isAnimationActive={false} label={{ position: "top", fontSize: 11, fill: "#243044", formatter: (value) => `${Number(value).toFixed(1)}%` }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-taupe">Mostly cancelled or re-billed machines, not faulty sundries.</p>
        </Panel>
        <Panel title="Machine buyers who haven't ordered sundries">
          <p className="mb-3 text-[13px] text-taupe">A ready-made call list for the cross-sell. {unattached.length.toLocaleString("en-GB")} buyers in the attach window have not come back for sundries.</p>
          <DataTable
            rows={unattached}
            filename="creeds-unattached-buyers.csv"
            initialSort="net"
            searchText={(row) => `${row.name} ${row.machine} ${row.companion}`}
            onRow={(row) => openFinding(buyerRowFinding(model, row))}
            columns={[
              { key: "customer", header: "Customer", sort: (row) => row.name, render: (row) => row.name },
              { key: "date", header: "First machine date", sort: (row) => row.firstDate, render: (row) => row.firstDate },
              { key: "machine", header: "Machine bought", sort: (row) => row.machine, render: (row) => row.machine },
              { key: "net", header: "Machine £", align: "right", sort: (row) => row.machineNet, csv: (row) => Math.round(row.machineNet), render: (row) => formatPounds(row.machineNet) },
              { key: "days", header: "Days since", align: "right", sort: (row) => row.daysSince, render: (row) => row.daysSince },
              {
                key: "companion",
                header: "Bought with this machine",
                sort: (row) => row.companionUnits,
                csv: (row) => (row.companion ? `${row.companion} (${Math.round(row.companionUnits)})` : ""),
                render: (row) => (row.companion ? `${row.companion} · ${Math.round(row.companionUnits).toLocaleString("en-GB")} units` : "—"),
              },
            ]}
          />
        </Panel>
      </div>
      <Note
        soWhat="Add a sundries starter pack and a reorder plan to every machine quote, and capture the end user on every leased deal."
        dataNote="A machine is a stock product with a unit price of £1,000 or more. Attach rate is the share of those buyers, excluding finance-house invoices, whose first machine was on or before 30 September 2025 and who bought any sundry in the following 365 days. Bought with this machine is the sundry other buyers of the same product ordered in that year, ranked by units. If that exact machine has no companion history, the list uses the same type of machine (mixer, oven, and so on). Leased equipment is an invoice addressed to a finance or leasing company. Equipment types and suppliers come from keywords in the description."
      />
    </div>
  )
}

function Funnel({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const width = max ? Math.max(8, (value / max) * 100) : 0
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[13px]">
        <span className="text-[#243044]">{label}</span>
        <span className="tabular-nums text-ink">{value.toLocaleString("en-GB")}</span>
      </div>
      <div className="h-8 bg-[#F4F2EC]">
        <div className="h-8" style={{ width: `${width}%`, background: color }} />
      </div>
    </div>
  )
}
