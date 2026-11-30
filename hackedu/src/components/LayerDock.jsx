// Layer dropdown with its legend. Only sets `activeLayer`; config/layers.js turns that into colours.
import { ChevronDown } from 'lucide-react'
import { getLegend, LAYERS, NO_DATA, SEQUENTIAL } from '../config/layers'

export default function LayerDock({ activeLayer, layerContext, onChange, hint = 'Drag to orbit · Scroll to zoom · Select a country' }) {
  const legend = getLegend(layerContext, activeLayer)

  return (
    <div className="dock-wrap">
      {legend && (
        <div className="layer-legend" aria-label="Colour key">
          {legend.note && <p className="layer-scale-note">{legend.note}</p>}
          {legend.kind === 'categories' ? (
            <ul className="legend-categories">
              {legend.items.map((item) => (
                <li key={item.label}><i style={{ background: item.color }} aria-hidden="true" />{item.label}</li>
              ))}
            </ul>
          ) : (
            <>
              <div className="layer-swatches" aria-hidden="true">
                {SEQUENTIAL.map((color) => <i key={color} style={{ background: color }} />)}
              </div>
              <div className="layer-limits"><span>{legend.low}</span><span>{legend.high}</span></div>
            </>
          )}
          <span className="layer-missing"><i style={{ background: NO_DATA }} />No data</span>
        </div>
      )}

      <label className="measure-picker">
        <span className="measure-label">Layer</span>
        <span className="measure-select-wrap">
          <select value={activeLayer} onChange={(event) => onChange(event.target.value)}>
            {LAYERS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
          <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
        </span>
      </label>
      {hint && <p className="dock-hint">{hint}</p>}
    </div>
  )
}
