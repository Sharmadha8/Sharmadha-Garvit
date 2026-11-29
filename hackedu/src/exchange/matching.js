// Resource Exchange logic as plain functions: no React, no storage.
// State shape: { needs: [], spares: [], matches: [] }
//   need:  { id, school, location, item, quantity, acceptsRepair, details }
//   spare: { id, donor, location, item, quantity, condition, details }
//   match: { id, needId, spareId, quantity, status: 'pending' | 'completed' | 'cancelled', replacedPurchase }
// `quantity` on a need or spare is what is still open; it drops only when a transfer completes.
// Pending matches reserve stock without changing those numbers.
import { LOCATIONS, OTHER_LOCATION } from './config'

// ---------- Distance ----------

// Straight-line distance in km between two { lat, lng } points (haversine formula).
// Returns null when either point has no coordinates.
export function distanceKm(a, b) {
  if (a?.lat == null || a?.lng == null || b?.lat == null || b?.lng == null) return null
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h))
}

// ---------- Stock and need ----------

const pendingFor = (matches, key, id) => matches
  .filter((match) => match.status === 'pending' && match[key] === id)
  .reduce((sum, match) => sum + match.quantity, 0)

// Spare items not yet reserved by a pending match.
export const availableStock = (spare, matches) => spare.quantity - pendingFor(matches, 'spareId', spare.id)

// Needed items not yet covered by a pending match.
export const remainingNeed = (need, matches) => need.quantity - pendingFor(matches, 'needId', need.id)

// ---------- Matching ----------

// Spares that can serve this need, nearest first (unknown distances last).
export function findMatches(need, spares, matches) {
  const stillNeeded = remainingNeed(need, matches)
  if (stillNeeded <= 0) return []

  return spares
    .filter((spare) => spare.item === need.item)
    .filter((spare) => need.acceptsRepair || spare.condition !== 'needs_repair')
    .map((spare) => {
      const available = availableStock(spare, matches)
      return {
        spare,
        available,
        offered: Math.min(stillNeeded, available),
        distance: distanceKm(need.location, spare.location),
      }
    })
    .filter((candidate) => candidate.available > 0)
    .sort((a, b) => {
      if (a.distance == null) return b.distance == null ? 0 : 1
      if (b.distance == null) return -1
      return a.distance - b.distance
    })
}

// Create a pending match that reserves items. Re-checks availability at the moment of
// connecting, so two needs can never reserve the same spare items.
export function connect(state, needId, spareId, matchId) {
  const need = state.needs.find((item) => item.id === needId)
  const candidate = need && findMatches(need, state.spares, state.matches).find((item) => item.spare.id === spareId)
  if (!candidate || candidate.offered <= 0) return { state, error: 'Those items are no longer available.' }

  const match = { id: matchId, needId, spareId, quantity: candidate.offered, status: 'pending', replacedPurchase: null }
  return { state: { ...state, matches: [...state.matches, match] }, match }
}

// Cancel a pending match: its reservation is released (nothing else changes).
export function cancelMatch(state, matchId) {
  return updateMatch(state, matchId, (match) => (match.status === 'pending' ? { ...match, status: 'cancelled' } : match))
}

// Complete a pending match once: lower the need and the spare by the reserved quantity.
// A match that is not pending (already completed or cancelled) changes nothing.
export function completeMatch(state, matchId, replacedPurchase) {
  const match = state.matches.find((item) => item.id === matchId)
  if (!match || match.status !== 'pending') return state

  const lower = (list, id) => list.map((item) => (item.id === id ? { ...item, quantity: item.quantity - match.quantity } : item))
  return {
    ...state,
    needs: lower(state.needs, match.needId),
    spares: lower(state.spares, match.spareId),
    matches: state.matches.map((item) => (item.id === matchId
      ? { ...item, status: 'completed', replacedPurchase: Boolean(replacedPurchase) }
      : item)),
  }
}

function updateMatch(state, matchId, change) {
  return { ...state, matches: state.matches.map((match) => (match.id === matchId ? change(match) : match)) }
}

// ---------- Counters ----------

// Only completed transfers count. The headline counts those confirmed as replacing a purchase.
export function reuseCounts(matches) {
  const completed = matches.filter((match) => match.status === 'completed')
  return {
    replacedPurchases: completed.filter((match) => match.replacedPurchase).reduce((sum, match) => sum + match.quantity, 0),
    totalReused: completed.reduce((sum, match) => sum + match.quantity, 0),
  }
}

// ---------- Forms ----------

// Check a form; returns { field: message } for anything wrong.
export function validateListing(form, kind) {
  const errors = {}
  const nameField = kind === 'need' ? 'school' : 'donor'
  if (!form[nameField]?.trim()) errors[nameField] = kind === 'need' ? 'Enter the school name.' : 'Enter the donor or school name.'
  if (!form.locationId) errors.locationId = 'Choose a location.'
  if (form.locationId === OTHER_LOCATION && !form.otherLocation?.trim()) errors.otherLocation = 'Enter the location name.'
  if (!form.item) errors.item = 'Choose an item.'
  if (!/^\d+$/.test(String(form.quantity ?? '').trim()) || Number(form.quantity) < 1) {
    errors.quantity = 'Enter a whole number above 0.'
  }
  if (kind === 'spare' && !form.condition) errors.condition = 'Choose a condition.'
  return errors
}

// Turn a valid form into a listing. "Other" locations keep their name but no coordinates.
export function createListing(form, kind, id) {
  const known = LOCATIONS.find((location) => location.id === form.locationId)
  const location = known
    ? { id: known.id, label: known.label, lat: known.lat, lng: known.lng }
    : { id: OTHER_LOCATION, label: form.otherLocation.trim(), lat: null, lng: null }

  const listing = { id, location, item: form.item, quantity: Number(form.quantity), details: form.details?.trim() ?? '' }
  return kind === 'need'
    ? { ...listing, school: form.school.trim(), acceptsRepair: Boolean(form.acceptsRepair) }
    : { ...listing, donor: form.donor.trim(), condition: form.condition }
}
