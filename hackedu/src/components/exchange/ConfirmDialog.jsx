// Small modal used to confirm a connection and to ask about a transfer.
// Native <dialog>: Escape and the backdrop cancel; focus stays inside while open.
import { useEffect, useRef } from 'react'

export default function ConfirmDialog({ title, children, actions, onCancel }) {
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog className="explore-dialog confirm-dialog" ref={dialog} aria-labelledby="confirm-title"
      onCancel={(event) => { event.preventDefault(); onCancel() }}>
      <h2 id="confirm-title">{title}</h2>
      <div className="confirm-body">{children}</div>
      <div className="confirm-actions">
        <button type="button" className="panel-btn" onClick={onCancel}>Cancel</button>
        {actions.map((action) => (
          <button key={action.label} type="button" className={action.primary ? 'panel-btn is-primary' : 'panel-btn'}
            onClick={action.onClick} autoFocus={action.primary}>
            {action.label}
          </button>
        ))}
      </div>
    </dialog>
  )
}
