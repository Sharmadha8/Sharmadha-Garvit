// Loads the static files written by src/scripts/build_education.py (see API.md).
// Each file is fetched once and cached; a failed fetch can be retried.
const cache = new Map()

async function loadJson(url){
  const response = await fetch(url)
  if(!response.ok){
    throw new Error(`Could not load ${url} (${response.status})`)
  }
  return response.json()
}

function fetchJson(url){
  const cachedRequest = cache.get(url)
  if(cachedRequest){
    return cachedRequest
  }

  const request = loadJson(url)
  cache.set(url, request)
  request.catch(() => cache.delete(url))
  return request
}

// Latest figures per country: [{ code, name, primary, secondary, gap, ... }]
export const getCountryStats = () => fetchJson('/data/country-stats.json')

// Models: country types, 2030 outlook, world projection.
export const getAnalysis = () => fetchJson('/data/analysis.json')

// The six findings, with sample sizes.
export const getFindings = () => fetchJson('/data/findings.json')

// Yearly series and the 2030 outlook for one country.
export const getCountrySeries = (code) => fetchJson(`/data/series/${encodeURIComponent(code)}.json`)
