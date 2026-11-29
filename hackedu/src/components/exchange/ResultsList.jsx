// Nearby matches for one of my listings. Each card: item, organisation, place, condition,
// available quantity and a rounded distance, with Contact and Connect buttons.
import { ArrowRightLeft, MessageSquare, Expand } from 'lucide-react'
import { conditionLabel, itemLabel } from '../../exchange/config'
import { availableQuantity, remainingNeed, roundedMiles } from '../../exchange/matching'

export default function ResultsList({ myListing, results, radiusMiles, loading, error, onContact, onConnect, onWiden }) {
  const lookingFor = myListing.type === 'need' ? 'spare' : 'need'
  const item = itemLabel(myListing.item).toLowerCase()

  return (
    <section className="exchange-section" aria-labelledby="results-title" aria-live="polite">
      <h2 id="results-title">
        {lookingFor === 'spare' ? `Spare ${item}` : `Schools needing ${item}`} within {radiusMiles} miles
      </h2>
      {loading && <p className="empty" role="status">Searching nearby…</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}

      {!loading && !error && results.length === 0 && (
        <div className="empty-state">
          <p><strong>Nothing within {radiusMiles} miles yet.</strong></p>
          <p className="empty">
            {lookingFor === 'spare'
              ? 'Your need is posted, so donors nearby can find you.'
              : 'Your spare items are posted, so schools nearby can find them.'}
          </p>
          <button type="button" className="panel-btn" onClick={onWiden}>
            <Expand size={15} strokeWidth={1.5} aria-hidden="true" /> Search 2× wider ({radiusMiles * 2} miles)
          </button>
        </div>
      )}

      {!loading && results.length > 0 && (
        <ul className="match-list result-list">
          {results.map((listing) => {
            const quantity = listing.type === 'spare' ? availableQuantity(listing) : remainingNeed(listing)
            return (
              <li key={listing.id}>
                <div>
                  <p className="match-donor">{listing.ownerOrg}</p>
                  <p className="match-meta">
                    {itemLabel(listing.item)} · {listing.type === 'spare' ? `${quantity} available · ${conditionLabel(listing.condition)}` : `needs ${quantity}${listing.acceptsNeedsRepair ? ' · accepts repairs' : ''}`}
                    {' · '}{listing.locationLabel}
                  </p>
                  {listing.details && <p className="match-meta">“{listing.details}”</p>}
                </div>
                <span className="match-distance">{roundedMiles(listing.distanceMiles)}</span>
                <div className="match-actions">
                  <button type="button" className="panel-btn" onClick={() => onContact(listing)}>
                    <MessageSquare size={15} strokeWidth={1.5} aria-hidden="true" /> Contact
                  </button>
                  <button type="button" className="panel-btn is-primary" onClick={() => onConnect(listing)}>
                    <ArrowRightLeft size={15} strokeWidth={1.5} aria-hidden="true" /> {lookingFor === 'spare' ? 'Request' : 'Offer'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
