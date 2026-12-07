import { useMemo, useState } from "react"
import { feeTitle, type FlowModel } from "../../lib/gg/journeys"
import { formatCount } from "../../lib/gg/format"

const COLOURS = ["#243044", "#8B7E57", "#3E7C4A", "#5C6B7A", "#685F41", "#B4453A", "#9A8B73", "#4E6A86", "#6E5A3E", "#3E5C6E"]

type Box = { id: string; label: string; column: number; x: number; y: number; w: number; h: number; value: number }
type Ribbon = { source: string; target: string; value: number; d: string; colour: string }

function layout(model: FlowModel, width: number): { boxes: Box[]; ribbons: Ribbon[]; height: number } {
  const side = 10
  const gutter = 188
  const gap = 8
  const minHeight = 18
  const columns = [0, 1, 2].map((column) => model.nodes.filter((node) => node.column === column))
  const midW = Math.min(420, Math.max(128, ...columns[1].map((node) => node.label.length * 6.4 + 22), 0))
  const xFor = (column: number) => column === 0 ? gutter : column === 2 ? width - gutter - side : (width - midW) / 2
  const boxes: Box[] = []
  let height = 24
  for (const nodes of columns) {
    const total = nodes.reduce((sum, node) => sum + node.value, 0) || 1
    const budget = Math.max(320, nodes.length * 28)
    const inner = budget - gap * Math.max(0, nodes.length - 1)
    let y = 12
    for (const node of nodes) {
      const h = Math.max(minHeight, (node.value / total) * inner)
      const w = node.column === 1 ? midW : side
      boxes.push({ ...node, x: xFor(node.column), y, w, h, value: node.value })
      y += h + gap
    }
    height = Math.max(height, y)
  }
  const byId = new Map(boxes.map((box) => [box.id, box]))
  const sourceUsed = new Map<string, number>()
  const targetUsed = new Map<string, number>()
  const ribbons: Ribbon[] = []
  const ordered = [...model.links].sort((a, b) => b.value - a.value)
  ordered.forEach((link, index) => {
    const source = byId.get(link.source)
    const target = byId.get(link.target)
    if (!source || !target) return
    const sh = (link.value / source.value) * source.h
    const th = (link.value / target.value) * target.h
    const sy = source.y + (sourceUsed.get(source.id) ?? 0)
    const ty = target.y + (targetUsed.get(target.id) ?? 0)
    sourceUsed.set(source.id, (sourceUsed.get(source.id) ?? 0) + sh)
    targetUsed.set(target.id, (targetUsed.get(target.id) ?? 0) + th)
    const x0 = source.x + source.w
    const x1 = target.x
    const mid = (x0 + x1) / 2
    ribbons.push({
      source: source.label,
      target: target.label,
      value: link.value,
      colour: COLOURS[index % COLOURS.length],
      d: `M${x0},${sy} C${mid},${sy} ${mid},${ty} ${x1},${ty} L${x1},${ty + th} C${mid},${ty + th} ${mid},${sy + sh} ${x0},${sy + sh} Z`,
    })
  })
  return { boxes, ribbons, height }
}

function labelPlace(box: Box): { x: number; anchor: "start" | "end" } {
  if (box.column === 0) return { x: box.x - 8, anchor: "end" }
  return { x: box.x + box.w + 8, anchor: "start" }
}

export function ServiceFlow({ model }: { model: FlowModel }) {
  const width = 980
  const drawn = useMemo(() => layout(model, width), [model])
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  if (!model.links.length) return <p className="py-8 text-[13px] text-taupe">No patients moved on to a second step.</p>
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${drawn.height}`} className="h-auto w-full" role="img">
        {drawn.ribbons.map((ribbon) => (
          <path
            key={`${ribbon.source}-${ribbon.target}-${ribbon.d}`}
            d={ribbon.d}
            fill={ribbon.colour}
            opacity={0.45}
            onMouseMove={(event) => {
              const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
              const fees = [feeTitle(ribbon.source), feeTitle(ribbon.target)].filter(Boolean).join(" → ")
              setTip({ x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0), text: `${ribbon.source} → ${ribbon.target}: ${formatCount(ribbon.value)} patients${fees ? `. ${fees}` : ""}` })
            }}
            onMouseLeave={() => setTip(null)}
          />
        ))}
        {drawn.boxes.map((box) => {
          const place = labelPlace(box)
          const fee = feeTitle(box.label)
          if (box.column === 1) {
            return (
              <g key={box.id}>
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={box.h / 2} fill="#FDFCF8" stroke="#D9CDB8" />
                <text x={box.x + box.w / 2} y={box.y + box.h / 2} textAnchor="middle" dominantBaseline="middle" fill="#243044" fontSize={11}>
                  {box.label}
                  {fee ? <title>{fee}</title> : null}
                </text>
              </g>
            )
          }
          return (
            <g key={box.id}>
              <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#243044" />
              <text x={place.x} y={box.y + box.h / 2} textAnchor={place.anchor} dominantBaseline="middle" fill="#243044" fontSize={11}>
                {box.label}
                {fee ? <title>{fee}</title> : null}
              </text>
            </g>
          )
        })}
      </svg>
      {tip ? <p className="pointer-events-none absolute z-10 border border-line bg-paper px-2 py-1 text-[12px] text-ink" style={{ left: tip.x + 12, top: tip.y + 12 }}>{tip.text}</p> : null}
    </div>
  )
}
