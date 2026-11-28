// Map layers shown in the bottom dock, and how each one colours a country.

// Order = order of the buttons in the dock.
export const LAYERS = [
  { id: 'earth', label: 'Earth' },
  { id: 'learning', label: 'Learning' },
  { id: 'retention', label: 'Retention gap' },
  { id: 'no_schooling', label: 'No schooling' },
  { id: 'out_of_school', label: 'Out of school' },
  { id: 'girls_secondary', label: 'Girls in secondary' },
]

export const DEFAULT_LAYER = 'earth'

// Fill colour for one country on the globe.
// `country` is that country's row from countries.json (or null if it isn't in the data).
// `activeLayer` is one of the LAYERS ids above.
export function getCountryColor(country, activeLayer) {
  // TODO (team): colour countries by layer using the 6-step palette
  // (CSS variables --d0 … --d5 in styles/theme.css; --nodata for null values).
  // For now every country is transparent, so the satellite Earth shows through.
  void country
  void activeLayer
  return 'rgba(0,0,0,0)'
}
