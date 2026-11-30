// Location helpers for the profile and listings.
// No outside lookup service: "Use my location" asks the browser, and typed places are matched
// against a short built-in list of cities (real coordinates). Nothing about the user's location
// leaves the app except what they save to their own Firestore profile.
import { distanceBetween, geohashForLocation } from 'geofire-common'
import { CITIES } from './cities'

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

const NEAREST_CITY_KM = 50

// Name of the closest listed city within 50 km (e.g. "Maputo, Mozambique"), or null.
export function placeNameFor(lat, lng) {
  let best = null
  for (const city of CITIES) {
    const km = distanceBetween([lat, lng], [city.lat, city.lng])
    if (km <= NEAREST_CITY_KM && (!best || km < best.km)) best = { km, label: city.label }
  }
  return best?.label ?? null
}

// Up to 6 listed cities whose name or country starts with (or contains) the typed text.
// Returns [{ label, detail, lat, lng }]. Kept async so callers don't change if a real
// lookup service is added later.
export async function searchPlaces(text) {
  const query = text.trim().toLowerCase()
  if (!query) return []
  const starts = CITIES.filter((city) => city.label.toLowerCase().startsWith(query))
  const contains = CITIES.filter((city) => !starts.includes(city) && city.label.toLowerCase().includes(query))
  return [...starts, ...contains].slice(0, 6).map((city) => ({ ...city, detail: city.region }))
}
