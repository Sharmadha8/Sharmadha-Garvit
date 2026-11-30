// Firestore operations for the Exchange: listings, contact requests and the reuse counter.
// Request, accept, decline/cancel and "given" run in transactions that re-read the listings,
// so two schools can't reserve the same spare items and a handover can't be counted twice.
//
// A request's life:  pending (quantity reserved on both listings)
//                      → accepted (both sides see each other's org name and contact note)
//                      → given (both listings lowered, counter goes up once)
//                    or → declined / cancelled (reservation released)
// Requests to fictional demo listings (isDemo) are accepted automatically.
import { addDoc, collection, doc, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore'
import { geohashForLocation } from 'geofire-common'
import { db as appDb } from '../firebase.js'
import { availableQuantity, maxRequestQuantity, remainingNeed, roundCoordinate } from './matching.js'

// Every function takes an optional `db` (defaults to the app's), so scripts/checkRules.js
// can run the same code against the emulator.
const listingRef = (db, id) => doc(db, 'listings', id)
const requestRef = (db, id) => doc(db, 'requests', id)
const statsRef = (db) => doc(db, 'stats', 'global')

// A friendly error the UI can show as-is.
class ExchangeError extends Error {}
export const isExchangeError = (error) => error instanceof ExchangeError

//  Listings

// A need or spare at the owner's place, rounded to ~1 km (others can read listings).
// `isDemo` is only for seeded fictional listings that nobody operates (they accept automatically);
// listings made in the app, including by demo accounts, are answered by a person.
export async function createListing({ user, profile, home, type, form, isDemo = false, db = appDb }){
  const lat = roundCoordinate(home.lat)
  const lng = roundCoordinate(home.lng)
  const listing = {
    ownerUid: user.uid,
    ownerOrg: profile.orgName,
    ownerRole: profile.role,
    type,
    item: form.item,
    quantity: Number(form.quantity),
    quantityReserved: 0,
    details: (form.details ?? '').trim(),
    lat,
    lng,
    geohash: geohashForLocation([lat, lng]),
    locationLabel: home.label,
    status: 'open',
    ...(isDemo ? { isDemo: true, demoContact: 'Demo account: this is fictional data.' } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(type === 'spare' ? { condition: form.condition } : { acceptsNeedsRepair: Boolean(form.acceptsNeedsRepair) }),
  }
  const ref = await addDoc(collection(db, 'listings'), listing)
  return { id: ref.id, ...listing }
}

// Owner closes a listing that has nothing reserved.
export async function closeListing(listing, db = appDb){
  if((listing.quantityReserved ?? 0) > 0) {
    throw new ExchangeError('Finish or cancel its requests first.')
  }
  await updateDoc(listingRef(db, listing.id), { status: 'closed', updatedAt: serverTimestamp() })
}

//  Requests

// Send a request (my need → their spare) or an offer (my spare → their need).
// Reserves `quantity` on both listings straight away.
export function createRequest({ myListingId, theirListingId, quantity, message, fromContact, uid, db = appDb }){
  return runTransaction(db, async (tx) => {
    const [mineSnap, theirsSnap] = await Promise.all([tx.get(listingRef(db, myListingId)), tx.get(listingRef(db, theirListingId))])
    if(!mineSnap.exists() || !theirsSnap.exists()) {
      throw new ExchangeError('One of these listings no longer exists.')
    }
    const mine = mineSnap.data()
    const theirs = theirsSnap.data()
    const need = mine.type === 'need' ? mine : theirs
    const spare = mine.type === 'spare' ? mine : theirs

    if(mine.ownerUid !== uid) {
      throw new ExchangeError('You can only send requests from your own listing.')
    }
    if(mine.type === theirs.type) {
      throw new ExchangeError('A request needs one need and one spare.')
    }
    if(mine.status !== 'open' || theirs.status !== 'open') {
      throw new ExchangeError('One of these listings is no longer open.')
    }
    if(mine.item !== theirs.item) {
      throw new ExchangeError('These listings are for different items.')
    }
    if(theirs.ownerUid === uid) {
      throw new ExchangeError('That’s your own listing.')
    }
    if(spare.condition === 'needs_repair' && !need.acceptsNeedsRepair) {
      throw new ExchangeError('This need doesn’t accept items that need repair.')
    }

    const max = maxRequestQuantity(need, spare)
    if(max <= 0) {
      throw new ExchangeError(availableQuantity(spare) <= 0 ? 'Those spare items are already reserved.' : 'This need is already covered.')
    }
    if(!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      throw new ExchangeError(`Choose a quantity from 1 to ${max}.`)
    }

    const ref = doc(collection(db, 'requests'))
    const autoAccept = theirs.isDemo === true
    tx.set(ref, {
      listingId: theirListingId,
      fromListingId: myListingId,
      item: mine.item,
      quantity,
      fromUid: uid,
      toUid: theirs.ownerUid,
      fromOrg: mine.ownerOrg,
      toOrg: theirs.ownerOrg,
      message: message.trim(),
      fromContact: fromContact.trim(),
      ...(autoAccept ? { toContact: theirs.demoContact ?? '' } : {}),
      status: autoAccept ? 'accepted' : 'pending',
      replacedPurchase: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    tx.update(listingRef(db, myListingId), { quantityReserved: mine.quantityReserved + quantity, lastRequestId: ref.id, updatedAt: serverTimestamp() })
    tx.update(listingRef(db, theirListingId), { quantityReserved: theirs.quantityReserved + quantity, lastRequestId: ref.id, updatedAt: serverTimestamp() })
    return { id: ref.id, quantity, autoAccepted: autoAccept }
  })
}

// The other side accepts and chooses the contact note to share.
export function acceptRequest(requestId, toContact, uid, db = appDb){
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(requestRef(db, requestId))
    const request = snap.data()
    if(!request || request.status !== 'pending') {
      throw new ExchangeError('This request is no longer waiting for an answer.')
    }
    if(request.toUid !== uid) {
      throw new ExchangeError('Only the organisation that received this request can accept it.')
    }
    tx.update(requestRef(db, requestId), { status: 'accepted', toContact: toContact.trim(), updatedAt: serverTimestamp() })
  })
}

// Decline (receiver, while pending) or cancel (either side, before it's given): release the reservation.
export function releaseRequest(requestId, nextStatus, uid, db = appDb){
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(requestRef(db, requestId))
    const request = snap.data()
    if(!request || !['pending', 'accepted'].includes(request.status)) {
      throw new ExchangeError('This request has already been closed.')
    }
    if(nextStatus === 'declined' && (request.toUid !== uid || request.status !== 'pending')) {
      throw new ExchangeError('Only a waiting request you received can be declined.')
    }
    if(![request.fromUid, request.toUid].includes(uid)) {
      throw new ExchangeError('Only the two organisations involved can change this request.')
    }
    const ids = [request.listingId, request.fromListingId]
    const listings = await Promise.all(ids.map((id) => tx.get(listingRef(db, id))))
    listings.forEach((listingSnap, i) => {
      tx.update(listingRef(db, ids[i]), {
        quantityReserved: listingSnap.data().quantityReserved - request.quantity, lastRequestId: requestId, updatedAt: serverTimestamp(),
      })
    })
    tx.update(requestRef(db, requestId), { status: nextStatus, updatedAt: serverTimestamp() })
  })
}

