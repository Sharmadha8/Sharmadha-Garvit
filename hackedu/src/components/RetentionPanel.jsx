// Retention panel: "Why are kids leaving, and what can help?"
// Text and cards come from report/retention.js; links come from config/actionRules.js.
import { ExternalLink, Map as MapIcon, PackageSearch, Leaf } from 'lucide-react'
import { retentionPlan } from '../report/retention'
import { LEARN_MORE } from '../config/actionRules'

export default function RetentionPanel({ country, name, onFindItem, onOpenPanel, onShowOnGlobe }) {
  const plan = retentionPlan(country, name)

  // Card buttons either go to the Exchange (with a prefilled item) or switch panels.
  function runAction(action) {
    if (action.exchangeItem) onFindItem({ item: action.exchangeItem })
    else if (action.openPanel) onOpenPanel(action.openPanel)
  }

  return (
    <div className="report-panel-body retention">
      <section aria-labelledby="retention-problem">
        <h4 id="retention-problem" className="panel-heading">The problem</h4>
        <p className="retention-problem">{plan.problem}</p>
        {plan.extra && <p>{plan.extra}</p>}
      </section>

      <section aria-labelledby="retention-ideas">
        <h4 id="retention-ideas" className="panel-heading">What you could do</h4>
        <ul className="idea-cards">
          {plan.cards.map((card) => (
            <li key={card.id} className="idea-card">
              <h5>{card.title}</h5>
              <p>{card.text}</p>
              <p className="idea-cite">{card.cite}</p>
              {card.action && (
                <button type="button" className="panel-btn" onClick={() => runAction(card.action)}>
                  {card.action.exchangeItem
                    ? <PackageSearch size={15} strokeWidth={1.5} aria-hidden="true" />
                    : <Leaf size={15} strokeWidth={1.5} aria-hidden="true" />}
                  {card.action.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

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

      <footer className="panel-footer">
        <button type="button" className="panel-btn" onClick={onShowOnGlobe}>
          <MapIcon size={16} strokeWidth={1.5} aria-hidden="true" />
          Show retention gap on globe
        </button>
      </footer>
    </div>
  )
}
