// My listings (passed in live from the page). Each open one can search for matches again,
// or be closed when nothing is reserved.
import { conditionLabel, itemLabel } from '../../exchange/config'

const STATUS = { open: 'Open', fulfilled: 'Fulfilled', closed: 'Closed' }

export default function MyListings({ listings, onFindMatches, onClose }){
  if(!listings.length) {
    return <p className="summary-empty">You haven’t posted anything yet. Use “I need” or “I have spare”.</p>
  }

  return (
    <ul className="match-list">
      {listings.map((listing) => (
        <li key={listing.id} className="match-card report-glass">
          <div className="match-main">
            <p className="match-org">
              {listing.type === 'need' ? 'Need' : 'Spare'}: {listing.quantity} {itemLabel(listing.item).toLowerCase()}
              <span className={`status-pill is-${listing.status}`}>{STATUS[listing.status]}</span>
            </p>
            <p className="match-meta">
              {listing.quantityReserved > 0 && `${listing.quantityReserved} held by requests · `}
              {listing.type === 'spare' ? conditionLabel(listing.condition) : listing.acceptsNeedsRepair ? 'Accepts repairs' : 'No repairs'}
              {' · '}{listing.locationLabel}
            </p>
          </div>
          {listing.status === 'open' ? (
            <div className="panel-actions">
              <button type="button" className="panel-btn" onClick={() => onFindMatches(listing)}>Find matches</button>
              <button type="button" className="panel-btn" onClick={() => onClose(listing)} disabled={listing.quantityReserved > 0}
                title={listing.quantityReserved > 0 ? 'Finish or cancel its requests first' : undefined}>Close</button>
            </div>
          ) : <span />}
        </li>
      ))}
    </ul>
  )
}
