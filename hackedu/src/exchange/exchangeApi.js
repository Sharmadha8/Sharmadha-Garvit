// Firestore operations for the Exchange: listings, matches and the reuse counter.
// Reserve, cancel and complete run in transactions: each one re-reads the listings, so two
// needs can't reserve the same spare items and a transfer can't be completed twice.
import {
  addDoc, collection, doc, runTransaction, serverTimestamp, updateDoc,
} from 'firebase/firestore'
import { geohashForLocation } from 'geofire-common'
import { db as appDb } from '../firebase.js'
import { availableQuantity, offerQuantity, roundCoordinate } from './matching.js'

// Every function takes an optional `db` (defaults to the app's), so scripts/checkRules.js
// can run the same code against the emulator.
const listingRef = (db, id) => doc(db, 'listings', id)
const statsRef = (db) => doc(db, 'stats', 'global')

// A friendly error the UI can show as-is.
class ExchangeError extends Error {}
export const isExchangeError = (error) => error instanceof ExchangeError

// ---------- Listings ----------

export async function createListing({ user, profile, type, form, db = appDb }) {
  const lat = roundCoordinate(form.location.lat)
  const lng = roundCoordinate(form.location.lng)
  const listing = {
    ownerUid: user.uid,
    ownerOrg: profile.orgName,
    type,
    item: form.item,
    quantity: Number(form.quantity),
    quantityReserved: 0,
    details: (form.details ?? '').trim(),
    lat,
    lng,
    geohash: geohashForLocation([lat, lng]),
    locationLabel: form.location.label,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(type === 'spare' ? { condition: form.condition } : { acceptsNeedsRepair: Boolean(form.acceptsNeedsRepair) }),
  }
  const ref = await addDoc(collection(db, 'listings'), listing)
  return { id: ref.id, ...listing }
}

// Owner closes a listing that has nothing reserved.
export async function closeListing(listing, db = appDb) {
  if ((listing.quantityReserved ?? 0) > 0) throw new ExchangeError('Finish or cancel the pending matches first.')
  await updateDoc(listingRef(db, listing.id), { status: 'closed', updatedAt: serverTimestamp() })
}

// ---------- Matches ----------

// Create a pending match and reserve min(remaining need, available spare) on both listings.
export function createMatch({ needId, spareId, uid, db = appDb }) {
  return runTransaction(db, async (tx) => {
    const [needSnap, spareSnap] = await Promise.all([tx.get(listingRef(db, needId)), tx.get(listingRef(db, spareId))])
    if (!needSnap.exists() || !spareSnap.exists()) throw new ExchangeError('One of these listings no longer exists.')
    const need = needSnap.data()
    const spare = spareSnap.data()

    if (need.status !== 'open' || spare.status !== 'open') throw new ExchangeError('One of these listings is no longer open.')
    if (need.item !== spare.item) throw new ExchangeError('These listings are for different items.')
    if (need.ownerUid === spare.ownerUid) throw new ExchangeError('You can’t match two of your own listings.')
    if (uid !== need.ownerUid && uid !== spare.ownerUid) throw new ExchangeError('Only the two organisations involved can connect.')
    if (spare.condition === 'needs_repair' && !need.acceptsNeedsRepair) throw new ExchangeError('This need doesn’t accept items that need repair.')

    const quantity = offerQuantity(need, spare)
    if (quantity <= 0) {
      throw new ExchangeError(availableQuantity(spare) <= 0 ? 'Those spare items are already reserved.' : 'This need is already fully covered.')
    }

    const matchRef = doc(collection(db, 'matches'))
    tx.set(matchRef, {
      needId, spareId,
      needOwnerUid: need.ownerUid, spareOwnerUid: spare.ownerUid,
      needOrg: need.ownerOrg, spareOrg: spare.ownerOrg,
      item: need.item, quantity,
      status: 'pending', replacedPurchase: null,
      createdAt: serverTimestamp(), completedAt: null,
    })
    tx.update(listingRef(db, needId), { quantityReserved: need.quantityReserved + quantity, lastMatchId: matchRef.id, updatedAt: serverTimestamp() })
    tx.update(listingRef(db, spareId), { quantityReserved: spare.quantityReserved + quantity, lastMatchId: matchRef.id, updatedAt: serverTimestamp() })
    return { id: matchRef.id, quantity, item: need.item }
  })
}

// Cancel a pending match: release the reservation on both listings.
export function cancelMatch(matchId, db = appDb) {
  return runTransaction(db, async (tx) => {
    const matchRef = doc(db, 'matches', matchId)
    const matchSnap = await tx.get(matchRef)
    const match = matchSnap.data()
    if (!match || match.status !== 'pending') throw new ExchangeError('This match is no longer pending.')
    const [needSnap, spareSnap] = await Promise.all([tx.get(listingRef(db, match.needId)), tx.get(listingRef(db, match.spareId))])
    const need = needSnap.data()
    const spare = spareSnap.data()

    tx.update(listingRef(db, match.needId), { quantityReserved: need.quantityReserved - match.quantity, lastMatchId: matchId, updatedAt: serverTimestamp() })
    tx.update(listingRef(db, match.spareId), { quantityReserved: spare.quantityReserved - match.quantity, lastMatchId: matchId, updatedAt: serverTimestamp() })
    tx.update(matchRef, { status: 'cancelled' })
  })
}

// Complete a pending match once: lower both listings, mark them fulfilled at 0, update the counter.
export function completeMatch(matchId, replacedPurchase, db = appDb) {
  return runTransaction(db, async (tx) => {
    const matchRef = doc(db, 'matches', matchId)
    const matchSnap = await tx.get(matchRef)
    const match = matchSnap.data()
    if (!match || match.status !== 'pending') throw new ExchangeError('This transfer has already been recorded or cancelled.')
    const [needSnap, spareSnap, statsSnap] = await Promise.all([
      tx.get(listingRef(db, match.needId)), tx.get(listingRef(db, match.spareId)), tx.get(statsRef(db)),
    ])
    const need = needSnap.data()
    const spare = spareSnap.data()
    const stats = statsSnap.exists() ? statsSnap.data() : { itemsReusedInsteadOfBought: 0, itemsReusedTotal: 0 }
    const q = match.quantity

    const lower = (listing) => {
      const quantity = listing.quantity - q
      return {
        quantity,
        quantityReserved: listing.quantityReserved - q,
        status: quantity === 0 ? 'fulfilled' : listing.status,
        lastMatchId: matchId,
        updatedAt: serverTimestamp(),
      }
    }
    tx.update(listingRef(db, match.needId), lower(need))
    tx.update(listingRef(db, match.spareId), lower(spare))
    tx.update(matchRef, { status: 'transferred', replacedPurchase: Boolean(replacedPurchase), completedAt: serverTimestamp() })
    tx.set(statsRef(db), {
      itemsReusedTotal: stats.itemsReusedTotal + q,
      itemsReusedInsteadOfBought: stats.itemsReusedInsteadOfBought + (replacedPurchase ? q : 0),
      lastMatchId: matchId,
      updatedAt: serverTimestamp(),
    })
  })
}
