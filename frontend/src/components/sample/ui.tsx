import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type Kpi = {
  label: string;
  value: string;
  note: string;
  direction: "up" | "down";
  icon: LucideIcon;
};

export const panel = "rounded-[4px] border border-line bg-paper";

export const tipStyle = {
  border: "1px solid #D9CDB8",
  borderRadius: 4,
  boxShadow: "none",
  background: "#FDFCF8",
  fontSize: 12,
};

export const KpiGrid = ({ items }: { items: Kpi[] }) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {items.map((kpi) => {
      const Icon = kpi.icon;
      const rising = kpi.direction === "up";
      return (
        <article key={kpi.label} className="flex min-h-[148px] flex-col border border-line border-t-[3px] border-t-[#968963] bg-paper px-4 pb-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#243044]">{kpi.label}</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-line">
              <Icon className="h-4 w-4 text-[#243044]" strokeWidth={1.5} />
            </span>
          </div>
          <p className="mt-4 font-serif text-[28px] font-normal leading-none text-[#1A2332]">{kpi.value}</p>
          <p className={`mt-auto flex items-center gap-1.5 pt-4 text-[12px] leading-none ${rising ? "text-up" : "text-down"}`}>
            <span aria-hidden>{rising ? "↗" : "↘"}</span>
            {kpi.note}
          </p>
        </article>
      );
    })}
  </div>
);

export const Panel = ({
  title,
  aside,
  children,
  className = "",
}: {
  title: string;
  aside?: string;
  children: ReactNode;
  className?: string;
}) => (
  <article className={`${panel} px-5 py-4 ${className}`}>
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="font-serif text-[22px] leading-none text-ink">{title}</h2>
      {aside && <p className="text-[12px] text-taupe">{aside}</p>}
    </div>
    {children}
  </article>
);
