import { ChartTip } from "./widgets"

type TipRow = { name?: string; value?: number | string; color?: string }

export function WhqTip({
  active,
  label,
  payload,
  format,
}: {
  active?: boolean
  label?: string | number
  payload?: TipRow[]
  format: (value: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <ChartTip
      label={String(label ?? "")}
      rows={payload.map((item) => ({
        name: String(item.name ?? ""),
        value: typeof item.value === "number" ? format(item.value) : String(item.value ?? ""),
        color: item.color,
      }))}
    />
  )
}
