// Globe layers: how each one colours a country, what the tooltip says, and its legend.
// Categorical layers (type, outlook, freshness) use fixed colours. The others go
// light → dark = more concern, scaled between the data's own lowest and highest values.

export const NO_DATA = '#616c7f'
export const SEQUENTIAL = ['#e8e5ec', '#c8afd2', '#a783b4', '#82578e', '#5e3c70', '#3d274e']

export const TYPE_COLORS = {
  not_reaching: '#e5675f',
  enrols_then_loses: '#f0a54b',
  uneven: '#e9d06b',
  on_track: '#5fbf8f',
}
export const OUTLOOK_INFO = {
  on_track: { label: 'On track for 2030', emoji: '🟢', color: '#5fbf8f' },
  too_slow: { label: 'Too slow for 2030', emoji: '🟠', color: '#f0a54b' },
  stalled: { label: 'Stalled', emoji: '🔴', color: '#e5675f' },
}
const FRESHNESS = [
  { id: 'recent', label: '2015 or later', color: '#e8e5ec', test: (year) => year >= 2015 },
  { id: 'mid', label: '2010–2014', color: '#a783b4', test: (year) => year >= 2010 },
  { id: 'old', label: 'Before 2010 (older data)', color: '#5e3c70', test: () => true },
]

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })
const plain = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

// Shared formatter for the report: "No data" for missing values, otherwise the number + unit.
// Ratios (no unit) keep 2 decimals; %, points and years show 1, matching the sentences.
export function formatValue(value, unit = ''){
  if(value == null) {
    return 'No data'
  }
  return (unit ? number : plain).format(value) + unit
}
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

// Sequential layers: field in country-stats.json, which direction is "more concern", formatting.
const SEQUENTIAL_LAYERS = {
  drop: { field: 'gap', worse: 'higher', format: (v) => `${number.format(v)} points`, low: 'Smaller drop', high: 'Bigger drop' },
  learning: { field: 'learningYears', worse: 'lower', format: (v) => `${number.format(v)} years`, low: 'More learning', high: 'Less learning' },
  out_of_school: { field: 'outOfSchool', worse: 'higher', log: true, format: (v) => `${compact.format(v)} children`, low: 'Fewer', high: 'More', note: 'Log scale: each step is about 10× more' },
  girls: { field: 'girlsPerBoySecondary', worse: 'lower', format: (v) => `${v.toFixed(2)} girls per boy`, low: 'Higher ratio', high: 'Lower ratio' },
}

export const LAYERS = [
  { id: 'type', label: 'Country type' },
  { id: 'outlook', label: '2030 outlook' },
  { id: 'drop', label: 'Primary→secondary drop' },
  { id: 'learning', label: 'Learning' },
  { id: 'out_of_school', label: 'Out of school' },
  { id: 'girls', label: 'Girls per boy (secondary)' },
  { id: 'freshness', label: 'Data freshness' },
  { id: 'earth', label: 'Earth imagery' },
]
export const DEFAULT_LAYER = 'type'
export const getLayer = (id) => LAYERS.find((layer) => layer.id === id)

// Build lookups once: country figures by code, model results, and each sequential layer's range.
export function buildLayerContext(stats, analysis){
  const statsByCode = new Map(stats.map((country) => [country.code, country]))
  const ranges = {}
  for(const [id, layer] of Object.entries(SEQUENTIAL_LAYERS)){
    const values = stats.map((c) => c[layer.field]?.value).filter((v) => v != null && (!layer.log || v > 0))
    const scaled = values.map((v) => (layer.log ? Math.log10(v) : v))
    ranges[id] = { min: Math.min(...scaled), max: Math.max(...scaled), minValue: Math.min(...values), maxValue: Math.max(...values) }
  }
  return {
    statsByCode,
    typeByCode: analysis.types.byCountry,
    types: Object.fromEntries(analysis.types.types.map((type) => [type.id, type])),
    outlookByCode: analysis.outlook.byCountry,
    ranges,
  }
}

