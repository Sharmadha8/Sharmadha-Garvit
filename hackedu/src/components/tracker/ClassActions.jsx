// One-click actions from the check-in reasons: request kits, books or transport on the Exchange
// (form prefilled with the number of students), or print a parent meeting sheet.
import { Bike, BookOpen, Package, Printer } from 'lucide-react'

const ICONS = { kits: Package, books: BookOpen, parents: Printer, transport: Bike }

export default function ClassActions({ actions, onPrint }) {
  return (
    <section className="class-actions" aria-labelledby="actions-title">
      <h2 id="actions-title">What you can do now</h2>
      {actions.length === 0 && <p className="summary-empty">Record a reason after each check-in, and suggestions will appear here.</p>}
      <ul className="action-list">
        {actions.map((action, index) => {
          const Icon = ICONS[action.id]
          const content = <><Icon size={18} strokeWidth={1.5} aria-hidden="true" /> {action.label}</>
          return (
            <li key={action.id}>
              {action.kind === 'link'
                ? <a className={index === 0 ? 'panel-btn is-primary action-btn' : 'panel-btn action-btn'} href={action.href}>{content}</a>
                : <button type="button" className="panel-btn action-btn" onClick={onPrint}>{content}</button>}
              <span className="action-because">{action.because}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
