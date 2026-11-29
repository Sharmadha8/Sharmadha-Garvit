const palette = ['#e8e5ec', '#c8afd2', '#a783b4', '#82578e', '#5e3c70', '#3d274e']
const noData = '#616c7f'
const formatter = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

export const LAYERS = [
  { id: 'earth', label: 'Earth imagery' },
  { id: 'learning', label: 'Learning', field: 'learning_adjusted_years', unit: ' years',
    limits: ['More learning', 'Less learning'], colorPosition: (years) => (13 - years) / 11 },
  { id: 'retention', label: 'Retention gap', field: 'primary_minus_secondary_pts', unit: ' pp',
    limits: ['Smaller gap', 'Larger gap'], colorPosition: (gap) => gap / 70 },
  { id: 'no_schooling', label: 'No schooling', field: 'no_formal_education_pct', unit: '%',
    limits: ['Smaller share', 'Larger share'], colorPosition: (percent) => percent / 72 },
  { id: 'out_of_school', label: 'Out of school', field: 'out_of_school', unit: '',
    limits: ['Fewer out of school', 'More out of school'], scaleNote: 'Log scale: each step is about 10× more',
    colorPosition: (count) => (Math.log10(Math.max(1, count)) - 2) / 5.5 },
  { id: 'girls_secondary', label: 'Girls in secondary', field: 'secondary_girls_per_boy', unit: '',
    limits: ['Higher ratio', 'Lower ratio'], colorPosition: (ratio) => (1.08 - ratio) / 0.65 },
]

export const DEFAULT_LAYER = 'earth'

export function formatValue(value, unit = '') {
  return value == null ? 'No data' : formatter.format(value) + unit
}

export function getLayer(id) {
  return LAYERS.find((layer) => layer.id === id)
}

export function getObservation(country, layer) {
  const point = country?.[layer.field]
  if (point && layer.id === 'out_of_school') return { value: point.total, year: point.year }
  return point
}

export function getCountryColor(country, activeLayer) {
  const layer = getLayer(activeLayer)
  if (!layer?.field) return 'rgba(0, 0, 0, 0)'

  const value = getObservation(country, layer)?.value
  if (value == null) return noData

  // Color the measured value directly. Darker colors flag greater concern.
  const position = Math.max(0, Math.min(1, layer.colorPosition(value)))
  return palette[Math.round(position * (palette.length - 1))]
}

export { palette, noData }
