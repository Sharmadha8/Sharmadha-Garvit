// Measure picker (a plain dropdown) with a compact colour key above it.
// It only sets `activeLayer`; config/layers.js turns that into country colours.
import { ChevronDown } from 'lucide-react'
import { getLayer, LAYERS, noData, palette } from '../config/layers'

export default function LayerDock({ activeLayer, onChange }) {
  const layer = getLayer(activeLayer)

  return (
    <div className="dock-wrap">
      {layer?.limits && (
        <div className="layer-legend" aria-label={layer.label + ' colour key'}>
          {layer.scaleNote && <p className="layer-scale-note">{layer.scaleNote}</p>}
          <div className="layer-swatches" aria-hidden="true">
            {palette.map((color) => <i key={color} style={{ background: color }} />)}
          </div>
          <div className="layer-limits"><span>{layer.limits[0]}</span><span>{layer.limits[1]}</span></div>
          <span className="layer-missing"><i style={{ background: noData }} />No data</span>
        </div>
      )}

      <label className="measure-picker">
        <span className="measure-label">Measure</span>
        <span className="measure-select-wrap">
          <select value={activeLayer} onChange={(event) => onChange(event.target.value)}>
            {LAYERS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
          <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
        </span>
      </label>
      <p className="dock-hint">Drag to orbit · Scroll to zoom · Select a country</p>
    </div>
  )
}
