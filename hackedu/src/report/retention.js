// Planning suggestion for the Retention panel. Pure function: country figures (country-stats.json),
// country type and 2030 outlook (analysis.json) in; sentences and suggestion cards out.
// Thresholds and wording live in config/actionRules.js.
import { RETENTION_CARDS, RETENTION_RULES, TYPE_ACTIONS } from '../config/actionRules.js'
import { fmt } from './format.js'

// "At current pace, secondary reaches ~41% by 2030; it needs to move ~4× faster."
export function outlookSentence(outlook){
  if(!outlook) {
    return 'There isn’t enough secondary enrolment data to forecast 2030.'
  }
  const reach = `At current pace, secondary enrolment reaches ~${Math.round(outlook.forecast2030)}% by 2030`
  const basis = outlook.outlookStale ? ` (based on data up to ${outlook.latestYear})` : ''
  if(outlook.status === 'on_track') {
    return `${reach}${basis}, which is on track.`
  }
  if(outlook.currentPace <= 0) {
    return `${reach}${basis}; it isn’t rising, and it needs +${fmt.number(outlook.neededPace)} points a year.`
  }
  const times = Math.round(outlook.neededPace / outlook.currentPace)
  return `${reach}${basis}; it needs to move ~${times}× faster.`
}

export function retentionPlan(country, name, typeId, outlook){
  const gap = country?.gap
  const girls = country?.girlsPerBoySecondary
  const learning = country?.learningYears
  const { kitsMinGap, girlsBelow, boysAbove, learningBelow } = RETENTION_RULES

  // 1. The problem in one sentence, from same-year primary and secondary rates.
  const problem = gap
    ? `In ${name} (${gap.year}), ${fmt.pct(gap.primary)} of children are enrolled in primary but only ${fmt.pct(gap.secondary)} in secondary, a ${Math.round(gap.value)}-point drop.`
    : "There isn't same-year primary and secondary data for this country, so the drop can't be measured here."

  // 2. Suggestion cards chosen by the data, each citing the figure and year that triggered it.
  const cards = []
  if(gap && gap.value >= kitsMinGap){
    cards.push({ id: 'starter_kits', ...RETENTION_CARDS.starter_kits, cite: `${fmt.number(gap.value)}-point drop in ${gap.year} (at least ${kitsMinGap}).` })
  }
  if(girls && girls.value < girlsBelow){
    cards.push({ id: 'girls_mentoring', ...RETENTION_CARDS.girls_mentoring, cite: `${fmt.ratio(girls.value)} girls per boy in secondary in ${girls.year} (below ${girlsBelow}).` })
  } else if(girls && girls.value > boysAbove){
    cards.push({ id: 'boys_retention', ...RETENTION_CARDS.boys_retention, cite: `${fmt.ratio(girls.value)} girls per boy in secondary in ${girls.year} (above ${boysAbove}, so boys are behind).` })
  }
  if(learning && learning.value < learningBelow){
    cards.push({ id: 'hands_on_reading', ...RETENTION_CARDS.hands_on_reading, cite: `${fmt.number(learning.value)} learning-adjusted years in ${learning.year} (below ${learningBelow}).` })
  }
  // Starter kits are the low-cost default, so there are always at least two ideas
  // (or one when no other rule applies).
  if(cards.length < 2 && !cards.some((card) => card.id === 'starter_kits')){
    cards.unshift({ id: 'starter_kits', ...RETENTION_CARDS.starter_kits,
      cite: gap ? `Default suggestion: the drop was ${fmt.number(gap.value)} points in ${gap.year}, below ${kitsMinGap}.` : 'Default suggestion: no same-year enrolment data to test the other rules.' })
  }

  return {
    problem,
    outlook: outlookSentence(outlook),
    typeAction: typeId ? TYPE_ACTIONS[typeId] : 'This country has too little recent data to be grouped with similar countries.',
    cards: cards.slice(0, 3),
  }
}
