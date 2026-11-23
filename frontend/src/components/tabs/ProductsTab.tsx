import { Bar, CartesianGrid, Cell, ComposedChart, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts"
import { useSales } from "../../data/SalesContext"
import { formatPounds, formatRate, formatShare, formatSignedNumber } from "../../lib/money"
import { discountFinding, priceIndexFinding, priceVolumeFinding, productRowFinding } from "../finding"
import { ChartTip, DataTable, GOLD, GRID, KpiCard, NAVY, Note, Panel, RED, axisTick } from "../widgets"

export function ProductsTab() {
  const { model, openFinding } = useSales()
  const focusPoint = model.priceIndex.find((point) => point.year === model.focus)
  const middle = model.priceIndex.find((point) => point.year !== model.base && point.year !== model.focus)
  const discounts = model.discounts
  const scatter = model.products
    .filter((row) => row.listChange != null && row.unitsChange != null)
    .map((row) => ({
      ...row,
      x: (row.listChange ?? 0) * 100,
      y: (row.unitsChange ?? 0) * 100,
      risk: (row.listChange ?? 0) > 0.05 && (row.unitsChange ?? 0) < -0.2,
    }))
  const labelled = new Set(["A490", "C1110", "D0102BRE"])
  const top15 = [...model.products].sort((a, b) => b.revenue - a.revenue).slice(0, 15)
  const collapsed = [...top15].sort((a, b) => (a.unitsChange ?? 0) - (b.unitsChange ?? 0)).slice(0, 2)
  const unitBars = top15.map((row) => ({
    name: row.description.length > 32 ? `${row.description.slice(0, 30)}…` : row.description,
    full: row.description,
    earlier: row.units[model.base] ?? 0,
    later: row.units[model.focus] ?? 0,
    drop: (row.unitsChange ?? 0) <= -0.2,
  }))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label={`List-price index, ${model.monthsLabel} ${model.focus}`}
          value={focusPoint?.list == null ? "—" : focusPoint.list.toFixed(1)}
          lines={[{ text: model.listUnchangedShare == null ? `${model.monthsLabel} ${model.base} = 100` : `${formatShare(model.listUnchangedShare)} within 1% of ${model.base}`, direction: "flat" }]}
          caption={`${model.monthsLabel} ${model.base} = 100`}
          onClick={() => openFinding(priceIndexFinding(model))}
        />
        <KpiCard
          label={`Realised-price index, ${model.monthsLabel} ${model.focus}`}
          value={focusPoint?.realised == null ? "—" : focusPoint.realised.toFixed(1)}
          lines={[{ text: `List ${focusPoint?.list == null ? "—" : focusPoint.list.toFixed(1)}`, direction: "flat" }]}
          caption={`Net ÷ quantity, ${model.monthsLabel} ${model.base} = 100`}
          onClick={() => openFinding(priceIndexFinding(model))}
        />
        {middle ? (
          <KpiCard
            label={`List-price index, ${model.monthsLabel} ${middle.year}`}
            value={middle.list == null ? "—" : middle.list.toFixed(1)}
            lines={[{ text: `Realised ${middle.realised == null ? "—" : middle.realised.toFixed(1)}`, direction: "flat" }]}
            caption={`${model.monthsLabel} ${model.base} = 100`}
            onClick={() => openFinding(priceIndexFinding(model))}
          />
        ) : (
          <KpiCard
            label={`List prices within 1% of ${model.base}`}
            value={formatShare(model.listUnchangedShare)}
            lines={[]}
            caption={`${model.monthsLabel} ${model.focus} vs ${model.monthsLabel} ${model.base}`}
            onClick={() => openFinding(priceIndexFinding(model))}
          />
        )}
        <KpiCard
          label="Average discount off list"
          value={discounts.map((item) => (item.rate == null ? "—" : formatRate(item.rate))).join(" → ")}
          lines={[]}
          caption={model.throughMonth >= 12 ? "January–December each year" : "January–September each year"}
          onClick={() => openFinding(discountFinding(model))}
        />
      </div>

      <Panel title="Steep price rises cost volume on commodity lines" aside={`${model.monthsLabel} ${model.base} vs ${model.monthsLabel} ${model.focus}`}>
          <div className="h-80 cursor-pointer" onClick={() => openFinding(priceVolumeFinding(model))}>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} />
                <XAxis dataKey="x" name="List price change" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} />
                <YAxis dataKey="y" name="Units change" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} width={48} />
                <ZAxis dataKey="revenue" range={[40, 240]} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof scatter)[number]
                    return <ChartTip label={`${row.code} · ${row.description}`} rows={[{ name: "List price", value: formatSignedNumber(row.x) }, { name: "Units", value: formatSignedNumber(row.y) }]} />
                  }}
                />
                <Scatter data={scatter} isAnimationActive={false}>
                  {scatter.map((row) => (
                    <Cell key={row.code} fill={row.risk ? RED : GOLD} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-taupe">
            {scatter
              .filter((row) => labelled.has(row.code))
              .map((row) => `${row.description} (${formatSignedNumber(row.x)}, ${formatSignedNumber(row.y)})`)
              .join(" · ") || "Named products are outside this set."}{" "}
            G0303 Ferneto spares is excluded.
          </p>
      </Panel>

      <Panel title={`Top 15 sundries: units sold, ${model.monthsLabel} ${model.base} vs ${model.monthsLabel} ${model.focus}`} aside={`Gold ${model.base} · navy ${model.focus}`}>
        <div className="h-[520px] cursor-pointer" onClick={() => openFinding(priceVolumeFinding(model))}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={unitBars} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={210} tick={{ fontSize: 11, fill: "#243044" }} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as (typeof unitBars)[number]
                  return (
                    <ChartTip
                      label={row.full}
                      rows={[
                        { name: `${model.monthsLabel} ${model.base}`, value: Math.round(row.earlier).toLocaleString("en-GB"), color: GOLD },
                        { name: `${model.monthsLabel} ${model.focus}`, value: Math.round(row.later).toLocaleString("en-GB"), color: row.drop ? RED : NAVY },
                      ]}
                    />
                  )
                }}
              />
              <Legend />
              <Bar dataKey="earlier" name={`${model.monthsLabel} ${model.base}`} fill={GOLD} isAnimationActive={false} />
              <Bar dataKey="later" name={`${model.monthsLabel} ${model.focus}`} fill={NAVY} isAnimationActive={false}>
                {unitBars.map((row) => (
                  <Cell key={row.full} fill={row.drop ? RED : NAVY} />
                ))}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[12px] text-taupe">Both bars are {model.throughMonth >= 12 ? "January–December" : "January–September"}. Navy turns red when units are at least 20% below the earlier year.</p>
        <p className="mt-3 text-[13px] text-ink">
          {collapsed.length
            ? `${collapsed.map((row) => `${row.description} ${Math.round(row.units[model.base] ?? 0).toLocaleString("en-GB")} → ${Math.round(row.units[model.focus] ?? 0).toLocaleString("en-GB")}`).join(" · ")}.`
            : "No product movement in this view."}
        </p>
      </Panel>

      <Panel title="Product price and volume" aside="Every stock product in this period">
        <DataTable
          rows={model.catalogue}
          filename="creeds-product-prices.csv"
          initialSort="revenue"
          searchText={(row) => `${row.code} ${row.description} ${row.kind}`}
          onRow={(row) => openFinding(productRowFinding(model, row))}
          columns={[
            { key: "code", header: "Code", sort: (row) => row.code, render: (row) => row.code },
            { key: "description", header: "Description", sort: (row) => row.description, render: (row) => row.description },
            { key: "kind", header: "Type", sort: (row) => row.kind, render: (row) => row.kind },
            ...model.priceIndex.map((point) => ({
              key: `list${point.year}`,
              header: `List ${point.year}`,
              align: "right" as const,
              sort: (row: (typeof model.products)[number]) => row.list[point.year] ?? 0,
              render: (row: (typeof model.products)[number]) => money(row.list[point.year]),
            })),
            { key: "listChange", header: "List change", align: "right", sort: (row) => row.listChange ?? 0, render: (row) => <Change value={row.listChange} /> },
            { key: "realised", header: "Realised change", align: "right", sort: (row) => row.realisedChange ?? 0, render: (row) => <Change value={row.realisedChange} /> },
            ...model.priceIndex.map((point) => ({
              key: `units${point.year}`,
              header: `Units ${point.year}`,
              align: "right" as const,
              sort: (row: (typeof model.products)[number]) => row.units[point.year] ?? 0,
              render: (row: (typeof model.products)[number]) => Math.round(row.units[point.year] ?? 0).toLocaleString("en-GB"),
            })),
            { key: "units", header: "Units change", align: "right", sort: (row) => row.unitsChange ?? 0, render: (row) => <span className={(row.unitsChange ?? 0) < -0.2 ? "text-down" : ""}><Change value={row.unitsChange} /></span> },
            { key: "revenue", header: "Revenue", align: "right", sort: (row) => row.revenue, csv: (row) => Math.round(row.revenue), render: (row) => formatPounds(row.revenue) },
          ]}
        />
      </Panel>
      <Note
        soWhat="Formalise an annual list-price review, and go gently on commodity lines. Ask the customers who used to buy the collapsed lines whether the product or the account has gone."
        dataNote={`The table is every stock product with a sale in this period, machines and sundries. A blank year means it was not sold then. List price is the median unit price. Realised price is net amount divided by quantity, because the unit price column is the list price. The price index above stays on the largest sundries sold in both years, with ${model.base} as 100. G0303 is left out of that index. Every figure is ${model.throughMonth >= 12 ? "January–December" : "January–September"}.`}
      />
    </div>
  )
}

function money(value: number | null): string {
  if (value == null) return "—"
  return `£${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function Change({ value }: { value: number | null }) {
  if (value == null) return <>—</>
  return <>{formatSignedNumber(value * 100)}</>
}