// Mark an accepted request as given, once: lower both listings (fulfilled at 0) and add to the counter.
export function markGiven(requestId, replacedPurchase, uid, db = appDb){
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(requestRef(db, requestId))
    const request = snap.data()
    if(!request || request.status !== 'accepted') {
      throw new ExchangeError('This handover has already been recorded, or wasn’t accepted.')
    }
    if(![request.fromUid, request.toUid].includes(uid)) {
      throw new ExchangeError('Only the two organisations involved can mark this as given.')
    }
    const ids = [request.listingId, request.fromListingId]
    const [first, second, statsSnap] = await Promise.all([...ids.map((id) => tx.get(listingRef(db, id))), tx.get(statsRef(db))])
    const stats = statsSnap.exists() ? statsSnap.data() : { itemsReusedInsteadOfBought: 0, itemsReusedTotal: 0 }
    const q = request.quantity

    ;[first, second].forEach((listingSnap, i) => {
      const listing = listingSnap.data()
      const quantity = listing.quantity - q
      tx.update(listingRef(db, ids[i]), {
        quantity,
        quantityReserved: listing.quantityReserved - q,
        status: quantity === 0 ? 'fulfilled' : listing.status,
        lastRequestId: requestId,
        updatedAt: serverTimestamp(),
      })
    })
    tx.update(requestRef(db, requestId), { status: 'given', replacedPurchase: Boolean(replacedPurchase), givenAt: serverTimestamp(), updatedAt: serverTimestamp() })
    tx.set(statsRef(db), {
      itemsReusedTotal: stats.itemsReusedTotal + q,
      itemsReusedInsteadOfBought: stats.itemsReusedInsteadOfBought + (replacedPurchase ? q : 0),
      lastRequestId: requestId,
      updatedAt: serverTimestamp(),
    })
  })
}

// How much a request between my listing and theirs could be for (for the quantity field).
export function requestLimit(mine, theirs){
  const need = mine.type === 'need' ? mine : theirs
  const spare = mine.type === 'spare' ? mine : theirs
  return { max: maxRequestQuantity(need, spare), remaining: remainingNeed(need), available: availableQuantity(spare) }
}
