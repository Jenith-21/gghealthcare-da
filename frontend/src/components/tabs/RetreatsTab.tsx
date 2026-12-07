import { useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  applyRetreatFilters,
  bookingLeadTime,
  formatCount,
  formatMoney,
  formatMoneyCompact,
  formatPct,
  leadTimeCaption,
  otherProductCategories,
  productOrderRows,
  retreatKpis,
  shopOrderCount,
  shopOrderRevenue,
  retreatLocationOptions,
  retreatPricePaid,
  retreatRevenueByLocation,
  retreatCustomersWithoutPostcode,
  retreatPostcodeAreas,
  retreatsPerCustomer,
  shopRevenueByMonth,
  shopYearCaption,
  topRetreatPostcodeAreas,
  type CategoryRow,
  type LocationRow,
  type ProductOrderRow,
  type NamedCount,
  type PricePaidRow,
  type ShopMonth,
} from "../../lib/whq-data"
import { breakdownBookingBucket, breakdownCategory, breakdownForKpi, breakdownLeadBucket, breakdownLocation, breakdownPostcode, breakdownPriceType, breakdownProduct, breakdownShopMonth } from "../../lib/whq-breakdown"
import { useScope } from "../../lib/whq-scope"
import { chartRow, useOpenBreakdown } from "../BreakdownDialog"
import { PostcodeHeatMap } from "../PostcodeHeatMap"
import { MultiSelect, ResetButton } from "../FilterBar"
import { WhqTip } from "../WhqTip"
import { GOLD, GRID, KpiCard, NAVY, Panel, axisTick, DataTable } from "../widgets"

const angledTick = { ...axisTick, fontSize: 10 }