const freshnessOf = (year) => FRESHNESS.find((band) => band.test(year))

// Fill colour for one country on one layer. Earth imagery = transparent.
export function getCountryColor(context, code, layerId){
  if(layerId === 'earth' || !context) {
    return 'rgba(0,0,0,0)'
  }
  if(layerId === 'type') {
    return TYPE_COLORS[context.typeByCode[code]] ?? NO_DATA
  }
  if(layerId === 'outlook') {
    return OUTLOOK_INFO[context.outlookByCode[code]?.status]?.color ?? NO_DATA
  }
  const country = context.statsByCode.get(code)
  if(layerId === 'freshness') {
    return country?.gap ? freshnessOf(country.gap.year).color : NO_DATA
  }

  const layer = SEQUENTIAL_LAYERS[layerId]
  const value = country?.[layer.field]?.value
  if(value == null || (layer.log && value <= 0)) {
    return NO_DATA
  }
  const { min, max } = context.ranges[layerId]
  const scaled = layer.log ? Math.log10(value) : value
  let position = (scaled - min) / (max - min || 1)
  if(layer.worse === 'lower') {
    position = 1 - position
  }
  return SEQUENTIAL[Math.round(Math.max(0, Math.min(1, position)) * (SEQUENTIAL.length - 1))]
}

// Tooltip line for one country on one layer: { text, year, isStale } or { text: 'No data' }.
export function describeCountry(context, code, layerId){
  if(!context || layerId === 'earth') {
    return null
  }
  const country = context.statsByCode.get(code)
  if(layerId === 'type'){
    const type = context.types[context.typeByCode[code]]
    return type ? { text: `${type.emoji} ${type.label}`, year: country?.gap?.year, isStale: country?.gap?.isStale } : { text: 'Not enough data to classify' }
  }
  if(layerId === 'outlook'){
    const outlook = context.outlookByCode[code]
    if(!outlook) {
      return { text: 'Not enough data to forecast' }
    }
    const info = OUTLOOK_INFO[outlook.status]
    return { text: `${info.emoji} ${info.label} · ~${Math.round(outlook.forecast2030)}% in secondary by 2030`, year: outlook.latestYear, isStale: outlook.outlookStale, yearLabel: 'data up to' }
  }
  if(layerId === 'freshness'){
    return country?.gap ? { text: `Latest primary→secondary figure: ${freshnessOf(country.gap.year).label}`, year: country.gap.year, isStale: country.gap.isStale } : { text: 'No primary→secondary figure' }
  }
  const layer = SEQUENTIAL_LAYERS[layerId]
  const figure = country?.[layer.field]
  return figure ? { text: layer.format(figure.value), year: figure.year, isStale: figure.isStale } : { text: 'No data' }
}

// Legend for the layer picker: categorical chips, or a light→dark bar with labelled ends.
export function getLegend(context, layerId){
  if(!context || layerId === 'earth') {
    return null
  }
  if(layerId === 'type'){
    return { kind: 'categories', items: Object.values(context.types).map((t) => ({ label: t.label, color: TYPE_COLORS[t.id] })) }
  }
  if(layerId === 'outlook'){
    return { kind: 'categories', items: Object.values(OUTLOOK_INFO).map((o) => ({ label: o.label, color: o.color })) }
  }
  if(layerId === 'freshness'){
    return { kind: 'categories', note: 'Year of the latest primary→secondary figure', items: FRESHNESS.map((f) => ({ label: f.label, color: f.color })) }
  }
  const layer = SEQUENTIAL_LAYERS[layerId]
  const range = context.ranges[layerId]
  const [lightValue, darkValue] = layer.worse === 'higher' ? [range.minValue, range.maxValue] : [range.maxValue, range.minValue]
  return {
    kind: 'scale',
    note: layer.note,
    low: `${layer.low} (${layer.format(lightValue)})`,
    high: `${layer.high} (${layer.format(darkValue)})`,
  }
}
