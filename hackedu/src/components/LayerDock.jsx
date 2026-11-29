// Bottom dock of layer buttons. Only sets `activeLayer`; the globe colouring
// for each layer is done in config/layers.js (getCountryColor).
import { Globe } from 'lucide-react'
import { getLayer, LAYERS, noData, palette } from '../config/layers'

export default function LayerDock({ activeLayer, onChange }) {
  const layer = getLayer(activeLayer)

  return (
    <div className="dock-wrap">
      {layer?.limits && (
        <div className="layer-legend" aria-label={layer.label + ' color key'}>
          <div className="layer-swatches" aria-hidden="true">
            {palette.map((color) => <i key={color} style={{ background: color }} />)}
          </div>
          <div className="layer-limits"><span>{layer.limits[0]}</span><span>{layer.limits[1]}</span></div>
          <span className="layer-missing"><i style={{ background: noData }} />No data</span>
        </div>
      )}
      <div className="layer-dock" role="group" aria-label="Map layer">
        {LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            className={layer.id === activeLayer ? 'dock-btn is-active' : 'dock-btn'}
            aria-pressed={layer.id === activeLayer}
            onClick={() => onChange(layer.id)}
          >
            {layer.id === 'earth' && <Globe size={16} strokeWidth={1.5} aria-hidden="true" />}
            {layer.label}
          </button>
        ))}
      </div>
      <p className="dock-hint">Drag to orbit · Scroll to zoom · Select a country</p>
    </div>
  )
}