export function RetreatsTab() {
  const scope = useScope()
  const [locations, setLocations] = useState<string[]>([])
  const [customerType, setCustomerType] = useState<"all" | "ever" | "never">("all")
  const data = applyRetreatFilters(scope.data, locations, customerType)
  const previous = scope.previous ? applyRetreatFilters(scope.previous, locations, customerType) : null
  const open = useOpenBreakdown()
  const months = shopRevenueByMonth(data)
  const locationRows = retreatRevenueByLocation(data)
  const perCustomer = retreatsPerCustomer(data)
  const lead = bookingLeadTime(data)
  const missingPostcode = retreatCustomersWithoutPostcode(data)
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <MultiSelect label="Location" options={retreatLocationOptions(scope.data)} selected={locations} onChange={setLocations} />
        <label className="flex items-center gap-1 text-[12px] text-[#243044]">
          <span>Customer</span>
          <select value={customerType} onChange={(event) => setCustomerType(event.target.value as "all" | "ever" | "never")} className="border border-line bg-paper px-2 py-1 text-[12px]">
            <option value="all">All</option>
            <option value="ever">Ever paid for membership</option>
            <option value="never">Never paid</option>
          </select>
        </label>
        <ResetButton onClick={() => { setLocations([]); setCustomerType("all") }} />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {retreatKpis(data, previous).map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} lines={kpi.lines} caption={kpi.caption} badge={kpi.badge} onClick={() => { const view = breakdownForKpi(data, kpi.label); if (view) open(view) }} />
        ))}
      </div>

      <Panel title="Shop revenue by month">
        <p className="mb-4 text-[14px] leading-relaxed text-[#243044]">{shopYearCaption(data)}</p>
        <div className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={angledTick} interval={0} angle={-50} textAnchor="end" height={72} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoneyCompact(Number(value))} width={48} />
              <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatMoney} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="retreat" name="Retreat" stackId="shop" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<ShopMonth>(item); if (row && row.retreat) open(breakdownShopMonth(data, row.month, "retreat")) }} />
              <Bar dataKey="other" name="Other" stackId="shop" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<ShopMonth>(item); if (row && row.other) open(breakdownShopMonth(data, row.month, "other")) }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Orders and revenue" aside="Every product">
        <p className="mb-4 text-[14px] leading-relaxed text-[#243044]">
          {formatCount(shopOrderCount(data))} valid shop orders, {formatMoney(shopOrderRevenue(data))} revenue. One row per product.
        </p>
        <DataTable
          rows={productOrderRows(data)}
          filename="orders-and-revenue.csv"
          searchText={(row) => `${row.product} ${row.category}`}
          initialSort="revenue"
          onRow={(row) => open(breakdownProduct(data, row.product))}
          columns={[
            { key: "product", header: "Product", sort: (row: ProductOrderRow) => row.product, render: (row) => row.product },
            { key: "category", header: "Category", sort: (row: ProductOrderRow) => row.category, render: (row) => row.category },
            { key: "orders", header: "Orders", align: "right", sort: (row: ProductOrderRow) => row.orders, render: (row) => formatCount(row.orders) },
            { key: "revenue", header: "Revenue", align: "right", sort: (row: ProductOrderRow) => row.revenue, render: (row) => formatMoney(row.revenue) },
          ]}
        />
      </Panel>

      <Panel title="Retreat revenue by location" aside="Blank locations stay unassigned">
        <DataTable
          rows={locationRows}
          filename="retreat-locations.csv"
          searchText={(row) => row.location}
          initialSort="revenue"
          onRow={(row) => open(breakdownLocation(data, row.location))}
          columns={[
            { key: "location", header: "Location", sort: (row: LocationRow) => row.location, render: (row) => row.location },
            { key: "revenue", header: "Revenue", align: "right", sort: (row: LocationRow) => row.revenue, render: (row) => formatMoney(row.revenue) },
            { key: "places", header: "Places", align: "right", sort: (row: LocationRow) => row.places, render: (row) => formatCount(row.places) },
            { key: "customers", header: "Customers", align: "right", sort: (row: LocationRow) => row.customers, render: (row) => formatCount(row.customers) },
          ]}
        />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Retreats per customer">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perCustomer} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                <Bar dataKey="count" name="Customers" fill={GOLD} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ label: string }>(item); if (row && row.label) open(breakdownBookingBucket(data, row.label, "lifetime")) }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Booking lead time">
          <p className="mb-4 text-[14px] leading-relaxed text-[#243044]">{leadTimeCaption(data)}</p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lead.buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={angledTick} interval={0} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={(props) => <WhqTip active={props.active} label={props.label} payload={props.payload as { name?: string; value?: number; color?: string }[]} format={formatCount} />} />
                <Bar dataKey="count" name="Bookings" fill={NAVY} isAnimationActive={false} cursor="pointer" onClick={(item) => { const row = chartRow<{ label: string }>(item); if (row) open(breakdownLeadBucket(data, row.label)) }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel title="Price paid" aside="Valid retreat orders">
        <DataTable
          rows={retreatPricePaid(data).map((row, index) => ({ ...row, sequence: index }))}
          filename="retreat-price-paid.csv"
          searchText={(row) => row.price}
          initialSort="sequence"
          initialAscending
          onRow={(row) => open(breakdownPriceType(data, row.price))}
          columns={[
            { key: "sequence", header: "Price", sort: (row: PricePaidRow & { sequence: number }) => row.sequence, csv: (row) => row.price, render: (row) => row.price },
            { key: "places", header: "Places", align: "right", sort: (row: PricePaidRow) => row.places, render: (row) => formatCount(row.places) },
            { key: "share", header: "Share", align: "right", sort: (row: PricePaidRow) => row.share ?? -1, render: (row) => formatPct(row.share) },
            { key: "discount", header: "Discount", align: "right", sort: (row: PricePaidRow) => row.discount, render: (row) => formatMoney(row.discount) },
          ]}
        />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Where retreat customers live" aside="Every postcode area in this range">
          <p className="mb-4 text-[14px] leading-relaxed text-[#243044]">
            Each dot is the centre of a postcode area. The glow is how many retreat customers in this range live there, across every area on file. {formatCount(missingPostcode.count)} retreat customers in this range ({formatPct(missingPostcode.share)}) have no postcode recorded, so they are not on the map.
          </p>
          <PostcodeHeatMap areas={retreatPostcodeAreas(data)} onSelect={(area) => open(breakdownPostcode(data, area))} />
        </Panel>
        <Panel title="Postcode areas" aside="Retreat customers, top 10">
          <p className="mb-4 text-[14px] leading-relaxed text-[#243044]">{formatCount(missingPostcode.count)} retreat customers in this range ({formatPct(missingPostcode.share)}) have no postcode recorded.</p>
          <DataTable
            rows={topRetreatPostcodeAreas(data)}
            filename="retreat-postcodes.csv"
            searchText={(row) => row.label}
            initialSort="count"
            onRow={(row) => open(breakdownPostcode(data, row.label))}
            columns={[
              { key: "label", header: "Area", sort: (row: NamedCount) => row.label, render: (row) => row.label },
              { key: "count", header: "Customers", align: "right", sort: (row: NamedCount) => row.count, render: (row) => formatCount(row.count) },
              { key: "share", header: "Share", align: "right", sort: (row: NamedCount) => row.share ?? -1, render: (row) => formatPct(row.share) },
            ]}
          />
        </Panel>
        <Panel title="Other products" aside="Valid orders that are not retreats">
          <DataTable
            rows={otherProductCategories(data)}
            filename="other-products.csv"
            searchText={(row) => row.category}
            initialSort="revenue"
            onRow={(row) => open(breakdownCategory(data, row.category))}
            columns={[
              { key: "category", header: "Category", sort: (row: CategoryRow) => row.category, render: (row) => row.category },
              { key: "orders", header: "Orders", align: "right", sort: (row: CategoryRow) => row.orders, render: (row) => formatCount(row.orders) },
              { key: "revenue", header: "Revenue", align: "right", sort: (row: CategoryRow) => row.revenue, render: (row) => formatMoney(row.revenue) },
            ]}
          />
        </Panel>
      </div>
    </div>
  )
}
