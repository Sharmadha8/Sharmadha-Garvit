// Matching and quantity checks. Listing fields are documented in API.md.

// Items that can still be offered from a spare listing.
export function availableQuantity(spare){
  const reserved = spare.quantityReserved ?? 0
  return Math.max(0, spare.quantity - reserved)
}

// Items a need listing still has to find (not yet covered by open requests).
export function remainingNeed(need){
  const reserved = need.quantityReserved ?? 0
  return Math.max(0, need.quantity - reserved)
}

// Can this spare serve this need? Same item, open, stock left, condition respected, not your own.
export function spareFitsNeed(spare, need, myUid){
  return spare.type === 'spare'
    && spare.status === 'open'
    && spare.item === need.item
    && spare.ownerUid !== myUid
    && availableQuantity(spare) > 0
    && (need.acceptsNeedsRepair || spare.condition !== 'needs_repair')
}

// Can this need use this spare? (The same rule, seen from the donor's side.)
export function needFitsSpare(need, spare, myUid){
  return need.type === 'need'
    && need.status === 'open'
    && need.item === spare.item
    && need.ownerUid !== myUid
    && remainingNeed(need) > 0
    && (need.acceptsNeedsRepair || spare.condition !== 'needs_repair')
}

// The most a request between this need and this spare can reserve.
export function maxRequestQuantity(need, spare){
  const needed = remainingNeed(need)
  const available = availableQuantity(spare)
  return Math.min(needed, available)
}

// Distance shown to other users: rounded, never exact.
export function roundedMiles(miles){
  if(miles == null) {
    return 'Distance unavailable'
  }
  if(miles < 1) {
    return '< 1 mi'
  }
  return `≈ ${Math.round(miles)} mi`
}

// Form check for a new listing. Returns { field: message }.
export function validateListingForm(form, type){
  const errors = {}
  if(!form.item) {
    errors.item = 'Choose an item.'
  }
  if(!/^\d+$/.test(String(form.quantity ?? '').trim()) || Number(form.quantity) < 1){
    errors.quantity = 'Enter a whole number above 0.'
  } else if(Number(form.quantity) > 100000){
    errors.quantity = 'That’s more than one listing can hold. Enter 100,000 or fewer.'
  }
  if(type === 'spare' && !form.condition) {
    errors.condition = 'Choose a condition.'
  }
  if((form.details ?? '').length > 500) {
    errors.details = 'Keep details under 500 characters.'
  }
  return errors
}

// Listing coordinates are rounded to 2 decimals (about 1 km) before saving, because other
// signed-in users can read listings. Your own exact location stays in your private profile.
export const roundCoordinate = (value) => Math.round(value * 100) / 100
