// "Needs a check-in": each flagged student with WHY (the rules that fired), a reason picked from
// a fixed list after talking to them (no free text), and "Mark back on track".
// Students already back on track are listed underneath and can be moved back.
import { CheckCircle2, RotateCcw } from 'lucide-react'
import { GENDERS, labelOf, REASONS } from '../../config/trackerRules'

export default function CheckInList({ students, onReason, onStatus }) {
  const needs = students.filter((s) => s.needsCheckIn)
  const back = students.filter((s) => s.status === 'back_on_track')

  return (
    <section className="checkin" aria-labelledby="checkin-title">
      <h2 id="checkin-title">Needs a check-in <span className="count-pill">{needs.length}</span></h2>
      {needs.length === 0 && <p className="summary-empty">No one needs a check-in right now.</p>}
      <ul className="checkin-list">
        {needs.map((student) => (
          <li key={student.id} className="checkin-card report-glass">
            <div className="checkin-head">
              <h3>{student.label}</h3>
              <span className="checkin-gender">{labelOf(GENDERS, student.gender)}</span>
            </div>
            <ul className="checkin-why" aria-label="Why flagged">
              {student.why.map((why) => <li key={why}>{why}</li>)}
            </ul>
            <div className="form-field">
              <label htmlFor={`reason-${student.id}`}>Reason from the check-in</label>
              <select id={`reason-${student.id}`} value={student.reason ?? ''} onChange={(event) => onReason(student, event.target.value)}>
                <option value="">Not asked yet</option>
                {REASONS.map((reason) => <option key={reason.id} value={reason.id}>{reason.label}</option>)}
              </select>
            </div>
            <button type="button" className="panel-btn" onClick={() => onStatus(student, 'back_on_track')}>
              <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" /> Mark back on track
            </button>
          </li>
        ))}
      </ul>

      {back.length > 0 && (
        <details className="back-on-track">
          <summary>Back on track ({back.length})</summary>
          <ul>
            {back.map((student) => (
              <li key={student.id}>
                <span>{student.label}{student.reason ? ` · ${labelOf(REASONS, student.reason)}` : ''}</span>
                <button type="button" className="link-btn" onClick={() => onStatus(student, 'active')}>
                  <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" /> Needs a check-in again
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
