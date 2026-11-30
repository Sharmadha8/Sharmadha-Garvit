// Shared lists for the Exchange: item categories and conditions.
// `id` is stored in Firestore; `slug` is used in URLs (#/exchange?need=learning-kits&qty=12).
// firestore.rules lists the same item ids, so add a new category in both places.

export const ITEMS = [
  { id: 'learning_kits', slug: 'learning-kits', label: 'Learning kits' },
  { id: 'books', slug: 'books', label: 'Books' },
  { id: 'reading_books', slug: 'reading-books', label: 'Reading books' },
  { id: 'uniforms', slug: 'uniforms', label: 'Uniforms' },
  { id: 'bags_stationery', slug: 'bags-stationery', label: 'Bags & stationery' },
  { id: 'desks', slug: 'desks', label: 'Desks' },
  { id: 'transport', slug: 'transport', label: 'Bikes/transport' },
]

export const CONDITIONS = [
  { id: 'new', label: 'New' },
  { id: 'good', label: 'Good' },
  { id: 'needs_repair', label: 'Needs repair' },
]

export const itemSlug = (id) => ITEMS.find((item) => item.id === id)?.slug ?? id
export const itemFromSlug = (slug) => ITEMS.find((item) => item.slug === slug)?.id ?? null
export const itemLabel = (id) => ITEMS.find((item) => item.id === id)?.label ?? id
export const conditionLabel = (id) => CONDITIONS.find((condition) => condition.id === id)?.label ?? id

// Largest search radius "Search 2× wider" can reach.
export const MAX_SEARCH_MILES = 400
