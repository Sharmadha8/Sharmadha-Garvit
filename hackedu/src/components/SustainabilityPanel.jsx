// Sustainability panel: "Where can we teach reuse, and what do we need?"
// (A) where to teach (rules in config/actionRules.js), (B) the lesson, (C) the reuse kit planner.
import { useState } from 'react'
import { PackageSearch } from 'lucide-react'
import { suggestVenue } from '../report/venue'
import { PLANNER_DEFAULTS, planKits } from '../report/planner'

function PlannerField({ id, label, value, error, onChange }) {
  return (
    <div className="planner-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} inputMode="numeric" value={value} onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined} />
      {error && <span className="field-error" id={id + '-error'}>{error}</span>}
    </div>
  )
}

export default function SustainabilityPanel({ country, onNavigate }) {
  const venue = suggestVenue(country)
  const [inputs, setInputs] = useState(PLANNER_DEFAULTS)
  const plan = planKits(inputs)
  const valid = !Object.keys(plan.errors).length
  const setInput = (key) => (value) => setInputs((current) => ({ ...current, [key]: value }))

  return (
    <div className="report-panel-body sustainability">
      {/* A. Where to teach sustainability */}
      <section aria-labelledby="venue-title">
        <h4 id="venue-title" className="panel-heading">Where to teach reuse: {venue.title}</h4>
        {venue.reasons.map((reason) => <p key={reason}>{reason}</p>)}
        <details className="venue-details">
          <summary>How this was suggested</summary>
          <p>The rules are checked in order and the first match is used. Thresholds are set in one config file.</p>
          <ol>
            {venue.checks.map((check) => (
              <li key={check.rule} className={check.matched ? 'is-match' : ''}>
                <span>{check.rule}</span>
                {check.result && <span className="mono"> · {check.result}</span>}
                <span className="check-result">{check.matched ? 'Matched' : 'Not matched'}</span>
              </li>
            ))}
          </ol>
        </details>
      </section>

      {/* B. The lesson */}
      <section aria-labelledby="lesson-title">
        <h4 id="lesson-title" className="panel-heading">A simple SDG 12 lesson</h4>
        <p>{venue.activity}</p>
        <p><strong>Handoff:</strong> {venue.handoff}</p>
      </section>

      {/* C. Reuse kit planner */}
      <section aria-labelledby="planner-title">
        <p className="panel-tag">Editable assumptions</p>
        <h4 id="planner-title" className="panel-heading">Reuse kit planner</h4>
        <p className="panel-note">Example defaults: 120 learners, 4 learners per kit, 18 usable kits. Change them for your pilot.</p>
        <div className="planner-grid">
          <PlannerField id="plan-learners" label="Learners" value={inputs.learners} error={plan.errors.learners} onChange={setInput('learners')} />
          <PlannerField id="plan-per-kit" label="Learners per kit" value={inputs.learnersPerKit} error={plan.errors.learnersPerKit} onChange={setInput('learnersPerKit')} />
          <PlannerField id="plan-on-hand" label="Usable kits on hand" value={inputs.kitsOnHand} error={plan.errors.kitsOnHand} onChange={setInput('kitsOnHand')} />
        </div>
        {valid ? (
          <>
            <dl className="panel-figures planner-results" aria-live="polite">
              <div><dt>Kits needed</dt><dd>{plan.kitsNeeded}</dd></div>
              <div><dt>Kits to reuse</dt><dd>{plan.kitsToReuse}</dd></div>
              <div><dt>Kits still to source</dt><dd>{plan.kitsToSource}</dd></div>
            </dl>
            <div className="panel-actions">
              <button type="button" className="panel-btn is-primary" disabled={plan.kitsToSource === 0}
                onClick={() => onNavigate(`#/exchange?need=learning-kits&qty=${plan.kitsToSource}`)}>
                <PackageSearch size={16} strokeWidth={1.5} aria-hidden="true" />
                Find these materials
              </button>
            </div>
            {plan.kitsToSource === 0 && <p className="panel-note">Reuse covers every kit, so there is nothing left to source.</p>}
          </>
        ) : (
          <p className="panel-note">Fix the highlighted numbers to see the plan.</p>
        )}
      </section>
    </div>
  )
}
