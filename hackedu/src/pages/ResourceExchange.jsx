// Resource Exchange (#/exchange): post needs and spare items, match them by distance,
// reserve, and record completed transfers. Logic lives in src/exchange/matching.js;
// this page only holds state, saves it, and draws it.
import { useEffect, useRef, useState } from 'react'
import { ArrowRightLeft, Check, RotateCcw, X } from 'lucide-react'
import ListingForm from '../components/exchange/ListingForm'
import ConfirmDialog from '../components/exchange/ConfirmDialog'
import { conditionLabel, itemFromSlug, itemLabel } from '../exchange/config'
import {
  availableStock, cancelMatch, completeMatch, connect, createListing, findMatches, remainingNeed, reuseCounts,
} from '../exchange/matching'
import { loadExchange, saveExchange, seedExchange } from '../exchange/storage'

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
const km = (distance) => (distance == null ? 'Distance unavailable' : `${Math.round(distance).toLocaleString('en')} km`)

// Read the "I need" prefill from the URL: ?need=<item slug>&qty=<whole number>.
// Unknown items or bad quantities are ignored rather than guessed.
function prefillFromParams(params) {
  const item = itemFromSlug(params?.get('need'))
  if (!item) return null
  const qty = params.get('qty')
  return { item, quantity: /^\d+$/.test(qty ?? '') && Number(qty) > 0 ? qty : '' }
}

