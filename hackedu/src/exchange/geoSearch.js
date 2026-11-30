// Radius search for open listings, using geohashes (geofire-common).
// 1. geohashQueryBounds() turns a circle into a few geohash ranges.
// 2. One Firestore query per range, ordered by geohash. This needs only the automatic
//    single-field index, so search works on a brand-new project with no index build wait.
// 3. Merge, keep the wanted type/item/open status, drop the corners outside the circle,
//    and sort nearest first. (Filtering in the browser is fine at this scale.)
import { collection, endAt, getDocs, orderBy, query, startAt } from 'firebase/firestore'
import { distanceBetween, geohashQueryBounds } from 'geofire-common'

export const METERS_PER_MILE = 1609.34
export const KM_PER_MILE = METERS_PER_MILE / 1000

// Pure step 3: keep listings inside the radius, add `distanceMiles`, nearest first.
export function withinRadius(listings, center, radiusMiles) {
  return listings
    .map((listing) => ({
      ...listing,
      distanceMiles: distanceBetween([listing.lat, listing.lng], [center.lat, center.lng]) / KM_PER_MILE,
    }))
    .filter((listing) => listing.distanceMiles <= radiusMiles)
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
}

// Open listings of one type (and one item, if given) within `radiusMiles` of `center` ({ lat, lng }).
export async function findNearby(db, { center, radiusMiles, type, item = null }) {
  const bounds = geohashQueryBounds([center.lat, center.lng], radiusMiles * METERS_PER_MILE)
  const snapshots = await Promise.all(bounds.map(([start, end]) => getDocs(query(
    collection(db, 'listings'),
    orderBy('geohash'),
    startAt(start),
    endAt(end),
  ))))

  // The ranges can overlap, so de-duplicate by document id.
  const byId = new Map()
  for (const snapshot of snapshots) {
    for (const docSnap of snapshot.docs) {
      const listing = docSnap.data()
      if (listing.type === type && (!item || listing.item === item) && listing.status === 'open') {
        byId.set(docSnap.id, { id: docSnap.id, ...listing })
      }
    }
  }
  return withinRadius([...byId.values()], center, radiusMiles)
}
