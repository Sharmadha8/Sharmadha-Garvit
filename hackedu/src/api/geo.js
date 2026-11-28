// Country shapes (Natural Earth 1:110m) and helpers to match them to our ISO3 codes.

const GEOJSON_URL =
  'https://raw.githubusercontent.com/vasturiano/react-globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson'

// Natural Earth uses "-99" when a code is not assigned (France, Norway, Kosovo...).
function iso3Of(props) {
  for (const key of ['ISO_A3', 'ISO_A3_EH', 'ADM0_A3']) {
    const code = props[key]
    if (code && code !== '-99') return code
  }
  return null
}

// Our data uses OWID_KOS for Kosovo; Natural Earth uses KOS.
const CODE_OVERRIDES = { KOS: 'OWID_KOS' }

// Area-weighted centroid of one ring of [lng, lat] points (planar, good enough to aim the camera).
function ringCentroid(ring) {
  let area = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[i + 1]
    const f = x0 * y1 - x1 * y0
    area += f
    cx += (x0 + x1) * f
    cy += (y0 + y1) * f
  }
  area /= 2
  if (area === 0) {
    const n = ring.length
    return { area: 0, lng: ring.reduce((s, p) => s + p[0], 0) / n, lat: ring.reduce((s, p) => s + p[1], 0) / n }
  }
  return { area: Math.abs(area), lng: cx / (6 * area), lat: cy / (6 * area) }
}

// Centroid of the largest polygon (so e.g. France points at mainland France, not French Guiana).
function featureCentroid(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let best = null
  for (const poly of polygons) {
    const c = ringCentroid(poly[0])
    if (!best || c.area > best.area) best = c
  }
  return { lat: best.lat, lng: best.lng }
}

// Fetch shapes (once) and attach: __id, __code (our country code or null), __name, __region, __centroid.
let shapesPromise = null
export function getCountryShapes() {
  if (!shapesPromise) {
    shapesPromise = loadShapes()
    shapesPromise.catch(() => (shapesPromise = null))
  }
  return shapesPromise
}

async function loadShapes() {
  const res = await fetch(GEOJSON_URL)
  if (!res.ok) throw new Error(`Failed to load country shapes (${res.status})`)
  const geo = await res.json()
  return geo.features
    .filter((f) => f.properties.ADM0_A3 !== 'ATA') // skip Antarctica
    .map((f) => {
      const iso = iso3Of(f.properties)
      return {
        ...f,
        __id: f.properties.ADM0_A3,
        __code: CODE_OVERRIDES[iso] ?? iso,
        __name: f.properties.ADMIN || f.properties.NAME,
        __region: f.properties.SUBREGION || f.properties.CONTINENT || null, // label only, from Natural Earth
        __centroid: featureCentroid(f.geometry),
      }
    })
}