export default function ResourceExchange({ params }) {
  const prefill = prefillFromParams(params)
  const prefillKey = params?.toString() || 'none'
  const [state, setState] = useState(loadExchange)
  const [confirm, setConfirm] = useState(null) // { type: 'connect' | 'complete', ... }
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  // Save every change so a refresh keeps listings, reservations and transfers.
  useEffect(() => { saveExchange(state) }, [state])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  function notify(message) {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 4000)
  }

  const needsById = new Map(state.needs.map((need) => [need.id, need]))
  const sparesById = new Map(state.spares.map((spare) => [spare.id, spare]))
  const openNeeds = state.needs.filter((need) => need.quantity > 0).slice().reverse() // newest first
  const pending = state.matches.filter((match) => match.status === 'pending')
  const completed = state.matches.filter((match) => match.status === 'completed')
  const counts = reuseCounts(state.matches)

  // ---------- Actions ----------
  function postListing(kind, form) {
    const listing = createListing(form, kind, newId(kind))
    setState((current) => (kind === 'need'
      ? { ...current, needs: [...current.needs, listing] }
      : { ...current, spares: [...current.spares, listing] }))
    notify(kind === 'need' ? 'Need posted. Matching spares are listed below.' : 'Spare items posted.')
  }

  function confirmConnect() {
    const result = connect(state, confirm.need.id, confirm.candidate.spare.id, newId('match'))
    setConfirm(null)
    if (result.error) return notify(result.error)
    setState(result.state)
    notify(`Connected: ${result.match.quantity} reserved. Demo mode sends no messages.`)
  }

  function finishTransfer(replacedPurchase) {
    setState((current) => completeMatch(current, confirm.match.id, replacedPurchase))
    setConfirm(null)
    notify('Transfer recorded. Stock, need and counter are updated.')
  }

  function cancel(match) {
    setState((current) => cancelMatch(current, match.id))
    notify('Match cancelled. The items are available again.')
  }

  function resetDemo() {
    setState(seedExchange())
    notify('Demo data reset.')
  }

  const needNote = prefill && `Prefilled from the country report: ${prefill.quantity ? prefill.quantity + ' ' : ''}${itemLabel(prefill.item).toLowerCase()}. Add the school and location.`

  return (
    <main className="exchange-page">
      <div className="exchange-inner">
        <header className="exchange-header">
          <div>
            <span className="demo-badge">Demo data</span>
            <h1>Reuse first: find spare materials near you before buying new.</h1>
          </div>
          <button type="button" className="text-btn" onClick={resetDemo}>
            <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
            Reset demo data
          </button>
        </header>

        <p className="toast" role="status" aria-live="polite">{toast}</p>

        {/* Reuse counter */}
        <section className="reuse-counter" aria-label="Reuse counter">
          <p className="counter-main">Items reused instead of bought: <strong>{counts.replacedPurchases}</strong></p>
          <p className="counter-sub">Total items reused across all completed transfers: {counts.totalReused}</p>
        </section>

        {/* Forms */}
        <div className="exchange-forms">
          <ListingForm key={prefillKey} kind="need" note={needNote}
            initial={prefill ? { item: prefill.item, quantity: prefill.quantity } : undefined}
            onSubmit={(form) => postListing('need', form)} />
          <ListingForm kind="spare" onSubmit={(form) => postListing('spare', form)} />
        </div>

        {/* Needs with their matches */}
        <section className="exchange-section" aria-labelledby="matches-title">
          <h2 id="matches-title">Open needs and nearby matches</h2>
          {openNeeds.length === 0 && <p className="empty">No open needs. Post one above to see matching spares.</p>}
          {openNeeds.map((need) => {
            const stillNeeded = remainingNeed(need, state.matches)
            const candidates = findMatches(need, state.spares, state.matches)
            return (
              <article key={need.id} className="need-card">
                <header>
                  <h3>{need.school}</h3>
                  <p>
                    Still needs <strong>{stillNeeded}</strong> {itemLabel(need.item).toLowerCase()}
                    {need.quantity > stillNeeded && ` (${need.quantity - stillNeeded} reserved)`} · {need.location.label}
                    {need.acceptsRepair && ' · accepts items that need repair'}
                  </p>
                </header>
                {stillNeeded <= 0 ? (
                  <p className="empty">Fully reserved by pending matches.</p>
                ) : candidates.length === 0 ? (
                  <p className="empty">No matching spare items yet{need.acceptsRepair ? '' : ' (items that need repair are excluded)'}.</p>
                ) : (
                  <ul className="match-list">
                    {candidates.map((candidate) => (
                      <li key={candidate.spare.id}>
                        <div>
                          <p className="match-donor">{candidate.spare.donor}</p>
                          <p className="match-meta">
                            {itemLabel(candidate.spare.item)} · {conditionLabel(candidate.spare.condition)} · {candidate.available} available · {candidate.spare.location.label}
                          </p>
                        </div>
                        <span className="match-distance">{km(candidate.distance)}</span>
                        <button type="button" className="panel-btn" onClick={() => setConfirm({ type: 'connect', need, candidate })}>
                          <ArrowRightLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                          Connect ({candidate.offered})
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )
          })}
        </section>

        {/* Pending matches */}
        <section className="exchange-section" aria-labelledby="pending-title">
          <h2 id="pending-title">Pending matches</h2>
          {pending.length === 0 && <p className="empty">No pending matches. Use Connect on a match above.</p>}
          <ul className="match-list">
            {pending.map((match) => (
              <li key={match.id}>
                <div>
                  <p className="match-donor">{match.quantity} {itemLabel(sparesById.get(match.spareId)?.item).toLowerCase()} reserved</p>
                  <p className="match-meta">From {sparesById.get(match.spareId)?.donor} to {needsById.get(match.needId)?.school}</p>
                </div>
                <span />
                <div className="match-actions">
                  <button type="button" className="panel-btn is-primary" onClick={() => setConfirm({ type: 'complete', match })}>
                    <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                    Mark transferred
                  </button>
                  <button type="button" className="panel-btn" onClick={() => cancel(match)}>
                    <X size={15} strokeWidth={1.5} aria-hidden="true" />
                    Cancel
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Spare listings and completed transfers */}
        <div className="exchange-columns">
          <section className="exchange-section" aria-labelledby="spares-title">
            <h2 id="spares-title">Spare listings</h2>
            {state.spares.length === 0 && <p className="empty">No spare items listed.</p>}
            <ul className="plain-list">
              {state.spares.map((spare) => (
                <li key={spare.id}>
                  <span>{spare.donor}</span>
                  <span className="match-meta">
                    {availableStock(spare, state.matches)} {itemLabel(spare.item).toLowerCase()} available
                    {spare.quantity > availableStock(spare, state.matches) && ` (${spare.quantity - availableStock(spare, state.matches)} reserved)`}
                    {' · '}{conditionLabel(spare.condition)} · {spare.location.label}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="exchange-section" aria-labelledby="done-title">
            <h2 id="done-title">Completed transfers</h2>
            {completed.length === 0 && <p className="empty">No completed transfers yet.</p>}
            <ul className="plain-list">
              {completed.map((match) => (
                <li key={match.id}>
                  <span>{match.quantity} {itemLabel(sparesById.get(match.spareId)?.item).toLowerCase()}</span>
                  <span className="match-meta">
                    {sparesById.get(match.spareId)?.donor} → {needsById.get(match.needId)?.school} · {match.replacedPurchase ? 'replaced a planned purchase' : 'did not replace a purchase'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {confirm?.type === 'connect' && (
        <ConfirmDialog title="Connect these listings?" onCancel={() => setConfirm(null)}
          actions={[{ label: `Reserve ${confirm.candidate.offered}`, primary: true, onClick: confirmConnect }]}>
          <p>
            Reserve <strong>{confirm.candidate.offered} {itemLabel(confirm.need.item).toLowerCase()}</strong> from {confirm.candidate.spare.donor} for {confirm.need.school} ({km(confirm.candidate.distance)}).
          </p>
          <p className="panel-note">This creates a pending match. Demo mode sends no external messages.</p>
        </ConfirmDialog>
      )}
      {confirm?.type === 'complete' && (
        <ConfirmDialog title="Did this replace a planned purchase?" onCancel={() => setConfirm(null)}
          actions={[
            { label: 'No', onClick: () => finishTransfer(false) },
            { label: 'Yes', primary: true, onClick: () => finishTransfer(true) },
          ]}>
          <p>Marking {confirm.match.quantity} items as transferred updates the stock, the need and the reuse counter once.</p>
        </ConfirmDialog>
      )}
    </main>
  )
}
