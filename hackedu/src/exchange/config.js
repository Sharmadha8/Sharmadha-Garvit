// Shared lists for the Resource Exchange forms and matching.

// `slug` is the item's name in URLs (#/exchange?need=learning-kits&qty=12).
export const ITEMS = [
  { id: 'books', slug: 'books', label: 'Books' },
  { id: 'desks', slug: 'desks', label: 'Desks' },
  { id: 'learning_kits', slug: 'learning-kits', label: 'Learning kits' },
  { id: 'stationery', slug: 'stationery', label: 'Stationery' },
  { id: 'science_equipment', slug: 'science-equipment', label: 'Science equipment' },
]

export const CONDITIONS = [
  { id: 'new', label: 'New' },
  { id: 'good', label: 'Good' },
  { id: 'needs_repair', label: 'Needs repair' },
]

// Demo locations with real coordinates (city centres). "Other" has no coordinates,
// so its distance is shown as unavailable instead of being guessed.
export const LOCATIONS = [
  { id: 'maputo', label: 'Maputo, Mozambique', lat: -25.9692, lng: 32.5732 },
  { id: 'matola', label: 'Matola, Mozambique', lat: -25.9622, lng: 32.4589 },
  { id: 'xai_xai', label: 'Xai-Xai, Mozambique', lat: -25.0519, lng: 33.6442 },
  { id: 'chimoio', label: 'Chimoio, Mozambique', lat: -19.1164, lng: 33.4833 },
  { id: 'beira', label: 'Beira, Mozambique', lat: -19.8436, lng: 34.8389 },
  { id: 'nampula', label: 'Nampula, Mozambique', lat: -15.1165, lng: 39.2666 },
]
export const OTHER_LOCATION = 'other'

export const itemSlug = (id) => ITEMS.find((item) => item.id === id)?.slug ?? id
export const itemFromSlug = (slug) => ITEMS.find((item) => item.slug === slug)?.id ?? null
export const itemLabel = (id) => ITEMS.find((item) => item.id === id)?.label ?? id
export const conditionLabel = (id) => CONDITIONS.find((condition) => condition.id === id)?.label ?? id
