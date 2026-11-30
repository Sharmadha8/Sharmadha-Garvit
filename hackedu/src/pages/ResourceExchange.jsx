// Exchange (#/exchange): "Reuse first: get materials from nearby schools instead of buying new."
// Top: search radius around your place, and the reuse counters.
// Two big buttons: "I need" / "I have spare" → post → nearby matches → Request / Offer.
// Below: tabs "My listings" and "Requests" (accept, decline, mark as given).
// #/exchange?need=learning-kits&qty=4 opens "I need" prefilled (from the Tracker or a report).
import { useEffect, useMemo, useState } from 'react'
import { HandHeart, PackagePlus, Recycle } from 'lucide-react'
import { db } from '../firebase'
import { useAuth } from '../auth/authContext'
import { friendlyError } from '../auth/friendlyErrors'
import { itemFromSlug, itemLabel, MAX_SEARCH_MILES } from '../exchange/config'
import { findNearby } from '../exchange/geoSearch'
import { needFitsSpare, spareFitsNeed } from '../exchange/matching'
import { acceptRequest, closeListing, createListing, createRequest, isExchangeError, markGiven, releaseRequest } from '../exchange/exchangeApi'
import { watchMyListings, watchRequests, watchStats } from '../exchange/live'
import { OFFLINE_WRITE_MESSAGE, settleWithin } from '../exchange/offline'
import { RADIUS_OPTIONS } from '../profile/options'
import ListingForm from '../components/exchange/ListingForm'
import ResultsList from '../components/exchange/ResultsList'
import MyListings from '../components/exchange/MyListings'
import RequestsList from '../components/exchange/RequestsList'
import RequestDialog from '../components/exchange/RequestDialog'
import ConfirmDialog from '../components/ConfirmDialog'

const describe = (error) => (isExchangeError(error) ? error.message : friendlyError(error))

// Prefill from the URL, e.g. ?need=learning-kits&qty=4 → { type: 'need', item, quantity }.
function prefillFrom(params) {
  const item = itemFromSlug(params.get('need'))
  if (!item) return null
  const qty = Number(params.get('qty'))
  return { type: 'need', item, quantity: Number.isInteger(qty) && qty > 0 ? String(qty) : '' }
}

// "N schools within X miles need [item]": open needs nearby, grouped by item (most schools first).
function topNeed(needs, myUid) {
  const schoolsByItem = new Map()
  for (const need of needs) {
    if (need.ownerUid === myUid) continue
    if (!schoolsByItem.has(need.item)) schoolsByItem.set(need.item, new Set())
    schoolsByItem.get(need.item).add(need.ownerUid)
  }
  const [item, owners] = [...schoolsByItem.entries()].sort((a, b) => b[1].size - a[1].size)[0] ?? []
  return item ? { item, schools: owners.size } : null
}

