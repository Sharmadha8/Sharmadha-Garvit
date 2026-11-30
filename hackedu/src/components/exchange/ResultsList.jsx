// Nearby matches for one of my listings, nearest first. Each card: organisation, place, condition,
// how many are available (or needed) and a rounded distance, with one button: Request / Offer.
import { ArrowRightLeft, Expand } from 'lucide-react'
import { conditionLabel, itemLabel, MAX_SEARCH_MILES } from '../../exchange/config'
import { availableQuantity, remainingNeed, roundedMiles } from '../../exchange/matching'

export default function ResultsList({ myListing, results, radiusMiles, loading, error, onRequest, onWiden }) {
  const lookingFor = myListing.type === 'need' ? 'spare' : 'need'
  const item = itemLabel(myListing.item).toLowerCase()

  return (
    <section className="exchange-section" aria-labelledby="results-title" aria-live="polite">
      <h2 id="results-title">
        {lookingFor === 'spare' ? `Spare ${item}` : `Schools needing ${item}`} within {radiusMiles} miles
      </h2>
      {loading && <p className="summary-empty" role="status">Searching nearby…</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}

      {!loading && !error && results.length === 0 && (
        <div className="empty-state report-glass">
          <p><strong>Nothing within {radiusMiles} miles yet.</strong></p>
          <p className="summary-empty">
            {lookingFor === 'spare' ? 'Your request is posted so donors can find you.' : 'Your spare items are posted so schools can find them.'}
          </p>
          {radiusMiles < MAX_SEARCH_MILES && (
            <button type="button" className="panel-btn" onClick={onWiden}>
              <Expand size={15} strokeWidth={1.5} aria-hidden="true" /> Search 2× wider ({radiusMiles * 2} miles)
            </button>
          )}
        </div>
      )}

      {!loading && results.length > 0 && (
        <ul className="match-list">
          {results.map((listing) => {
            const quantity = listing.type === 'spare' ? availableQuantity(listing) : remainingNeed(listing)
            return (
              <li key={listing.id} className="match-card report-glass">
                <div className="match-main">
                  <p className="match-org">{listing.ownerOrg} {listing.isDemo && <span className="demo-badge">Demo data</span>}</p>
                  <p className="match-meta">
                    {listing.type === 'spare'
                      ? <><strong>{quantity} available</strong> · {conditionLabel(listing.condition)}</>
                      : <><strong>Needs {quantity}</strong>{listing.acceptsNeedsRepair ? ' · accepts repairs' : ''}</>}
                    {' · '}{listing.locationLabel}
                  </p>
                  {listing.details && <p className="match-meta">“{listing.details}”</p>}
                </div>
                <span className="match-distance">{roundedMiles(listing.distanceMiles)}</span>
                <button type="button" className="panel-btn is-primary" onClick={() => onRequest(listing)}>
                  <ArrowRightLeft size={15} strokeWidth={1.5} aria-hidden="true" /> {lookingFor === 'spare' ? 'Request' : 'Offer'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
