// Resource Exchange (#/exchange), on Firestore. Signed-in users with a profile only (see App).
// Post a need or spare → see matching listings within your radius → contact or request/offer
// → mark the transfer done. Logic lives in src/exchange/*.js; this page holds state and UI.
import { useEffect, useRef, useState } from 'react'
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { itemFromSlug, itemLabel } from '../exchange/config'
import { findNearby } from '../exchange/geoSearch'
import { availableQuantity, needFitsSpare, offerQuantity, remainingNeed, spareFitsNeed } from '../exchange/matching'
import { cancelMatch, closeListing, completeMatch, createListing, createMatch, isExchangeError } from '../exchange/exchangeApi'
import { startConversation } from '../messages/messagesApi'
import { OFFLINE_WRITE_MESSAGE, settleWithin } from '../exchange/offline'
import { RADIUS_OPTIONS } from '../profile/options'
import ListingForm from '../components/exchange/ListingForm'
import ResultsList from '../components/exchange/ResultsList'
import MyListings from '../components/exchange/MyListings'
import MatchesList from '../components/exchange/MatchesList'
import ContactDialog from '../components/exchange/ContactDialog'
import ConfirmDialog from '../components/exchange/ConfirmDialog'

const TABS = [
  { id: 'need', label: 'I need' },
  { id: 'spare', label: 'I have spare' },
  { id: 'mine', label: 'My listings' },
  { id: 'matches', label: 'Matches' },
]
const showError = (error) => (isExchangeError(error) ? error.message : friendlyError(error))

// "I need" prefill from the URL: ?need=<item slug>&qty=<whole number>. Bad values are ignored.
function prefillFromParams(params) {
  const item = itemFromSlug(params?.get('need'))
  if (!item) return null
  const qty = params.get('qty')
  return { item, quantity: /^\d+$/.test(qty ?? '') && Number(qty) > 0 ? qty : '' }
}

