// Lite mode: a flat map (simple equirectangular projection) used on small screens or when
// WebGL is unavailable. Same colours and tooltips as the globe; tap a country to open it.
import { useMemo, useState } from 'react'
import { describeCountry, getCountryColor, getLayer } from '../config/layers'

// lng/lat → x/y on a 360 × 180 canvas (Antarctica is already removed from the shapes).
const project = ([lng, lat]) => `${(lng + 180).toFixed(2)},${(90 - lat).toFixed(2)}`
const ringPath = (ring) => 'M' + ring.map(project).join('L') + 'Z'

function shapePath(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.map((polygon) => polygon.map(ringPath).join('')).join('')
}

// Earth imagery has no fill on the globe; on the flat map give land a plain colour instead.
function fillFor(layerContext, code, layerId) {
  const color = getCountryColor(layerContext, code, layerId)
  return color === 'rgba(0,0,0,0)' ? '#2a3a55' : color
}

export default function LiteMap({ features, layerContext, activeLayer, onCountrySelect }) {
  const [active, setActive] = useState(null) // last tapped or focused country code
  const paths = useMemo(() => features.map((f) => ({ code: f.__code, name: f.__name, d: shapePath(f.geometry) })), [features])
  const activeShape = paths.find((p) => p.code === active)
  const detail = active ? describeCountry(layerContext, active, activeLayer) : null
  const name = active ? (layerContext?.statsByCode.get(active)?.name ?? activeShape?.name) : null

  return (
    <div className="lite-map">
      {/* Shapes are mouse/touch targets only; keyboard users use "Find a country" or the Biggest drops list. */}
      <svg viewBox="0 18 360 140" aria-hidden="true">
        {paths.map((shape) => (
          <path key={shape.code} d={shape.d} fill={fillFor(layerContext, shape.code, activeLayer)}
            className={shape.code === active ? 'is-active' : undefined}
            onMouseEnter={() => setActive(shape.code)}
            onClick={() => onCountrySelect(shape.code)} />
        ))}
      </svg>
      <p className="lite-map-detail" aria-live="polite">
        {name ? (
          <>
            <strong>{name}</strong>
            {detail && <> · {getLayer(activeLayer)?.label}: {detail.text}{detail.year != null && ` (${detail.year})`}{detail.isStale && <span className="stale-tag">Older data</span>}</>}
          </>
        ) : 'Tap a country to open its report, or use “Find a country”.'}
      </p>
    </div>
  )
}
