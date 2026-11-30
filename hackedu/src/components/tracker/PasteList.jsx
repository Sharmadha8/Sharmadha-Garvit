// "Paste a list": one student per line, from a spreadsheet (tabs) or typed (commas).
// Shows which lines are fine and which need fixing before anything is saved.
import { useState } from 'react'
import { parsePastedList, PASTE_EXAMPLE, PASTE_FORMAT } from '../../tracker/students'

export default function PasteList({ onAdd, onCancel }) {
  const [text, setText] = useState('')
  const [rows, setRows] = useState(null)
  const [saving, setSaving] = useState(false)
  const good = rows?.filter((row) => !row.errors.length) ?? []
  const bad = rows?.filter((row) => row.errors.length) ?? []

  async function add() {
    setSaving(true)
    const ok = await onAdd(good.map((row) => row.value))
    setSaving(false)
    if (ok) { setText(''); setRows(null) }
  }

  return (
    <div className="paste-list">
      <div className="form-field">
        <label htmlFor="paste-text">One student per line</label>
        <textarea id="paste-text" rows={6} value={text} placeholder={PASTE_EXAMPLE} aria-describedby="paste-format"
          onChange={(event) => { setText(event.target.value); setRows(null) }} />
        <span className="field-hint" id="paste-format">{PASTE_FORMAT}. Copying columns from a spreadsheet works too.</span>
      </div>
      {!rows && (
        <div className="panel-actions">
          <button type="button" className="panel-btn is-primary" onClick={() => setRows(parsePastedList(text))} disabled={!text.trim()}>Check list</button>
          <button type="button" className="panel-btn" onClick={onCancel}>Cancel</button>
        </div>
      )}
      {rows && (
        <div className="paste-preview" role="status">
          <p><strong>{good.length}</strong> ready to add{bad.length ? `, ${bad.length} need fixing` : ''}.</p>
          {bad.length > 0 && (
            <ul className="paste-errors">
              {bad.map((row) => <li key={row.number}>Line {row.number} (“{row.line.slice(0, 40)}”): {row.errors.join(' ')}</li>)}
            </ul>
          )}
          <div className="panel-actions">
            <button type="button" className="panel-btn is-primary" onClick={add} disabled={!good.length || saving}>
              {saving ? 'Adding…' : `Add ${good.length} student${good.length === 1 ? '' : 's'}`}
            </button>
            <button type="button" className="panel-btn" onClick={() => setRows(null)}>Edit list</button>
          </div>
        </div>
      )}
    </div>
  )
}
