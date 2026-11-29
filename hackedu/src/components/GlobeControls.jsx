import { RotateCcw } from 'lucide-react'

export default function GlobeControls({ onReset }) {
  return (
    <div className="globe-controls">
      <button type="button" className="icon-btn" onClick={onReset} aria-label="Reset view" data-tip="Reset view">
        <RotateCcw size={17} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  )
}
