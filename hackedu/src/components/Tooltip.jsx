// Small label that follows the mouse pointer while a country is hovered.
// It moves itself with a ref (no React re-render on every mouse move).
// detail: { text, year, isStale, yearLabel } from config/layers.js, or null for Earth imagery.
import { useEffect, useRef } from 'react'

const OFFSET = 14 // px between the pointer and the tooltip

export default function Tooltip({ title, measure, detail }) {
  const ref = useRef(null)

  useEffect(() => {
    const move = (e) => {
      if (ref.current) {
        ref.current.style.transform = `translate(${e.clientX + OFFSET}px, ${e.clientY + OFFSET}px)`
      }
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <div ref={ref} className={title ? 'tooltip is-visible' : 'tooltip'} role="tooltip" aria-hidden={!title}>
      <div className="tooltip-title">{title}</div>
      {detail ? (
        <div className="tooltip-hint">
          <span className="tooltip-measure">{measure}: </span>{detail.text}
          {detail.year != null && <span className="tooltip-year"> · {detail.yearLabel ? `${detail.yearLabel} ` : ''}{detail.year}</span>}
          {detail.isStale && <span className="stale-tag">Older data</span>}
        </div>
      ) : (
        <div className="tooltip-hint">Click to open the country report</div>
      )}
    </div>
  )
}
