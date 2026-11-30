// Retention panel: "Why are students leaving, and what can help?"
// Sentences and cards come from report/retention.js; links come from config/actionRules.js.
import { ClipboardList, ExternalLink, PackageSearch } from 'lucide-react'
import { retentionPlan } from '../report/retention'
import { LEARN_MORE } from '../config/actionRules'

export default function RetentionPanel({ country, name, type, outlook, onNavigate }) {
  const plan = retentionPlan(country, name, type?.id, outlook)

  return (
    <div className="report-panel-body retention">
      <section aria-labelledby="retention-problem">
        <h4 id="retention-problem" className="panel-heading">The problem</h4>
        <p className="retention-problem">{plan.problem}</p>
        <p>{plan.outlook}</p>
      </section>

      <section aria-labelledby="retention-type">
        <h4 id="retention-type" className="panel-heading">{type ? `What “${type.label}” means for action` : 'What this means for action'}</h4>
        <p>{plan.typeAction}</p>
      </section>

      <section aria-labelledby="retention-ideas">
        <h4 id="retention-ideas" className="panel-heading">What could help</h4>
        <ul className="idea-cards">
          {plan.cards.map((card) => (
            <li key={card.id} className="idea-card">
              <h5>{card.title}</h5>
              <p>{card.text}</p>
              <p className="idea-cite">{card.cite}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="panel-actions">
        <button type="button" className="panel-btn is-primary" onClick={() => onNavigate('#/tracker')}>
          <ClipboardList size={16} strokeWidth={1.5} aria-hidden="true" /> Open the Transition Tracker
        </button>
        <button type="button" className="panel-btn" onClick={() => onNavigate('#/exchange?need=books')}>
          <PackageSearch size={16} strokeWidth={1.5} aria-hidden="true" /> Find materials
        </button>
      </div>

      <section aria-labelledby="retention-links">
        <h4 id="retention-links" className="panel-heading">Learn more</h4>
        <ul className="learn-links">
          {LEARN_MORE.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}
                <ExternalLink size={13} strokeWidth={1.5} aria-hidden="true" />
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
              <span>{link.why}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