export default function ResourceExchange({ params }) {
  const { user, profile } = useAuth()
  const uid = user.uid
  const prefill = prefillFromParams(params)
  const homeLocation = { lat: profile.private.lat, lng: profile.private.lng, label: profile.locationLabel }

  const [tab, setTab] = useState('need')
  const [radius, setRadius] = useState(profile.radiusMiles ?? 25)
  const [stats, setStats] = useState(null)
  const [hasDemoData, setHasDemoData] = useState(false)
  const [search, setSearch] = useState(null) // { listing, center, radius, results, loading, error }
  const [posting, setPosting] = useState(false)
  const [dialog, setDialog] = useState(null) // { type: 'contact' | 'connect' | 'complete' | 'cancel', ... }
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null) // { text, link?, linkLabel? }
  const toastTimer = useRef(null)

  // Live reuse counter and the "Demo data" badge.
  useEffect(() => {
    const stopStats = onSnapshot(doc(db, 'stats', 'global'), (snap) => setStats(snap.exists() ? snap.data() : null), () => setStats(null))
    const stopDemo = onSnapshot(query(collection(db, 'listings'), where('demo', '==', true), limit(1)),
      (snap) => setHasDemoData(!snap.empty), () => setHasDemoData(false))
    return () => { stopStats(); stopDemo() }
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  function notify(text, link, linkLabel) {
    setToast({ text, link, linkLabel })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 6000)
  }

  // ---------- Search ----------
  async function runSearch(listing, center, radiusMiles) {
    setSearch({ listing, center, radius: radiusMiles, results: [], loading: true, error: null })
    try {
      const type = listing.type === 'need' ? 'spare' : 'need'
      const found = await findNearby(db, { center, radiusMiles, type, item: listing.item })
      const fits = found.filter((other) => (type === 'spare' ? spareFitsNeed(other, listing, uid) : needFitsSpare(other, listing, uid)))
      setSearch({ listing, center, radius: radiusMiles, results: fits, loading: false, error: null })
    } catch (error) {
      setSearch({ listing, center, radius: radiusMiles, results: [], loading: false, error: friendlyError(error) })
    }
  }

  function changeRadius(miles) {
    setRadius(miles)
    if (search) runSearch(search.listing, search.center, miles)
  }

  // ---------- Posting ----------
  async function post(type, form) {
    setPosting(true)
    try {
      const result = await settleWithin(createListing({ user, profile, type, form }))
      if (result.timedOut) {
        notify(`Your listing isn’t posted yet. ${OFFLINE_WRITE_MESSAGE}`)
        return
      }
      const listing = result.value
      notify(`Posted: ${type === 'need' ? 'need for' : 'spare'} ${listing.quantity} ${itemLabel(listing.item).toLowerCase()}.`)
      // Search from the exact place chosen in the form (the saved listing uses a rounded copy).
      runSearch(listing, form.location, radius)
    } catch (error) {
      notify(showError(error))
    } finally {
      setPosting(false)
    }
  }

  function findMatchesFor(listing) {
    setTab(listing.type)
    runSearch(listing, { lat: listing.lat, lng: listing.lng }, radius)
  }

  // ---------- Dialog actions ----------
  const pair = (other) => (search.listing.type === 'need'
    ? { need: search.listing, spare: other }
    : { need: other, spare: search.listing })

  function contactText(other) {
    const mine = search.listing
    const item = itemLabel(mine.item).toLowerCase()
    return mine.type === 'need'
      ? `Hi, we're ${profile.orgName} and need ${remainingNeed(mine)} ${item}. Could we arrange a pickup?`
      : `Hi, we're ${profile.orgName} and have ${availableQuantity(mine)} spare ${item}. Would they help ${other.ownerOrg}?`
  }

  async function sendContact(text) {
    setBusy(true)
    try {
      const { need, spare } = pair(dialog.listing)
      const id = await startConversation({ me: uid, myOrg: profile.orgName, listing: dialog.listing, needId: need.id, spareId: spare.id, text })
      setDialog(null)
      notify(`Message sent to ${dialog.listing.ownerOrg}.`, `#/messages?c=${encodeURIComponent(id)}`, 'Open conversation')
    } catch (error) {
      notify(showError(error))
    }
    setBusy(false)
  }

  async function confirmConnect() {
    setBusy(true)
    try {
      const { need, spare } = pair(dialog.listing)
      const match = await createMatch({ needId: need.id, spareId: spare.id, uid })
      setDialog(null)
      notify(`Reserved ${match.quantity} ${itemLabel(match.item).toLowerCase()}. Mark it transferred in Matches after the handover.`)
      runSearch(search.listing, search.center, search.radius)
    } catch (error) {
      setDialog(null)
      notify(showError(error))
    }
    setBusy(false)
  }

  async function finishTransfer(replacedPurchase) {
    setBusy(true)
    try {
      await completeMatch(dialog.match.id, replacedPurchase)
      notify('Transfer recorded. Quantities and the reuse counter are updated.')
    } catch (error) {
      notify(showError(error))
    }
    setDialog(null)
    setBusy(false)
  }

  async function confirmCancel() {
    setBusy(true)
    try {
      await cancelMatch(dialog.match.id)
      notify('Match cancelled. The items are available again.')
    } catch (error) {
      notify(showError(error))
    }
    setDialog(null)
    setBusy(false)
  }

  async function close(listing) {
    try {
      await closeListing(listing)
      notify('Listing closed.')
    } catch (error) {
      notify(showError(error))
    }
  }

  const searchForTab = search && search.listing.type === tab ? search : null
  const needNote = prefill && `Prefilled from the country report: ${prefill.quantity ? prefill.quantity + ' ' : ''}${itemLabel(prefill.item).toLowerCase()}.`

  return (
    <main className="exchange-page">
      <div className="exchange-inner">
        <header className="exchange-header">
          <div>
            {hasDemoData && <span className="demo-badge">Demo data</span>}
            <h1>Reuse first: find spare materials near you before buying new.</h1>
          </div>
        </header>

        <section className="exchange-topbar" aria-label="Search area and reuse counter">
          <p className="search-area">
            Searching within{' '}
            <label className="visually-hidden" htmlFor="exchange-radius">Search radius in miles</label>
            <select id="exchange-radius" value={radius} onChange={(event) => changeRadius(Number(event.target.value))}>
              {[...new Set([...RADIUS_OPTIONS, radius])].sort((a, b) => a - b).map((miles) => <option key={miles} value={miles}>{miles}</option>)}
            </select>
            {' '}miles of <strong>{profile.locationLabel}</strong> · <a href="#/profile">Change location</a>
          </p>
          <div className="reuse-counter">
            <p className="counter-main">Items reused instead of bought: <strong>{stats?.itemsReusedInsteadOfBought ?? 0}</strong></p>
            <p className="counter-sub">Total items reused: {stats?.itemsReusedTotal ?? 0}</p>
          </div>
        </section>

        <p className="toast" role="status" aria-live="polite">
          {toast?.text}{toast?.link && <> <a href={toast.link}>{toast.linkLabel}</a></>}
        </p>

        <div className="exchange-tabs" role="tablist" aria-label="Exchange sections">
          {TABS.map((item) => (
            <button key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-selected={tab === item.id}
              aria-controls={`tabpanel-${item.id}`} className={tab === item.id ? 'exchange-tab is-active' : 'exchange-tab'}
              onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`} className="exchange-tabpanel">
          {(tab === 'need' || tab === 'spare') && (
            <>
              <ListingForm key={`${tab}-${params?.toString() ?? ''}`} type={tab} defaultLocation={homeLocation} busy={posting}
                note={tab === 'need' ? needNote : null}
                initial={tab === 'need' && prefill ? { item: prefill.item, quantity: prefill.quantity } : undefined}
                onSubmit={(form) => post(tab, form)} />
              {searchForTab && (
                <ResultsList myListing={searchForTab.listing} results={searchForTab.results} radiusMiles={searchForTab.radius}
                  loading={searchForTab.loading} error={searchForTab.error}
                  onContact={(listing) => setDialog({ type: 'contact', listing })}
                  onConnect={(listing) => setDialog({ type: 'connect', listing })}
                  onWiden={() => {
                    // Widening also updates the radius in the top bar, so later searches use it too.
                    const wider = searchForTab.radius * 2
                    setRadius(wider)
                    runSearch(searchForTab.listing, searchForTab.center, wider)
                  }} />
              )}
            </>
          )}
          {tab === 'mine' && <MyListings uid={uid} onFindMatches={findMatchesFor} onClose={close} />}
          {tab === 'matches' && (
            <MatchesList uid={uid} myOrg={profile.orgName}
              onComplete={(match) => setDialog({ type: 'complete', match })}
              onCancel={(match) => setDialog({ type: 'cancel', match })} />
          )}
        </div>
      </div>

      {dialog?.type === 'contact' && (
        <ContactDialog listing={dialog.listing} defaultText={contactText(dialog.listing)} busy={busy}
          onSend={sendContact} onCancel={() => setDialog(null)} />
      )}
      {dialog?.type === 'connect' && (() => {
        const { need, spare } = pair(dialog.listing)
        const quantity = offerQuantity(need, spare)
        return (
          <ConfirmDialog title={search.listing.type === 'need' ? 'Request these items?' : 'Offer your items?'} onCancel={() => setDialog(null)}
            actions={[{ label: busy ? 'Reserving…' : `Reserve ${quantity}`, primary: true, onClick: confirmConnect }]}>
            <p>Reserve <strong>{quantity} {itemLabel(need.item).toLowerCase()}</strong> from {spare.ownerOrg} for {need.ownerOrg}.</p>
            <p className="panel-note">This creates a pending match and holds the items until either side marks it transferred or cancels.</p>
          </ConfirmDialog>
        )
      })()}
      {dialog?.type === 'complete' && (
        <ConfirmDialog title="Did this replace a planned purchase?" onCancel={() => setDialog(null)}
          actions={[
            { label: 'No', onClick: () => finishTransfer(false) },
            { label: 'Yes', primary: true, onClick: () => finishTransfer(true) },
          ]}>
          <p>Marking {dialog.match.quantity} {itemLabel(dialog.match.item).toLowerCase()} as transferred updates both listings and the reuse counter once.</p>
        </ConfirmDialog>
      )}
      {dialog?.type === 'cancel' && (
        <ConfirmDialog title="Cancel this match?" onCancel={() => setDialog(null)}
          actions={[{ label: 'Cancel match', primary: true, onClick: confirmCancel }]}>
          <p>The {dialog.match.quantity} reserved {itemLabel(dialog.match.item).toLowerCase()} become available again.</p>
        </ConfirmDialog>
      )}
    </main>
  )
}
