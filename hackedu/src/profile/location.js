// Location helpers for the profile: browser location, and turning places into
// names and coordinates with OpenStreetMap's Nominatim service (free, no key).
// Coordinates sent to Nominatim are rounded to 2 decimals (about 1 km) for privacy.
import { geohashForLocation } from 'geofire-common'

const NOMINATIM = 'https://nominatim.openstreetmap.org'
const round2 = (value) => Math.round(value * 100) / 100

export const geohashFor = (lat, lng) => geohashForLocation([lat, lng])

// Ask the browser for the user's position. Rejects with a friendly message.
export function getBrowserPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser can’t share its location. Type your town or city instead.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Type your town or city instead.'
          : 'We couldn’t get your location. Type your town or city instead.'
        reject(new Error(message))
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    )
  })
}

// "Maputo, Mozambique" from an address object returned by Nominatim.
function shortLabel(address, fallback) {
  const place = address?.city || address?.town || address?.village || address?.municipality || address?.county || address?.state
  const country = address?.country
  if (place && country) return `${place}, ${country}`
  return place || country || fallback
}

// Readable place name for a position, or null if the lookup fails.
export async function placeNameFor(lat, lng) {
  try {
    const url = `${NOMINATIM}/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${round2(lat)}&lon=${round2(lng)}`
    const response = await fetch(url)
    if (!response.ok) return null
    const data = await response.json()
    return shortLabel(data.address, null)
  } catch {
    return null
  }
}

// Up to 5 matching places for a typed town or city: [{ label, lat, lng }].
// Throws a friendly error if the service can't be reached.
export async function searchPlaces(text) {
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=5&accept-language=en&q=${encodeURIComponent(text)}`
  let response
  try {
    response = await fetch(url)
  } catch {
    throw new Error('We couldn’t reach the place search. Check your connection and try again.')
  }
  if (!response.ok) throw new Error('The place search isn’t answering right now. Try again in a moment.')
  const results = await response.json()
  return results.map((result) => ({
    label: shortLabel(result.address, result.display_name),
    detail: result.display_name,
    lat: Number(result.lat),
    lng: Number(result.lon),
  }))
}
