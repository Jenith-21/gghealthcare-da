import { Mail, MousePointerClick, Percent, ShoppingCart, Store, Users, UserPlus, Repeat, Package, AlertTriangle, Globe } from "lucide-react";
import { KpiGrid, Panel } from "./ui";

export const ConversionSample = () => (
  <div className="space-y-4">
    <KpiGrid
      items={[
        { label: "Online conversion", value: "2.8%", note: "+0.3 pts vs last quarter", direction: "up", icon: Percent },
        { label: "Cart abandonment", value: "76.7%", note: "−1.8 pts vs last quarter", direction: "up", icon: ShoppingCart },
        { label: "Checkout completion", value: "50.3%", note: "+2.1 pts vs last quarter", direction: "up", icon: MousePointerClick },
        { label: "Offline conversion", value: "18.0%", note: "−0.6 pts vs last quarter", direction: "down", icon: Store },
      ]}
    />
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Panel title="Online funnel" aside="WooCommerce">
        <Funnel
          rows={[
            ["Sessions", "510,000", "100%"],
            ["Product views", "286,000", "56.1%"],
            ["Add to cart", "61,200", "12.0%"],
            ["Checkout started", "28,400", "5.6%"],
            ["Orders", "14,280", "2.8%"],
          ]}
        />
      </Panel>
      <Panel title="Offline funnel" aside="Shops">
        <Funnel
          rows={[
            ["Store visits", "57,400", "100%"],
            ["Browsed the range", "31,200", "54.4%"],
            ["Basket started", "16,800", "29.3%"],
            ["Sales", "10,330", "18.0%"],
          ]}
        />
      </Panel>
    </div>
  </div>
);

export const CustomerSample = () => (
  <div className="space-y-4">
    <KpiGrid
      items={[
        { label: "Customers", value: "16,190", note: "+5.4% vs last quarter", direction: "up", icon: Users },
        { label: "New customers", value: "9,550", note: "+2.1% vs last quarter", direction: "up", icon: UserPlus },
        { label: "Returning", value: "6,640", note: "+9.8% vs last quarter", direction: "up", icon: Repeat },
        { label: "Buy in both channels", value: "18%", note: "+1.4 pts vs last quarter", direction: "up", icon: Store },
      ]}
    />
    <Panel title="Where customers buy" aside="16,190 customers">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-taupe">
            <th className="py-2 font-normal">Segment</th>
            <th className="py-2 text-right font-normal">Customers</th>
            <th className="py-2 text-right font-normal">Share</th>
            <th className="py-2 text-right font-normal">Average order</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Online only", "8,420", "52%", "£64.20"],
            ["Offline only", "4,860", "30%", "£71.40"],
            ["Both online and offline", "2,910", "18%", "£118.00"],
          ].map((row) => (
            <tr key={row[0]} className="border-b border-[#EFE8DC] last:border-b-0">
              {row.map((cell, index) => (
                <td key={cell} className={`py-3 text-ink ${index === 0 ? "text-left" : "text-right"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  </div>
);

export const MarketingSample = () => (
  <div className="space-y-4">
    <KpiGrid
      items={[
        { label: "Online revenue from ads", value: "£268k", note: "+11.4% vs last quarter", direction: "up", icon: MousePointerClick },
        { label: "Paid ROAS", value: "4.2×", note: "+0.4 vs last quarter", direction: "up", icon: Percent },
        { label: "Email revenue", value: "£186k", note: "+18.6% vs last quarter", direction: "up", icon: Mail },
        { label: "Email orders", value: "2,910", note: "+9.2% vs last quarter", direction: "up", icon: ShoppingCart },
      ]}
    />
    <Panel title="How online orders arrive" aside="14,280 orders · £986k">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-taupe">
            <th className="py-2 font-normal">Source</th>
            <th className="py-2 text-right font-normal">Orders</th>
            <th className="py-2 text-right font-normal">Revenue</th>
            <th className="py-2 text-right font-normal">Share of online</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Organic search", "6,140", "£412k", "42%"],
            ["Paid search and social", "3,420", "£268k", "27%"],
            ["Email", "2,910", "£186k", "19%"],
            ["Direct and referral", "1,810", "£120k", "12%"],
          ].map((row) => (
            <tr key={row[0]} className="border-b border-[#EFE8DC] last:border-b-0">
              {row.map((cell, index) => (
                <td key={cell} className={`py-3 text-ink ${index === 0 ? "text-left" : "text-right"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  </div>
);

export const ProductSample = () => (
  <div className="space-y-4">
    <KpiGrid
      items={[
        { label: "Products sold", value: "41,280", note: "+7.4% vs last quarter", direction: "up", icon: Package },
        { label: "Online units", value: "23,640", note: "+12.8% vs last quarter", direction: "up", icon: Globe },
        { label: "Offline units", value: "17,640", note: "+1.1% vs last quarter", direction: "up", icon: Store },
        { label: "Low stock lines", value: "14", note: "+6 vs last month", direction: "down", icon: AlertTriangle },
      ]}
    />
    <Panel title="Top products" aside="Online and offline revenue">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-taupe">
            <th className="py-2 font-normal">Product</th>
            <th className="py-2 text-right font-normal">Online</th>
            <th className="py-2 text-right font-normal">Offline</th>
            <th className="py-2 text-right font-normal">Total</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["House candle", "£142k", "£96k", "£238k"],
            ["Ceramic mug", "£118k", "£88k", "£206k"],
            ["Gift set", "£104k", "£121k", "£225k"],
            ["Cotton tote", "£76k", "£42k", "£118k"],
            ["Soap trio", "£64k", "£71k", "£135k"],
          ].map((row) => (
            <tr key={row[0]} className="border-b border-[#EFE8DC] last:border-b-0">
              {row.map((cell, index) => (
                <td key={cell} className={`py-3 text-ink ${index === 0 ? "text-left" : "text-right"}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  </div>
);

export const InsightsSample = () => (
  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
    {[
      ["Online is carrying the growth", "Website revenue is up 14.2%, against 2.4% in the shops. October was the strongest online month of the period."],
      ["Shop baskets are worth more", "Offline average order is £82.60, against £69.10 online. Customers who buy in both channels spend £118."],
      ["Most carts still do not finish", "76.7% of online carts are abandoned. Checkout completion is 50.3%, so the drop is happening before payment."],
      ["Email is the most efficient online source", "Email brought £186k from 2,910 orders. Paid search returned 4.2×, on £64k of spend."],
      ["Gift sets sell better in store", "Gift sets made £121k offline and £104k online. The other top lines sell more on the website."],
      ["Fourteen lines are low on stock", "Those lines are in both channels. A stock-out would hit the website first, because online units are growing faster."],
    ].map(([title, body]) => (
      <Panel key={title} title={title}>
        <p className="text-[13px] leading-6 text-ink">{body}</p>
      </Panel>
    ))}
  </div>
);

const Funnel = ({ rows }: { rows: string[][] }) => (
  <table className="w-full text-[13px]">
    <thead>
      <tr className="border-b border-line text-left text-[12px] text-taupe">
        <th className="py-2 font-normal">Step</th>
        <th className="py-2 text-right font-normal">Volume</th>
        <th className="py-2 text-right font-normal">Of the start</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row) => (
        <tr key={row[0]} className="border-b border-[#EFE8DC] last:border-b-0">
          {row.map((cell, index) => (
            <td key={cell} className={`py-3 text-ink ${index === 0 ? "text-left" : "text-right"}`}>{cell}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
