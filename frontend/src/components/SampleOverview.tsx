import { Globe, PoundSterling, Receipt, Repeat, ShoppingBag, Store } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiGrid, Panel, tipStyle } from "./sample/ui";

const kpis = [
  { label: "Revenue", value: "£1.84m", note: "+8.6% vs last quarter", direction: "up" as const, icon: PoundSterling },
  { label: "Online revenue", value: "£986k", note: "+14.2% vs last quarter", direction: "up" as const, icon: Globe },
  { label: "Offline revenue", value: "£854k", note: "+2.4% vs last quarter", direction: "up" as const, icon: Store },
  { label: "Orders", value: "24,610", note: "+6.1% vs last quarter", direction: "up" as const, icon: ShoppingBag },
  { label: "Online AOV", value: "£69.10", note: "−£2.40 vs last quarter", direction: "down" as const, icon: Receipt },
  { label: "Offline AOV", value: "£82.60", note: "+£3.10 vs last quarter", direction: "up" as const, icon: Receipt },
  { label: "Repeat customers", value: "41%", note: "+3.2 pts vs last quarter", direction: "up" as const, icon: Repeat },
  { label: "Online conversion", value: "2.8%", note: "+0.3 pts vs last quarter", direction: "up" as const, icon: Globe },
];

const trend = [
  { month: "Mar", online: 92, offline: 76 },
  { month: "Apr", online: 98, offline: 88 },
  { month: "May", online: 96, offline: 82 },
  { month: "Jun", online: 108, offline: 96 },
  { month: "Jul", online: 124, offline: 110 },
  { month: "Aug", online: 138, offline: 118 },
  { month: "Sep", online: 152, offline: 136 },
  { month: "Oct", online: 178, offline: 148 },
];

const channels = [
  { name: "Online", detail: "WooCommerce website", orders: "14,280", share: "54%", revenue: "£986k" },
  { name: "Offline", detail: "Shops and POS", orders: "10,330", share: "46%", revenue: "£854k" },
];

export const SampleOverview = () => (
  <div className="space-y-4">
    <KpiGrid items={kpis} />
    <Panel title="Monthly revenue" aside="March to October">
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#E7E0D4" vertical={false} />
            <XAxis dataKey="month" tick={{ fill: "#9A8B73", fontSize: 11 }} axisLine={false} tickLine={false} dy={6} />
            <YAxis tick={{ fill: "#9A8B73", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => `£${value}k`} width={48} />
            <Tooltip formatter={(value: number, name: string) => [`£${value}k`, name === "online" ? "Online" : "Offline"]} contentStyle={tipStyle} />
            <Legend formatter={(value) => (value === "online" ? "Online" : "Offline")} />
            <Line type="monotone" dataKey="online" stroke="#1A1A1A" strokeWidth={1.5} dot={false} />
            <Line type="monotone" dataKey="offline" stroke="#968963" strokeWidth={1.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
    <Panel title="Online and offline" aside="Same period">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-line text-left text-[12px] text-taupe">
            <th className="py-2 font-normal">Channel</th>
            <th className="py-2 text-right font-normal">Orders</th>
            <th className="py-2 text-right font-normal">Share</th>
            <th className="py-2 text-right font-normal">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {channels.map((row) => (
            <tr key={row.name} className="border-b border-[#EFE8DC] last:border-b-0">
              <td className="py-3 pr-4">
                <p className="text-ink">{row.name}</p>
                <p className="text-[12px] text-taupe">{row.detail}</p>
              </td>
              <td className="py-3 text-right align-top text-ink">{row.orders}</td>
              <td className="py-3 text-right align-top text-ink">{row.share}</td>
              <td className="py-3 text-right align-top text-ink">{row.revenue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  </div>
);
