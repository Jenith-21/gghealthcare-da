import { useEffect, useMemo } from "react"
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet"
import L, { type LatLngTuple } from "leaflet"
import { HeatLayer } from "leaflet.heat"
import "leaflet/dist/leaflet.css"
import { POSTCODE_AREA_CENTRES } from "../lib/postcode-area-centres"
import { formatCount, type NamedCount } from "../lib/whq-data"

const HEAT_GRADIENT = { 0.15: "#F4E4C1", 0.4: "#C4A35A", 0.7: "#C4652D", 1: "#8C2F28" }

function Heat({ points }: { points: LatLngTuple[] }) {
  const map = useMap()
  useEffect(() => {
    const max = Math.max(...points.map((point) => Number(point[2] ?? 1)), 1)
    const layer = new HeatLayer(points, {
      radius: 34,
      blur: 24,
      max,
      minOpacity: 0.4,
      maxZoom: 7,
      gradient: HEAT_GRADIENT,
    }) as unknown as L.Layer
    layer.addTo(map)
    return () => {
      map.removeLayer(layer)
    }
  }, [map, points])
  return null
}

function Frame({ points }: { points: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    map.invalidateSize()
    map.fitBounds(points, { padding: [24, 24], maxZoom: 6 })
  }, [map, points])
  return null
}

export function PostcodeHeatMap({ areas, onSelect }: { areas: NamedCount[]; onSelect: (area: string) => void }) {
  const placed = useMemo(
    () =>
      areas.flatMap((area) => {
        const centre = POSTCODE_AREA_CENTRES[area.label]
        return centre ? [{ ...area, lat: centre[0], lng: centre[1] }] : []
      }),
    [areas],
  )
  const missing = areas.filter((area) => !POSTCODE_AREA_CENTRES[area.label])
  const heatPoints = useMemo<LatLngTuple[]>(() => placed.map((area) => [area.lat, area.lng, area.count]), [placed])
  const frame = useMemo<[number, number][]>(() => placed.map((area) => [area.lat, area.lng]), [placed])

  if (placed.length === 0) {
    return <p className="text-[14px] text-[#243044]">No retreat customers in this range have a postcode that can be placed on the map.</p>
  }

  return (
    <div>
      <div className="relative z-0 h-[420px] overflow-hidden rounded-xl border border-[#D9CDB8]">
        <MapContainer center={[54.5, -2.5]} zoom={5} className="retreat-map h-full w-full" scrollWheelZoom>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Heat points={heatPoints} />
          <Frame points={frame} />
          {placed.map((area) => (
            <CircleMarker
              key={area.label}
              center={[area.lat, area.lng]}
              radius={5}
              pathOptions={{ color: "#243044", weight: 1, fillColor: "#FDFCF8", fillOpacity: 0.95 }}
              eventHandlers={{ click: () => onSelect(area.label) }}
            >
              <Tooltip>
                {area.label} · {formatCount(area.count)} {area.count === 1 ? "customer" : "customers"}
              </Tooltip>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-[#5C5346]">
        <span>Fewer customers</span>
        <span className="h-2 w-36 rounded-full" style={{ background: "linear-gradient(90deg, #F4E4C1, #C4A35A, #C4652D, #8C2F28)" }} />
        <span>More customers</span>
        <span className="text-[#9A8B73]">{formatCount(placed.length)} areas on the map</span>
      </div>
      {missing.length > 0 ? <p className="mt-2 text-[12px] text-[#9A8B73]">Not placed, because the area has no map centre: {missing.map((area) => `${area.label} (${formatCount(area.count)})`).join(", ")}.</p> : null}
    </div>
  )
}
