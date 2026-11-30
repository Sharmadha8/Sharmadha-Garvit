// "How flags work": the early-warning rules in plain words (from config/trackerRules.js).
// A native <details> element, so it works with keyboard and screen readers without extra code.
import { Info } from 'lucide-react'
import { describeRules } from '../../config/trackerRules'

export default function RulesInfo() {
  return (
    <details className="rules-info">
      <summary>
        <Info size={15} strokeWidth={1.5} aria-hidden="true" /> Early-warning rules: how flags work
      </summary>
      <div className="rules-info-body">
        <p>A student is flagged <strong>Needs a check-in</strong> if any of these is true:</p>
        <ul>{describeRules().map((rule) => <li key={rule}>{rule}</li>)}</ul>
        <p className="field-hint">Simple rules a teacher can check, not a prediction. A flag means “talk to this student”, nothing more. The thresholds live in src/config/trackerRules.js.</p>
      </div>
    </details>
  )
}
