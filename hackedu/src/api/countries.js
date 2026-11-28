// Data loading. If VITE_API_URL is set we call the backend (API.md);
// otherwise we read the static files in public/data. Each file is fetched
// once and cached in memory.

const BASE = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : null

const cache = new Map()

// Fetch JSON once per URL; later calls reuse the same promise.
function fetchJson(url) {
  if (!cache.has(url)) {
    const p = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`)
      return res.json()
    })
    p.catch(() => cache.delete(url)) // allow a retry after a failure
    cache.set(url, p)
  }
  return cache.get(url)
}

// GET /api/countries: one row per country with latest values.
export function getCountries() {
  return fetchJson(BASE ? `${BASE}/api/countries` : '/data/countries.json')
}

// Time series for one country: { out_of_school, enrolment, learning_adjusted_years, no_formal_education_pct }.
// Returns null if the country has no series.
export async function getSeries(code) {
  if (BASE) {
    const res = await fetch(`${BASE}/api/countries/${encodeURIComponent(code)}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Failed to load series for ${code} (${res.status})`)
    return (await res.json()).series ?? null
  }
  const all = await fetchJson('/data/series.json')
  return all[code] ?? null
}

// Reference lines: { out_of_school_world, enrolment_world, learning_adjusted_years_groups, no_formal_education_pct_world }.
export async function getWorld() {
  if (!BASE) return fetchJson('/data/world.json')

  // Backend: assemble the same shape from the region endpoints in API.md.
  const [oos, learning, noEd] = await Promise.all([
    fetchJson(`${BASE}/api/regions/out-of-school`),
    fetchJson(`${BASE}/api/regions/learning`),
    fetchJson(`${BASE}/api/history/no-education`),
  ])
  return {
    out_of_school_world: oos.find((r) => r.region === 'World')?.series ?? null,
    enrolment_world: null, // no world enrolment endpoint in API.md yet
    learning_adjusted_years_groups: Object.fromEntries(learning.map((r) => [r.region, r.series])),
    no_formal_education_pct_world: noEd.find((r) => r.region === 'World')?.series ?? null,
  }
}
