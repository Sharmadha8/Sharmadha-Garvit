// Planning suggestion for the Retention panel. Pure function: country row in, text and cards out.
// Thresholds and wording live in config/actionRules.js.
import { RETENTION_CARDS, RETENTION_RULES } from '../config/actionRules'

const oneDecimal = (value) => value.toFixed(1)

export function retentionPlan(country, name) {
  const gap = country?.primary_minus_secondary_pts
  const girls = country?.secondary_girls_per_boy
  const learning = country?.learning_adjusted_years
  const { kitsMinGap, girlsBelow, learningBelow } = RETENTION_RULES

  const girlsLow = girls != null && girls.value < girlsBelow
  const learningLow = learning != null && learning.value < learningBelow

  // 1. The problem in one sentence, from same-year primary and secondary rates.
  const problem = gap
    ? `In ${name} (${gap.year}), ${oneDecimal(gap.primary)}% of children are enrolled in primary but only ${oneDecimal(gap.secondary)}% in secondary — a ${Math.round(gap.value)}-point drop.`
    : "There isn't same-year primary and secondary data for this country, so the drop can't be measured here."

  // At most one extra line: girls first, then learning.
  let extra = null
  if (girlsLow) extra = `Girls are especially affected (${girls.value.toFixed(2)} girls per boy in secondary, ${girls.year}).`
  else if (learningLow) extra = `Students who stay are also learning less (${oneDecimal(learning.value)} learning-adjusted years, ${learning.year}).`

  // 2. Suggestion cards, each citing the figure and year that triggered it.
  const cards = []
  if (gap && gap.value >= kitsMinGap) {
    cards.push({ id: 'starter_kits', ...RETENTION_CARDS.starter_kits,
      cite: `Gap of ${oneDecimal(gap.value)} points in ${gap.year} (at least ${kitsMinGap}).` })
  }
  if (girlsLow) {
    cards.push({ id: 'girls_mentoring', ...RETENTION_CARDS.girls_mentoring,
      cite: `${girls.value.toFixed(2)} girls per boy in secondary in ${girls.year} (below ${girlsBelow}).` })
  }
  if (learningLow) {
    cards.push({ id: 'hands_on', ...RETENTION_CARDS.hands_on,
      cite: `${oneDecimal(learning.value)} learning-adjusted years in ${learning.year} (below ${learningBelow}).` })
  }
  // Starter kits are the low-cost default, so the panel always offers at least two ideas
  // (or one when no other rule applies).
  if (cards.length < 2 && !cards.some((card) => card.id === 'starter_kits')) {
    cards.unshift({ id: 'starter_kits', ...RETENTION_CARDS.starter_kits,
      cite: gap
        ? `Default suggestion: the gap was ${oneDecimal(gap.value)} points in ${gap.year}, below the ${kitsMinGap}-point trigger.`
        : 'Default suggestion: no same-year enrolment data to test the other rules against.' })
  }

  return { problem, extra, cards, hasGap: Boolean(gap) }
}