export default function ResourceExchange({ params }) {
  const { user, profile, isDemo } = useAuth()
  const home = useMemo(() => ({ lat: profile.private.lat, lng: profile.private.lng, label: profile.locationLabel }), [profile])
  const [radius, setRadius] = useState(profile.radiusMiles ?? 25)
  const [prefill] = useState(() => prefillFrom(params))
  const [form, setForm] = useState(() => prefill?.type ?? null) // 'need' | 'spare' | null
  const [formInitial, setFormInitial] = useState(prefill)
  const [posting, setPosting] = useState(false)
  const [search, setSearch] = useState(null) // { listing, radius, results, loading, error }
  const [tab, setTab] = useState('listings')
  const [myListings, setMyListings] = useState([])
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] })
  const [stats, setStats] = useState(undefined) // undefined = loading, null = unavailable
  const [donorPrompt, setDonorPrompt] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null) // { text, tone }
  const [loadError, setLoadError] = useState(null)

  useEffect(() => watchMyListings(user.uid, setMyListings, setLoadError), [user.uid])
  useEffect(() => watchRequests(user.uid, setRequests, setLoadError), [user.uid])
  useEffect(() => watchStats(setStats, () => setStats(null)), [])

  // "N schools within X miles need [item]": what schools nearby need most (a prompt for donors).
  useEffect(() => {
    let cancelled = false
    findNearby(db, { center: home, radiusMiles: radius, type: 'need' })
      .then((needs) => { if (!cancelled) setDonorPrompt(topNeed(needs, user.uid)) })
      .catch(() => { if (!cancelled) setDonorPrompt(null) })
    return () => { cancelled = true }
  }, [home, radius, user.uid])

  // Search around me for listings that fit `listing` (spares for a need, needs for a spare).
  async function runSearch(listing, miles) {
    setSearch({ listing, radius: miles, results: [], loading: true, error: null })
    try {
      const lookingFor = listing.type === 'need' ? 'spare' : 'need'
      const found = await findNearby(db, { center: home, radiusMiles: miles, type: lookingFor, item: listing.item })
      const fits = found.filter((other) => (lookingFor === 'spare' ? spareFitsNeed(other, listing, user.uid) : needFitsSpare(other, listing, user.uid)))
      setSearch({ listing, radius: miles, results: fits, loading: false, error: null })
    } catch (error) {
      setSearch({ listing, radius: miles, results: [], loading: false, error: friendlyError(error) })
    }
  }

  // Keep the active search's listing up to date (its reserved count changes after a request).
  const activeListing = search ? myListings.find((l) => l.id === search.listing.id) ?? search.listing : null

  async function post(values) {
    setPosting(true)
    setNotice(null)
    try {
      const outcome = await settleWithin(createListing({ user, profile, home, type: form, form: values }))
      if (outcome.timedOut) {
        setNotice({ text: OFFLINE_WRITE_MESSAGE, tone: 'warn' })
      } else {
        setForm(null)
        setFormInitial(null)
        window.history.replaceState(null, '', '#/exchange') // don't prefill again on refresh
        await runSearch(outcome.value, radius)
      }
    } catch (error) {
      setNotice({ text: describe(error), tone: 'error' })
    }
    setPosting(false)
  }

  // Every action reports success or a friendly error; never fails silently.
  async function act(task, success) {
    setBusy(true)
    try {
      await task()
      setDialog(null)
      setNotice({ text: success, tone: 'ok' })
      return true
    } catch (error) {
      setNotice({ text: describe(error), tone: 'error' })
      setDialog(null)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function sendRequest({ quantity, message, fromContact }) {
    const { mine, theirs } = dialog
    let autoAccepted = false
    const ok = await act(async () => {
      const result = await createRequest({ myListingId: mine.id, theirListingId: theirs.id, quantity, message, fromContact, uid: user.uid })
      autoAccepted = result.autoAccepted
    }, 'Request sent.')
    if (ok) {
      setNotice({ text: autoAccepted ? `${theirs.ownerOrg} is a demo donor, so it was accepted straight away. See Requests.` : `Sent to ${theirs.ownerOrg}. The items are held for you until they answer.`, tone: 'ok' })
      setTab('requests')
      runSearch(activeListing ?? mine, search?.radius ?? radius)
    }
  }

  const openForm = (type, initial = null) => { setForm(type); setFormInitial(initial); setSearch(null); setNotice(null) }
  const pendingIncoming = requests.incoming.filter((r) => r.status === 'pending').length
  const toHandOver = [...requests.incoming, ...requests.outgoing].filter((r) => r.status === 'accepted').length

  return (
    <main className="tracker-page exchange-page">
      <header className="tracker-header">
        <p className="panel-tag">Exchange</p>
        <h1>Reuse first: get materials from nearby schools instead of buying new.</h1>
      </header>

      <div className="exchange-bar report-glass">
        <label className="radius-control">
          Within
          <select value={radius} onChange={(event) => { setRadius(Number(event.target.value)); setSearch(null) }} aria-label="Search radius in miles">
            {RADIUS_OPTIONS.map((miles) => <option key={miles} value={miles}>{miles}</option>)}
          </select>
          miles of <strong>{home.label}</strong>
          {isDemo && <span className="demo-badge">Demo data</span>}
        </label>
        <p className="reuse-counter" aria-live="polite">
          <Recycle size={16} strokeWidth={1.5} aria-hidden="true" />
          {stats ? <><strong>{stats.itemsReusedTotal}</strong> items reused · <strong>{stats.itemsReusedInsteadOfBought}</strong> instead of buying new</> : stats === null ? 'Counter unavailable right now' : 'Loading the reuse counter…'}
        </p>
      </div>

      <div className="exchange-choices">
        <button type="button" className={form === 'need' ? 'exchange-choice is-active' : 'exchange-choice'} onClick={() => openForm('need')} aria-expanded={form === 'need'}>
          <PackagePlus size={24} strokeWidth={1.5} aria-hidden="true" /><span><strong>I need</strong><small>Find spare materials nearby</small></span>
        </button>
        <button type="button" className={form === 'spare' ? 'exchange-choice is-active' : 'exchange-choice'} onClick={() => openForm('spare')} aria-expanded={form === 'spare'}>
          <HandHeart size={24} strokeWidth={1.5} aria-hidden="true" /><span><strong>I have spare</strong><small>Give to schools that need it</small></span>
        </button>
      </div>

      {donorPrompt && !form && !search && (
        <p className="donor-prompt">
          <strong>{donorPrompt.schools} school{donorPrompt.schools === 1 ? '' : 's'}</strong> within {radius} miles need {itemLabel(donorPrompt.item).toLowerCase()}.{' '}
          <button type="button" className="link-btn" onClick={() => openForm('spare', { item: donorPrompt.item })}>I have some to give</button>
        </p>
      )}

      {notice && <p className={`tracker-notice is-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>{notice.text}</p>}
      {loadError && <p className="auth-error" role="alert">{friendlyError(loadError)}</p>}

      {form && (
        <ListingForm key={`${form}-${formInitial?.item ?? ''}-${formInitial?.quantity ?? ''}`} type={form} initial={formInitial} placeLabel={home.label}
          busy={posting} onSubmit={post} onCancel={() => { setForm(null); setFormInitial(null) }} />
      )}

      {search && (
        <ResultsList myListing={activeListing} results={search.results} radiusMiles={search.radius} loading={search.loading} error={search.error}
          onRequest={(theirs) => setDialog({ kind: 'request', mine: activeListing, theirs })}
          onWiden={() => runSearch(activeListing, Math.min(search.radius * 2, MAX_SEARCH_MILES))} />
      )}

      <div className="exchange-tabs" role="tablist" aria-label="Your exchange">
        <button type="button" role="tab" id="tab-listings" aria-selected={tab === 'listings'} aria-controls="panel-listings" onClick={() => setTab('listings')}>
          My listings <span className="count-pill is-quiet">{myListings.filter((l) => l.status === 'open').length}</span>
        </button>
        <button type="button" role="tab" id="tab-requests" aria-selected={tab === 'requests'} aria-controls="panel-requests" onClick={() => setTab('requests')}>
          Requests {(pendingIncoming + toHandOver) > 0 && <span className="count-pill" aria-label={`${pendingIncoming + toHandOver} need your attention`}>{pendingIncoming + toHandOver}</span>}
        </button>
      </div>
      <section id="panel-listings" role="tabpanel" aria-labelledby="tab-listings" hidden={tab !== 'listings'}>
        <MyListings listings={myListings}
          onFindMatches={(listing) => { setForm(null); runSearch(listing, radius) }}
          onClose={(listing) => setDialog({ kind: 'close', listing })} />
      </section>
      <section id="panel-requests" role="tabpanel" aria-labelledby="tab-requests" hidden={tab !== 'requests'}>
        <RequestsList incoming={requests.incoming} outgoing={requests.outgoing}
          onAccept={(request) => setDialog({ kind: 'accept', request, contact: profile.private.contactNote ?? '' })}
          onDecline={(request) => setDialog({ kind: 'decline', request })}
          onCancel={(request) => setDialog({ kind: 'cancel', request })}
          onGiven={(request) => setDialog({ kind: 'given', request })} />
      </section>

      {dialog?.kind === 'request' && (
        <RequestDialog mine={dialog.mine} theirs={dialog.theirs} myOrg={profile.orgName} contactNote={profile.private.contactNote}
          busy={busy} onSend={sendRequest} onCancel={() => setDialog(null)} />
      )}
      {dialog?.kind === 'accept' && (
        <ConfirmDialog title={`Accept ${dialog.request.fromOrg}'s request?`} onCancel={() => setDialog(null)}
          actions={[{ label: 'Accept', primary: true, onClick: () => act(() => acceptRequest(dialog.request.id, dialog.contact, user.uid), 'Accepted. You can now see each other’s contact notes.') }]}>
          <p>{dialog.request.quantity} {itemLabel(dialog.request.item).toLowerCase()} stay held until you mark them as given.</p>
          <div className="form-field">
            <label htmlFor="accept-contact">Your contact note</label>
            <input id="accept-contact" maxLength={300} value={dialog.contact} onChange={(event) => setDialog({ ...dialog, contact: event.target.value })}
              placeholder="e.g. Collect from the office, weekday mornings" />
          </div>
        </ConfirmDialog>
      )}
      {(dialog?.kind === 'decline' || dialog?.kind === 'cancel') && (
        <ConfirmDialog title={dialog.kind === 'decline' ? 'Decline this request?' : 'Cancel this request?'} onCancel={() => setDialog(null)}
          actions={[{ label: dialog.kind === 'decline' ? 'Decline' : 'Cancel request', primary: true,
            onClick: () => act(() => releaseRequest(dialog.request.id, dialog.kind === 'decline' ? 'declined' : 'cancelled', user.uid), 'Done. The held items are available again.') }]}>
          <p>The {dialog.request.quantity} held items become available to others again.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'given' && (
        <ConfirmDialog title="Did this replace a planned purchase?" onCancel={() => setDialog(null)}
          actions={[
            { label: 'No', onClick: () => act(() => markGiven(dialog.request.id, false, user.uid), 'Marked as given. Thank you for reusing!') },
            { label: 'Yes, we would have bought these', primary: true, onClick: () => act(() => markGiven(dialog.request.id, true, user.uid), 'Marked as given. Thank you for reusing instead of buying new!') },
          ]}>
          <p>Marking {dialog.request.quantity} {itemLabel(dialog.request.item).toLowerCase()} as given updates both listings and the reuse counter. This can only be done once.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'close' && (
        <ConfirmDialog title="Close this listing?" onCancel={() => setDialog(null)}
          actions={[{ label: 'Close listing', primary: true, onClick: () => act(() => closeListing(dialog.listing), 'Listing closed.') }]}>
          <p>It stops appearing in searches. You can post a new one any time.</p>
        </ConfirmDialog>
      )}
    </main>
  )
}
