// Sustainability panel: (A) where to teach SDG 12, (B) reuse pilot planner, (C) Ask EcoScope.
import { useState } from 'react'
import { Download, PackageSearch } from 'lucide-react'
import { suggestVenue } from '../report/venue'
import { PLANNER_DEFAULTS, planKits } from '../report/planner'
import AskEcoScope from './AskEcoScope'

// Plain-text pilot brief the user can download and share.
function downloadBrief(countryName, venue, plan) {
  const lines = [
    `EcoScope pilot brief: ${countryName}`,
    '',
    `Planning suggestion: ${venue.title}`,
    ...venue.reasons.map((reason) => `- ${reason}`),
    `Activity: ${venue.activity}`,
    `Handoff: ${venue.handoff}`,
    '',
    'Reuse pilot (editable assumptions, not data)',
    `- Learners: ${plan.learners}`,
    `- Learners per kit: ${plan.learnersPerKit}`,
    `- Usable kits on hand: ${plan.kitsOnHand}`,
    `- Kits needed: ${plan.kitsNeeded}`,
    `- Kits to reuse: ${plan.kitsToReuse}`,
    `- Kits still to source: ${plan.kitsToSource}`,
    '',
    'Figures come from the EcoScope education datasets; each shows its own reporting year.',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `ecoscope-pilot-${countryName.toLowerCase().replace(/\W+/g, '-')}.txt`
  link.click()
  URL.revokeObjectURL(url)
}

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

export default function SustainabilityPanel({ country, name, onFindResources }) {
  const venue = suggestVenue(country)
  const [inputs, setInputs] = useState(PLANNER_DEFAULTS)
  const plan = planKits(inputs)
  const valid = !Object.keys(plan.errors).length
  const setInput = (key) => (value) => setInputs((current) => ({ ...current, [key]: value }))

  return (
    <div className="report-panel-body sustainability">
      {/* A. Where to teach sustainability */}
      <section aria-labelledby="venue-title">
        <p className="panel-tag">Planning suggestion</p>
        <h4 id="venue-title" className="panel-heading">Where to teach sustainability: {venue.title}</h4>
        {venue.reasons.map((reason) => <p key={reason}>{reason}</p>)}
        <p><strong>Activity (SDG 12):</strong> {venue.activity}</p>
        <p><strong>Handoff:</strong> {venue.handoff}</p>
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

      {/* B. Reuse pilot planner */}
      <section aria-labelledby="planner-title">
        <p className="panel-tag">Editable assumption</p>
        <h4 id="planner-title" className="panel-heading">Reuse pilot planner</h4>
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
                onClick={() => onFindResources({ item: 'learning_kits', quantity: plan.kitsToSource })}>
                <PackageSearch size={16} strokeWidth={1.5} aria-hidden="true" />
                Find or donate resources
              </button>
              <button type="button" className="panel-btn" onClick={() => downloadBrief(name, venue, { ...inputs, ...plan })}>
                <Download size={16} strokeWidth={1.5} aria-hidden="true" />
                Download pilot brief
              </button>
            </div>
            {plan.kitsToSource === 0 && <p className="panel-note">Reuse covers every kit, so there is nothing left to source.</p>}
          </>
        ) : (
          <p className="panel-note">Fix the highlighted numbers to see the plan.</p>
        )}
      </section>

      {/* C. Ask EcoScope */}
      <AskEcoScope country={country} name={name} />
    </div>
  )
}
