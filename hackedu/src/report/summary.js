// The one plain sentence under the country name, built from the data (with years).
// Example: "Mozambique (2015): 91.5% of children are in primary school, but only 19.3% reach secondary."
// If there's no same-year enrolment pair, it uses the most important figure that exists,
// or says what is missing.
import { fmt } from './format.js'

export function summarySentence(country, name) {
  if (!country) return `These datasets have no education figures for ${name}.`
  const { gap, outOfSchool, noSchoolingPct, learningYears } = country

  if (gap) {
    const joiner = gap.secondary < gap.primary ? 'but only' : 'and'
    return `${name} (${gap.year}): ${fmt.pct(gap.primary)} of children are in primary school, ${joiner} ${fmt.pct(gap.secondary)} reach secondary.`
  }
  if (outOfSchool) {
    return `${name} (${outOfSchool.year}): ${fmt.whole(outOfSchool.value)} children and young people are out of school. There is no same-year primary and secondary data.`
  }
  if (noSchoolingPct) {
    return `${name} (${noSchoolingPct.year}): ${fmt.pct(noSchoolingPct.value)} of people have no formal education. There is no enrolment data.`
  }
  if (learningYears) {
    return `${name} (${learningYears.year}): school adds up to ${fmt.number(learningYears.value)} learning-adjusted years. There is no enrolment data.`
  }
  return `These datasets have no recent enrolment, out-of-school or learning figures for ${name}.`
}
