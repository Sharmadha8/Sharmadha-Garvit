// Action plan helpers, shared by the browser and the server (server/index.js):
//   buildPlanFacts()  → the ONLY data the AI model sees: one country's figures, years, type, outlook, venue
//   rulePlan()        → the same plan built from rules (the fallback when AI is unavailable)
//   isValidPlan()     → checks the plan has the expected shape
//   ungroundedNumbers() → numbers in the plan's text that don't appear in the facts (allowing rounding)
// No student data is ever part of this.
import { retentionPlan, outlookSentence } from './retention.js'
import { suggestVenue } from './venue.js'
import { fmt } from './format.js'

// Figures as { value, year } pairs with plain labels, so the model can cite them.
export function buildPlanFacts({ country, name, type, outlook }){
  const pick = (label, figure, extra = {}) => (figure ? { label, value: figure.value, year: figure.year, ...extra } : null)
  const gap = country?.gap
  const venue = suggestVenue(country)
  const retention = retentionPlan(country, name, type?.id, outlook)
  return {
    country: name,
    figures: [
      gap && { label: 'Primary net enrolment (same year as the drop)', value: gap.primary, year: gap.year, unit: '%' },
      gap && { label: 'Secondary net enrolment (same year as the drop)', value: gap.secondary, year: gap.year, unit: '%' },
      pick('Primary-to-secondary drop', gap, { unit: 'percentage points', rank: gap?.rank, rankOf: gap?.of }),
      pick('Out of school, primary and secondary age', country?.outOfSchool, { girls: country?.outOfSchool?.girls, boys: country?.outOfSchool?.boys, unit: 'children' }),
      pick('Share of people with no formal education', country?.noSchoolingPct, { unit: '%' }),
      pick('Learning-adjusted years of school', country?.learningYears, { unit: 'years', rank: country?.learningYears?.rank, rankOf: country?.learningYears?.of }),
      pick('Girls per boy in secondary', country?.girlsPerBoySecondary, { unit: 'ratio, 1 = equal' }),
      pick('Women per man in university', country?.girlsPerBoyTertiary, { unit: 'ratio, 1 = equal' }),
    ].filter(Boolean),
    countryType: type ? { label: type.label, meaning: type.meaning, mainFix: type.mainFix } : null,
    outlook2030: outlook ? {
      status: outlook.status,
      secondaryForecast2030: outlook.forecast2030,
      currentPacePointsPerYear: outlook.currentPace,
      neededPacePointsPerYear: outlook.neededPace,
      neededVsCurrent: outlook.currentPace > 0 ? Math.round(outlook.neededPace / outlook.currentPace) : null,
      basedOnDataUpTo: outlook.latestYear,
    } : null,
    venue: { name: venue.title, reasons: venue.reasons, activity: venue.activity, handoff: venue.handoff },
    retentionSuggestions: retention.cards.map((card) => ({ title: card.title, why: card.cite })),
  }
}

// "91.5%", "2,148,321 children", "1.00" (ratios), "4.5 years".
function showFigure(figure){
  if(figure.unit === '%') {
    return fmt.pct(figure.value)
  }
  if(figure.unit === 'children') {
    return `${fmt.whole(figure.value)} children`
  }
  if(figure.unit?.startsWith('ratio')) {
    return fmt.ratio(figure.value)
  }
  return `${fmt.number(figure.value)} ${figure.unit}`
}

// Rule-based plan with the same shape the AI returns.
export function rulePlan({ country, name, type, outlook }){
  const retention = retentionPlan(country, name, type?.id, outlook)
  const venue = suggestVenue(country)
  const citations = buildPlanFacts({ country, name, type, outlook }).figures.map((f) => `${f.label}: ${showFigure(f)} (${f.year})`)
  const materials = [
    retention.cards.some((c) => c.id === 'starter_kits') && 'Secondary starter kits: spare books, bags and supplies',
    retention.cards.some((c) => c.id === 'hands_on_reading') && 'Reading books at different levels',
    'Reusable learning kits for the reuse lesson',
  ].filter(Boolean)
  return {
    mainProblem: retention.problem,
    whyItMatters2030: outlookSentence(outlook),
    retentionFocus: retention.cards.map((card) => `${card.title}: ${card.text}`),
    sustainabilityLesson: { venue: venue.title, activity: venue.activity, handoff: venue.handoff },
    materialsNeeded: materials,
    citations,
  }
}

const isText = (value) => typeof value === 'string' && value.trim().length > 0 && value.length < 800
const isTextList = (value, max) => Array.isArray(value) && value.length > 0 && value.length <= max && value.every(isText)

export function isValidPlan(plan){
  return Boolean(plan) && typeof plan === 'object'
    && isText(plan.mainProblem)
    && isText(plan.whyItMatters2030)
    && isTextList(plan.retentionFocus, 5)
    && plan.sustainabilityLesson && isText(plan.sustainabilityLesson.venue) && isText(plan.sustainabilityLesson.activity) && isText(plan.sustainabilityLesson.handoff)
    && isTextList(plan.materialsNeeded, 6)
    && isTextList(plan.citations, 12)
}

// Every number that may appear in the plan: each number in the facts, rounded to 0–2 decimals,
// big counts also in thousands and millions, plus a few fixed ones (SDG 12, 2030, 100%, ratio 1).
function allowedNumbers(facts){
  const allowed = new Set(['12', '2030', '100', '1', '0'])
  const add = (value) => {
    for(const digits of [0, 1, 2]) allowed.add(Number(value.toFixed(digits)).toString())
  }
  const walk = (node) => {
    if(typeof node === 'number'){
      add(node)
      if(Math.abs(node) >= 1e5){ add(node / 1e6); add(node / 1e3) }
    } else if(typeof node === 'string'){
      for(const match of node.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) add(Number(match.replace(/,/g, '')))
    } else if(node && typeof node === 'object'){
      Object.values(node).forEach(walk)
    }
  }
  walk(facts)
  return allowed
}

// Numbers written in the plan's text that aren't in the facts. An empty list means it's grounded.
export function ungroundedNumbers(plan, facts){
  const allowed = allowedNumbers(facts)
  const text = JSON.stringify(plan)
  const missing = []
  for(const match of text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []){
    const value = Number(match.replace(/,/g, ''))
    if(!allowed.has(value.toString())) {
      missing.push(match)
    }
  }
  return [...new Set(missing)]
}
