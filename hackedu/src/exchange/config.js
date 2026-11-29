// Shared lists for the Resource Exchange: item categories and conditions.
// `id` is stored in Firestore; `slug` is used in URLs (#/exchange?need=learning-kits&qty=12).
// firestore.rules lists the same item ids, so add a new category in both places.

export const ITEMS = [
  { id: 'books', slug: 'books', label: 'Books' },
  { id: 'desks', slug: 'desks', label: 'Desks' },
  { id: 'learning_kits', slug: 'learning-kits', label: 'Learning kits' },
  { id: 'uniforms', slug: 'uniforms', label: 'Uniforms' },
  { id: 'bags_stationery', slug: 'bags-stationery', label: 'Bags & stationery' },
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
