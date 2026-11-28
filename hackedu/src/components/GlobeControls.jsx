// Vertical group of icon buttons on the right: play/pause, zoom in, zoom out, reset.
import { Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'

// One icon button. `label` is used for both the tooltip and aria-label.
function IconButton({ label, onClick, children }) {
  return (
    <button type="button" className="icon-btn" onClick={onClick} aria-label={label} data-tip={label}>
      {children}
    </button>
  )
}

export default function GlobeControls({ playing, onTogglePlay, onZoomIn, onZoomOut, onReset }) {
  const icon = { size: 18, strokeWidth: 1.5, 'aria-hidden': true }
  return (
    <div className="globe-controls" role="group" aria-label="Globe controls">
      <IconButton label={playing ? 'Pause rotation' : 'Play rotation'} onClick={onTogglePlay}>
        {playing ? <Pause {...icon} /> : <Play {...icon} />}
      </IconButton>
      <IconButton label="Zoom in" onClick={onZoomIn}>
        <Plus {...icon} />
      </IconButton>
      <IconButton label="Zoom out" onClick={onZoomOut}>
        <Minus {...icon} />
      </IconButton>
      <IconButton label="Reset view" onClick={onReset}>
        <RotateCcw {...icon} />
      </IconButton>
    </div>
  )
}
